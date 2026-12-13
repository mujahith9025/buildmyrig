import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { assertShopPermission } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { isSupabaseConfigured } from "@/lib/env";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  computeEffectiveFollowUpStatus,
  shopReportFilterSchema,
  type ReportDateRange,
  type ShopReportFilterInput,
} from "@/lib/validation/follow-up";
import { classifyActivityVisibility } from "@/services/shop-followup.service";
import type {
  Database,
  EnquiryActivityRow,
  EnquiryFollowUpRow,
  EnquiryRow,
  EnquiryStatus,
} from "@/types/database.types";

export interface ShopReportsServiceDeps {
  supabase?: SupabaseClient<Database> | null;
  now?: Date;
}

export interface ReportDateWindow {
  range: ReportDateRange;
  fromIso: string | null;
  toIso: string | null;
  basisDescription: string;
}

export interface ShopAgingBucketDto {
  key: "LT_1_DAY" | "DAYS_1_TO_3" | "DAYS_4_TO_7" | "GT_7_DAYS";
  label: string;
  count: number;
}

export interface ShopMonthlyTrendDto {
  month: string;
  totalEnquiries: number;
  confirmedOrCompletedCount: number;
  cancelledCount: number;
}

export interface ShopAnalyticsDto {
  shopId: string;
  shopName: string;
  window: ReportDateWindow;
  counts: {
    totalEnquiries: number;
    newCount: number;
    whatsappInitiatedCount: number;
    contactedCount: number;
    underDiscussionCount: number;
    quotationSharedCount: number;
    confirmedCount: number;
    completedCount: number;
    cancelledCount: number;
    pendingFollowUps: number;
    dueTodayFollowUps: number;
    overdueFollowUps: number;
    completedFollowUps: number;
  };
  metrics: {
    eligibleDenominator: number;
    convertedCount: number;
    conversionRatePct: number | null;
    completionRatePct: number | null;
    cancellationRatePct: number | null;
    avgResponseHours: number | null;
    responseSampleSize: number;
    definitions: {
      conversionRate: string;
      completionRate: string;
      cancellationRate: string;
      averageResponseTime: string;
    };
  };
  agingBuckets: ShopAgingBucketDto[];
  stalledEnquiries: Array<{
    id: string;
    enquiryNo: string;
    buildName: string;
    status: EnquiryStatus;
    ageDays: number;
    createdAt: string;
  }>;
  monthlyTrends: ShopMonthlyTrendDto[];
  activitySummary: Array<{
    activityType: string;
    visibilityLevel: "CUSTOMER_VISIBLE" | "INTERNAL";
    count: number;
  }>;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function resolveReportDateWindow(
  range: ReportDateRange,
  fromDate?: string,
  toDate?: string,
  now: Date = new Date(),
): ReportDateWindow {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (range === "ALL") {
    return {
      range,
      fromIso: null,
      toIso: null,
      basisDescription: "All-time enquiries grouped by enquiry creation date (created_at).",
    };
  }

  if (range === "TODAY") {
    return {
      range,
      fromIso: startOfToday.toISOString(),
      toIso: endOfToday.toISOString(),
      basisDescription: "Enquiries created today based on created_at.",
    };
  }

  if (range === "LAST_7_DAYS") {
    return {
      range,
      fromIso: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      toIso: endOfToday.toISOString(),
      basisDescription: "Enquiries created in the rolling last 7 days (created_at).",
    };
  }

  if (range === "LAST_30_DAYS") {
    return {
      range,
      fromIso: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      toIso: endOfToday.toISOString(),
      basisDescription: "Enquiries created in the rolling last 30 days (created_at).",
    };
  }

  if (range === "CURRENT_MONTH") {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    return {
      range,
      fromIso: startOfMonth.toISOString(),
      toIso: endOfToday.toISOString(),
      basisDescription: "Enquiries created during the current calendar month (created_at).",
    };
  }

  if (!fromDate || !toDate) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Both fromDate and toDate (YYYY-MM-DD) are required for custom date ranges.",
      400,
    );
  }

  const fromMs = Date.parse(`${fromDate}T00:00:00.000Z`);
  const toMs = Date.parse(`${toDate}T23:59:59.999Z`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs > toMs) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Invalid custom date range: fromDate must be before or equal to toDate.",
      400,
    );
  }

  return {
    range: "CUSTOM",
    fromIso: new Date(fromMs).toISOString(),
    toIso: new Date(toMs).toISOString(),
    basisDescription: `Enquiries created between ${fromDate} and ${toDate} UTC (created_at).`,
  };
}

const CONTACT_STATUSES = new Set([
  "CONTACTED",
  "UNDER_DISCUSSION",
  "QUOTATION_SHARED",
  "CONFIRMED",
  "COMPLETED",
]);

/**
 * Pure analytics calculator operating solely on real authorized database rows.
 * Never fabricates response times or conversion rates when denominators/samples are zero.
 */
export function calculateShopAnalyticsFromData(params: {
  shopId: string;
  shopName: string;
  window: ReportDateWindow;
  enquiries: EnquiryRow[];
  followUps: EnquiryFollowUpRow[];
  activities: EnquiryActivityRow[];
  statusFilter?: EnquiryStatus | "ALL";
  now?: Date;
}): ShopAnalyticsDto {
  const now = params.now ?? new Date();
  const fromMs = params.window.fromIso ? Date.parse(params.window.fromIso) : null;
  const toMs = params.window.toIso ? Date.parse(params.window.toIso) : null;

  const filteredEnquiries = params.enquiries.filter((e) => {
    if (params.statusFilter && params.statusFilter !== "ALL" && e.status !== params.statusFilter) {
      return false;
    }
    const createdMs = Date.parse(e.created_at);
    if (fromMs !== null && Number.isFinite(createdMs) && createdMs < fromMs) return false;
    if (toMs !== null && Number.isFinite(createdMs) && createdMs > toMs) return false;
    return true;
  });

  const filteredIds = new Set(filteredEnquiries.map((e) => e.id));

  const counts = {
    totalEnquiries: filteredEnquiries.length,
    newCount: 0,
    whatsappInitiatedCount: 0,
    contactedCount: 0,
    underDiscussionCount: 0,
    quotationSharedCount: 0,
    confirmedCount: 0,
    completedCount: 0,
    cancelledCount: 0,
    pendingFollowUps: 0,
    dueTodayFollowUps: 0,
    overdueFollowUps: 0,
    completedFollowUps: 0,
  };

  for (const e of filteredEnquiries) {
    switch (e.status) {
      case "NEW":
        counts.newCount += 1;
        break;
      case "WHATSAPP_INITIATED":
        counts.whatsappInitiatedCount += 1;
        break;
      case "CONTACTED":
        counts.contactedCount += 1;
        break;
      case "UNDER_DISCUSSION":
        counts.underDiscussionCount += 1;
        break;
      case "QUOTATION_SHARED":
        counts.quotationSharedCount += 1;
        break;
      case "CONFIRMED":
        counts.confirmedCount += 1;
        break;
      case "COMPLETED":
        counts.completedCount += 1;
        break;
      case "CANCELLED":
        counts.cancelledCount += 1;
        break;
    }
  }

  for (const f of params.followUps) {
    const eff = computeEffectiveFollowUpStatus(f.status, f.scheduled_for, now);
    if (eff === "COMPLETED") counts.completedFollowUps += 1;
    else if (eff === "OVERDUE") counts.overdueFollowUps += 1;
    else if (eff === "DUE_TODAY") counts.dueTodayFollowUps += 1;
    else if (eff === "PENDING") counts.pendingFollowUps += 1;
  }

  // Combine pending + due today + overdue in overall pending follow-ups metric
  const totalOpenFollowUps =
    counts.pendingFollowUps + counts.dueTodayFollowUps + counts.overdueFollowUps;
  counts.pendingFollowUps = totalOpenFollowUps;

  // Conversion, completion, and cancellation percentages
  const eligibleDenominator = counts.totalEnquiries;
  const convertedCount = counts.confirmedCount + counts.completedCount;
  const conversionRatePct =
    eligibleDenominator > 0 ? round1((convertedCount / eligibleDenominator) * 100) : null;
  const completionRatePct =
    convertedCount > 0 ? round1((counts.completedCount / convertedCount) * 100) : null;
  const cancellationRatePct =
    eligibleDenominator > 0 ? round1((counts.cancelledCount / eligibleDenominator) * 100) : null;

  // Average First-Response Time from verified first shop-contact timestamps only
  const firstContactByEnquiry = new Map<string, number>();
  for (const a of params.activities) {
    if (!filteredIds.has(a.enquiry_id)) continue;
    const isShopContact =
      a.activity_type === "SHOP_COMMUNICATION_LOGGED" ||
      (a.activity_type === "SHOP_STATUS_UPDATED" &&
        CONTACT_STATUSES.has(String((a.metadata as { toStatus?: string } | null)?.toStatus ?? "")));
    if (!isShopContact) continue;

    const actMs = Date.parse(a.created_at);
    if (!Number.isFinite(actMs)) continue;
    const prev = firstContactByEnquiry.get(a.enquiry_id);
    if (prev === undefined || actMs < prev) {
      firstContactByEnquiry.set(a.enquiry_id, actMs);
    }
  }

  let responseTotalHours = 0;
  let responseSampleSize = 0;
  for (const e of filteredEnquiries) {
    const firstContactMs = firstContactByEnquiry.get(e.id);
    const createdMs = Date.parse(e.created_at);
    if (firstContactMs !== undefined && Number.isFinite(createdMs) && firstContactMs >= createdMs) {
      responseTotalHours += (firstContactMs - createdMs) / (1000 * 60 * 60);
      responseSampleSize += 1;
    }
  }
  const avgResponseHours =
    responseSampleSize > 0 ? round1(responseTotalHours / responseSampleSize) : null;

  // Enquiry Aging (active non-completed/non-cancelled enquiries using created_at vs now)
  const agingMap = {
    LT_1_DAY: 0,
    DAYS_1_TO_3: 0,
    DAYS_4_TO_7: 0,
    GT_7_DAYS: 0,
  };
  const stalledEnquiries: ShopAnalyticsDto["stalledEnquiries"] = [];

  for (const e of filteredEnquiries) {
    if (e.status === "COMPLETED" || e.status === "CANCELLED") continue;
    const createdMs = Date.parse(e.created_at);
    const ageDays = Number.isFinite(createdMs)
      ? Math.max(0, (now.getTime() - createdMs) / (1000 * 60 * 60 * 24))
      : 0;

    if (ageDays < 1) agingMap.LT_1_DAY += 1;
    else if (ageDays <= 3) agingMap.DAYS_1_TO_3 += 1;
    else if (ageDays <= 7) agingMap.DAYS_4_TO_7 += 1;
    else agingMap.GT_7_DAYS += 1;

    if (ageDays > 3) {
      stalledEnquiries.push({
        id: e.id,
        enquiryNo: e.enquiry_no,
        buildName: e.build_name,
        status: e.status,
        ageDays: round1(ageDays),
        createdAt: e.created_at,
      });
    }
  }
  stalledEnquiries.sort((a, b) => b.ageDays - a.ageDays);

  // Monthly enquiry trends grouped by YYYY-MM
  const monthlyMap = new Map<string, ShopMonthlyTrendDto>();
  for (const e of filteredEnquiries) {
    const month = e.created_at.slice(0, 7);
    const existing = monthlyMap.get(month) ?? {
      month,
      totalEnquiries: 0,
      confirmedOrCompletedCount: 0,
      cancelledCount: 0,
    };
    existing.totalEnquiries += 1;
    if (e.status === "CONFIRMED" || e.status === "COMPLETED") {
      existing.confirmedOrCompletedCount += 1;
    }
    if (e.status === "CANCELLED") {
      existing.cancelledCount += 1;
    }
    monthlyMap.set(month, existing);
  }
  const monthlyTrends = Array.from(monthlyMap.values()).sort((a, b) =>
    a.month.localeCompare(b.month),
  );

  // Activity breakdown with explicit visibility classification
  const activityCounts = new Map<
    string,
    { visibilityLevel: "CUSTOMER_VISIBLE" | "INTERNAL"; count: number }
  >();
  for (const a of params.activities) {
    if (!filteredIds.has(a.enquiry_id)) continue;
    const vis = classifyActivityVisibility(a.activity_type, a.visibility_level);
    const cur = activityCounts.get(a.activity_type) ?? { visibilityLevel: vis, count: 0 };
    cur.count += 1;
    activityCounts.set(a.activity_type, cur);
  }
  const activitySummary = Array.from(activityCounts.entries())
    .map(([activityType, val]) => ({
      activityType,
      visibilityLevel: val.visibilityLevel,
      count: val.count,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    shopId: params.shopId,
    shopName: params.shopName,
    window: params.window,
    counts,
    metrics: {
      eligibleDenominator,
      convertedCount,
      conversionRatePct,
      completionRatePct,
      cancellationRatePct,
      avgResponseHours,
      responseSampleSize,
      definitions: {
        conversionRate:
          "(Confirmed + Completed) divided by all enquiries created in the selected date window.",
        completionRate: "Completed enquiries divided by (Confirmed + Completed) enquiries.",
        cancellationRate:
          "Cancelled enquiries divided by all enquiries created in the selected date window.",
        averageResponseTime:
          "Mean hours from enquiry created_at to first recorded shop contact or outreach status event (excludes missing timestamps).",
      },
    },
    agingBuckets: [
      { key: "LT_1_DAY", label: "< 1 day", count: agingMap.LT_1_DAY },
      { key: "DAYS_1_TO_3", label: "1–3 days", count: agingMap.DAYS_1_TO_3 },
      { key: "DAYS_4_TO_7", label: "4–7 days", count: agingMap.DAYS_4_TO_7 },
      { key: "GT_7_DAYS", label: "> 7 days", count: agingMap.GT_7_DAYS },
    ],
    stalledEnquiries: stalledEnquiries.slice(0, 15),
    monthlyTrends,
    activitySummary,
  };
}

export async function getShopReportsAnalytics(
  context: AuthenticatedContext,
  rawFilter?: Partial<ShopReportFilterInput>,
  deps?: ShopReportsServiceDeps,
): Promise<ShopAnalyticsDto> {
  const scoped = assertShopPermission(context, "SHOP_REPORTS_VIEW");
  const filter = shopReportFilterSchema.parse(rawFilter ?? {});
  const now = deps?.now ?? new Date();
  const window = resolveReportDateWindow(filter.range, filter.fromDate, filter.toDate, now);

  if (!deps?.supabase && !isSupabaseConfigured()) {
    return calculateShopAnalyticsFromData({
      shopId: scoped.shopId,
      shopName: "Your Shop",
      window,
      enquiries: [],
      followUps: [],
      activities: [],
      statusFilter: filter.status,
      now,
    });
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  const [{ data: shop }, { data: enquiryRows }, { data: followUpRows }] = await Promise.all([
    supabase.from("shops").select("id, name").eq("id", scoped.shopId).maybeSingle(),
    supabase
      .from("enquiries")
      .select("*")
      .eq("shop_id", scoped.shopId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    supabase.from("enquiry_follow_ups").select("*").eq("shop_id", scoped.shopId),
  ]);

  const enquiries = (enquiryRows ?? []) as EnquiryRow[];
  const enquiryIds = enquiries.map((e) => e.id);
  let activities: EnquiryActivityRow[] = [];

  if (enquiryIds.length > 0) {
    const { data: actRows } = await supabase
      .from("enquiry_activities")
      .select("*")
      .in("enquiry_id", enquiryIds)
      .order("created_at", { ascending: true });
    activities = (actRows ?? []) as EnquiryActivityRow[];
  }

  return calculateShopAnalyticsFromData({
    shopId: scoped.shopId,
    shopName: shop?.name ?? "Authorized Shop",
    window,
    enquiries,
    followUps: (followUpRows ?? []) as EnquiryFollowUpRow[],
    activities,
    statusFilter: filter.status,
    now,
  });
}

function escapeCsvCell(raw: string | number | null | undefined): string {
  const str = String(raw ?? "");
  // Prevent spreadsheet formula injection (=, +, -, @, tab, cr)
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Exports privacy-safe shop enquiry report CSV scoped strictly to `scoped.shopId`.
 * Explicitly omits customer phone, email, street address, internal notes, and all prices.
 */
export async function exportShopEnquiriesCsv(
  context: AuthenticatedContext,
  rawFilter?: Partial<ShopReportFilterInput>,
  deps?: ShopReportsServiceDeps,
): Promise<{ filename: string; csv: string; rowCount: number }> {
  const scoped = assertShopPermission(context, "SHOP_REPORTS_EXPORT");
  const filter = shopReportFilterSchema.parse(rawFilter ?? {});
  const now = deps?.now ?? new Date();
  const window = resolveReportDateWindow(filter.range, filter.fromDate, filter.toDate, now);

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  const { data: enquiryRows } = await supabase
    .from("enquiries")
    .select("*")
    .eq("shop_id", scoped.shopId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  const fromMs = window.fromIso ? Date.parse(window.fromIso) : null;
  const toMs = window.toIso ? Date.parse(window.toIso) : null;

  const filtered = ((enquiryRows ?? []) as EnquiryRow[]).filter((e) => {
    if (filter.status !== "ALL" && e.status !== filter.status) return false;
    const createdMs = Date.parse(e.created_at);
    if (fromMs !== null && Number.isFinite(createdMs) && createdMs < fromMs) return false;
    if (toMs !== null && Number.isFinite(createdMs) && createdMs > toMs) return false;
    return true;
  });

  const headers = [
    "Enquiry Ref",
    "Build Name",
    "Customer City",
    "Status",
    "Compatibility",
    "Estimated Load (W)",
    "Recommended PSU (W)",
    "Created At",
    "Last Updated",
  ];

  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const e of filtered) {
    lines.push(
      [
        e.enquiry_no,
        e.build_name,
        e.customer_contact_snapshot?.city ?? "",
        e.status,
        e.compatibility_status,
        e.estimated_load_watts,
        e.recommended_psu_watts,
        e.created_at,
        e.updated_at,
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }

  try {
    await supabase.from("audit_logs").insert({
      actor_user_id: context.userId,
      actor_role: "SHOP_OWNER",
      action: "SHOP_REPORT_EXPORTED",
      entity_type: "shops",
      entity_id: scoped.shopId,
      after_state: {
        range: window.range,
        status: filter.status,
        exportedRows: filtered.length,
      },
    });
  } catch {
    // Optional in lightweight test doubles
  }

  return {
    filename: `buildmyrig-enquiries-${window.range.toLowerCase()}-${now.toISOString().slice(0, 10)}.csv`,
    csv: lines.join("\n"),
    rowCount: filtered.length,
  };
}
