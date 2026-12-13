import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { assertRoleAccess } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { PC_BUILD_PURPOSE_LABELS, type PcBuildPurpose } from "@/lib/builder/selection-rules";
import { isSupabaseConfigured } from "@/lib/env";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  adminAnalyticsFilterSchema,
  adminAuditLogAdvancedFilterSchema,
  type AdminAnalyticsDateRange,
  type AdminAnalyticsFilterInput,
  type AdminAuditLogAdvancedFilterInput,
  type AdminExportType,
} from "@/lib/validation/admin-analytics";
import { computeEffectiveFollowUpStatus } from "@/lib/validation/follow-up";
import type {
  AuditLogRow,
  ComponentCategoryRow,
  ComponentRow,
  Database,
  EnquiryActivityRow,
  EnquiryFollowUpRow,
  EnquiryRow,
  EnquiryStatus,
  PcBuildRow,
  ProfileRow,
  ShopApprovalStatus,
  ShopComponentRow,
  ShopRow,
} from "@/types/database.types";

export interface AdminAnalyticsServiceDeps {
  adminClient?: SupabaseClient<Database>;
  now?: Date;
}

export interface AdminDateWindow {
  range: AdminAnalyticsDateRange;
  timezone: "UTC";
  fromIso: string | null;
  toIso: string | null;
  basisDescription: string;
}

export interface AdminAdvancedOverviewDto {
  platformStats: {
    totalCustomers: number;
    activeCustomers: number;
    totalShops: number;
    approvedShops: number;
    pendingShops: number;
    rejectedShops: number;
    suspendedShops: number;
    totalShopOwners: number;
    totalComponents: number;
    totalCategories: number;
    totalSavedBuilds: number;
    totalEnquiries: number;
  };
  enquiryStats: {
    newCount: number;
    whatsappInitiatedCount: number;
    contactedCount: number;
    underDiscussionCount: number;
    quotationSharedCount: number;
    confirmedCount: number;
    completedCount: number;
    cancelledCount: number;
  };
  operationalStats: {
    pendingShopApprovals: number;
    activeFollowUps: number;
    overdueFollowUps: number;
    unreadAdminNotifications: number;
    recentAuditEventsCount: number;
  };
}

export interface AdminTimeSeriesPoint {
  period: string; // YYYY-MM-DD or YYYY-MM
  customersRegistered: number;
  shopsRegistered: number;
  shopsApproved: number;
  enquiriesCreated: number;
  enquiriesConfirmedOrCompleted: number;
  enquiriesCancelled: number;
  pcBuildsCreated: number;
  componentsAdded: number;
  inventoryUpdates: number;
}

export interface AdminShopPerformanceRowDto {
  shopId: string;
  shopName: string;
  city: string;
  state: string;
  approvalStatus: ShopApprovalStatus;
  isActive: boolean;
  registrationDate: string;
  totalEnquiries: number;
  newCount: number;
  contactedCount: number;
  confirmedCount: number;
  completedCount: number;
  cancelledCount: number;
  followUpTotal: number;
  followUpCompleted: number;
  followUpPendingOrOverdue: number;
  followUpCompletionPct: number | null;
  conversionRatePct: number | null;
  lastActivityAt: string | null;
}

export interface AdminPlatformActivityItemDto {
  id: string;
  eventType: string;
  actorLabel: string;
  relatedRecord: string;
  timestamp: string;
  description: string;
}

export interface AdminComprehensiveAnalyticsDto {
  window: AdminDateWindow;
  overview: AdminAdvancedOverviewDto;
  timeSeries: AdminTimeSeriesPoint[];
  timeSeriesGranularity: "day" | "month";
  shopPerformance: AdminShopPerformanceRowDto[];
  availableCities: string[];
  customerAnalytics: {
    totalRegistered: number;
    newRegistrationsInWindow: number;
    activeCustomers: number;
    customersWithSavedBuilds: number;
    customersWithEnquiries: number;
    customersWithCompletedEnquiries: number;
    topCities: Array<{ city: string; customerCount: number }>;
  };
  enquiryAnalytics: {
    totalInWindow: number;
    convertedCount: number;
    conversionRatePct: number | null;
    completionRatePct: number | null;
    cancellationRatePct: number | null;
    followUpCompletionPct: number | null;
    avgResponseHours: number | null;
    responseSampleSize: number;
    byStatus: Array<{ status: EnquiryStatus; count: number }>;
    byPurpose: Array<{ purpose: string; label: string; count: number }>;
    agingBuckets: Array<{ key: string; label: string; count: number }>;
    definitions: {
      timezone: string;
      conversionRate: string;
      completionRate: string;
      cancellationRate: string;
      followUpCompletion: string;
      averageResponseTime: string;
    };
  };
  catalogueStats: {
    totalComponents: number;
    approvedComponents: number;
    pendingComponents: number;
    totalCategories: number;
    totalShopInventoryMappings: number;
    availableInventoryMappings: number;
    lowStockShopListings: number;
    outOfStockShopListings: number;
    totalPhysicalUnits: number;
    totalReservedUnits: number;
    totalAvailableUnits: number;
  };
  activityFeed: AdminPlatformActivityItemDto[];
}

export interface AdminAuditLogPageDto {
  items: Array<{
    id: string;
    actorUserId: string | null;
    actorRole: string | null;
    action: string;
    entityType: string;
    entityId: string | null;
    changeSummary: string;
    reason: string | null;
    createdAt: string;
  }>;
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
}

// Short-TTL in-memory aggregate cache for production analytics queries
const ANALYTICS_CACHE_TTL_MS = 15_000;
const aggregateCache = new Map<string, { expiresAt: number; payload: unknown }>();

export function invalidateAdminAnalyticsCache(): void {
  aggregateCache.clear();
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

const ALL_STATUSES: readonly EnquiryStatus[] = [
  "NEW",
  "WHATSAPP_INITIATED",
  "CONTACTED",
  "UNDER_DISCUSSION",
  "QUOTATION_SHARED",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
];

const CONTACTED_OR_LATER = new Set<EnquiryStatus>([
  "CONTACTED",
  "UNDER_DISCUSSION",
  "QUOTATION_SHARED",
  "CONFIRMED",
  "COMPLETED",
]);

/**
 * Resolves strict UTC calendar date bounds for Super Admin platform analytics.
 */
export function resolveAdminDateWindow(
  range: AdminAnalyticsDateRange,
  fromDate?: string,
  toDate?: string,
  now: Date = new Date(),
): AdminDateWindow {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();

  const endToday = new Date(Date.UTC(y, m, d, 23, 59, 59, 999));

  if (range === "ALL") {
    return {
      range,
      timezone: "UTC",
      fromIso: null,
      toIso: null,
      basisDescription: "All-time platform records in UTC based on entity created_at timestamps.",
    };
  }

  if (range === "TODAY") {
    return {
      range,
      timezone: "UTC",
      fromIso: new Date(Date.UTC(y, m, d, 0, 0, 0, 0)).toISOString(),
      toIso: endToday.toISOString(),
      basisDescription: `Today UTC (${endToday.toISOString().slice(0, 10)}) based on created_at.`,
    };
  }

  if (range === "LAST_7_DAYS") {
    return {
      range,
      timezone: "UTC",
      fromIso: new Date(Date.UTC(y, m, d - 6, 0, 0, 0, 0)).toISOString(),
      toIso: endToday.toISOString(),
      basisDescription: "Last 7 calendar days (UTC) based on created_at.",
    };
  }

  if (range === "LAST_30_DAYS") {
    return {
      range,
      timezone: "UTC",
      fromIso: new Date(Date.UTC(y, m, d - 29, 0, 0, 0, 0)).toISOString(),
      toIso: endToday.toISOString(),
      basisDescription: "Last 30 calendar days (UTC) based on created_at.",
    };
  }

  if (range === "CURRENT_MONTH") {
    return {
      range,
      timezone: "UTC",
      fromIso: new Date(Date.UTC(y, m, 1, 0, 0, 0, 0)).toISOString(),
      toIso: endToday.toISOString(),
      basisDescription: `Current UTC month (${y}-${String(m + 1).padStart(2, "0")}) based on created_at.`,
    };
  }

  if (range === "PREVIOUS_MONTH") {
    const startPrev = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0));
    const endPrev = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
    return {
      range,
      timezone: "UTC",
      fromIso: startPrev.toISOString(),
      toIso: endPrev.toISOString(),
      basisDescription: `Previous UTC month (${startPrev.toISOString().slice(0, 7)}) based on created_at.`,
    };
  }

  if (range === "CURRENT_YEAR") {
    return {
      range,
      timezone: "UTC",
      fromIso: new Date(Date.UTC(y, 0, 1, 0, 0, 0, 0)).toISOString(),
      toIso: endToday.toISOString(),
      basisDescription: `Current UTC year (${y}) based on created_at.`,
    };
  }

  if (!fromDate || !toDate) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Custom date range requires both fromDate and toDate (YYYY-MM-DD).",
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
    timezone: "UTC",
    fromIso: new Date(fromMs).toISOString(),
    toIso: new Date(toMs).toISOString(),
    basisDescription: `Custom UTC window ${fromDate} to ${toDate} based on created_at.`,
  };
}

function inWindow(
  iso: string | null | undefined,
  fromMs: number | null,
  toMs: number | null,
): boolean {
  if (!iso) return false;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return false;
  if (fromMs !== null && ms < fromMs) return false;
  if (toMs !== null && ms > toMs) return false;
  return true;
}

const SENSITIVE_AUDIT_KEYS = /password|token|secret|hash|apiKey|privateKey/i;

function sanitizeStateForSummary(state: Record<string, unknown> | null): Record<string, unknown> {
  if (!state) return {};
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(state)) {
    if (SENSITIVE_AUDIT_KEYS.test(k)) continue;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      clean[k] = sanitizeStateForSummary(v as Record<string, unknown>);
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

function formatAuditSummary(row: AuditLogRow): { changeSummary: string; reason: string | null } {
  const after = sanitizeStateForSummary(row.after_state);
  const reasonVal = typeof after.reason === "string" ? after.reason : null;
  const entries = Object.entries(after)
    .filter(([k]) => k !== "reason")
    .slice(0, 4)
    .map(([k, v]) => `${k}: ${String(v)}`);
  return {
    changeSummary: entries.length > 0 ? entries.join(" · ") : `${row.action} on ${row.entity_type}`,
    reason: reasonVal,
  };
}

async function fetchPlatformSnapshotRows(admin: SupabaseClient<Database>) {
  const [
    profilesRes,
    shopsRes,
    componentsRes,
    categoriesRes,
    shopCompsRes,
    buildsRes,
    enquiriesRes,
    followUpsRes,
    activitiesRes,
    auditLogsRes,
    unreadNotifsRes,
  ] = await Promise.all([
    admin
      .from("profiles")
      .select("id, role, account_status, full_name, default_city, created_at")
      .is("deleted_at", null),
    admin
      .from("shops")
      .select(
        "id, owner_user_id, name, city, state, approval_status, is_active, reviewed_at, created_at, updated_at",
      )
      .is("deleted_at", null),
    admin
      .from("components")
      .select("id, sku_code, brand, model_name, is_active, approval_status, created_at")
      .is("deleted_at", null),
    admin.from("component_categories").select("id, name, is_active"),
    admin
      .from("shop_components")
      .select(
        "id, shop_id, component_id, availability_status, stock_status, is_enabled, stock_quantity, reserved_quantity, available_quantity, min_stock_threshold, updated_at",
      ),
    admin.from("pc_builds").select("id, customer_id, shop_id, created_at").is("deleted_at", null),
    admin
      .from("enquiries")
      .select(
        "id, enquiry_no, customer_id, shop_id, build_name, status, compatibility_status, configuration_snapshot, last_shop_activity_at, created_at, updated_at",
      )
      .is("deleted_at", null),
    admin
      .from("enquiry_follow_ups")
      .select("id, enquiry_id, shop_id, status, scheduled_for, completed_at, created_at"),
    admin
      .from("enquiry_activities")
      .select("id, enquiry_id, activity_type, actor_role, description, metadata, created_at")
      .order("created_at", { ascending: false })
      .limit(400),
    admin.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(200),
    admin
      .from("notifications")
      .select("id, target_role, read_at")
      .eq("target_role", "SUPER_ADMIN")
      .is("read_at", null),
  ]);

  return {
    profiles: (profilesRes.data ?? []) as Array<
      Pick<
        ProfileRow,
        "id" | "role" | "account_status" | "full_name" | "default_city" | "created_at"
      >
    >,
    shops: (shopsRes.data ?? []) as Array<
      Pick<
        ShopRow,
        | "id"
        | "owner_user_id"
        | "name"
        | "city"
        | "state"
        | "approval_status"
        | "is_active"
        | "reviewed_at"
        | "created_at"
        | "updated_at"
      >
    >,
    components: (componentsRes.data ?? []) as Array<
      Pick<
        ComponentRow,
        "id" | "sku_code" | "brand" | "model_name" | "is_active" | "approval_status" | "created_at"
      >
    >,
    categories: (categoriesRes.data ?? []) as Array<
      Pick<ComponentCategoryRow, "id" | "name" | "is_active">
    >,
    shopComponents: (shopCompsRes.data ?? []) as Array<
      Pick<
        ShopComponentRow,
        | "id"
        | "shop_id"
        | "component_id"
        | "availability_status"
        | "stock_status"
        | "is_enabled"
        | "stock_quantity"
        | "reserved_quantity"
        | "available_quantity"
        | "min_stock_threshold"
        | "updated_at"
      >
    >,
    builds: (buildsRes.data ?? []) as Array<
      Pick<PcBuildRow, "id" | "customer_id" | "shop_id" | "created_at">
    >,
    enquiries: (enquiriesRes.data ?? []) as Array<
      Pick<
        EnquiryRow,
        | "id"
        | "enquiry_no"
        | "customer_id"
        | "shop_id"
        | "build_name"
        | "status"
        | "compatibility_status"
        | "configuration_snapshot"
        | "last_shop_activity_at"
        | "created_at"
        | "updated_at"
      >
    >,
    followUps: (followUpsRes.data ?? []) as Array<
      Pick<
        EnquiryFollowUpRow,
        "id" | "enquiry_id" | "shop_id" | "status" | "scheduled_for" | "completed_at" | "created_at"
      >
    >,
    activities: (activitiesRes.data ?? []) as Array<
      Pick<
        EnquiryActivityRow,
        | "id"
        | "enquiry_id"
        | "activity_type"
        | "actor_role"
        | "description"
        | "metadata"
        | "created_at"
      >
    >,
    auditLogs: (auditLogsRes.data ?? []) as AuditLogRow[],
    unreadAdminNotificationsCount: (unreadNotifsRes.data ?? []).length,
  };
}

export async function getAdminComprehensiveAnalytics(
  actor: AuthenticatedContext,
  rawFilter?: Partial<AdminAnalyticsFilterInput>,
  deps?: AdminAnalyticsServiceDeps,
): Promise<AdminComprehensiveAnalyticsDto> {
  assertRoleAccess(actor, ["SUPER_ADMIN"]);
  const filter = adminAnalyticsFilterSchema.parse(rawFilter ?? {});
  const now = deps?.now ?? new Date();
  const window = resolveAdminDateWindow(filter.range, filter.fromDate, filter.toDate, now);

  if (!deps?.adminClient && !isSupabaseConfigured()) {
    return buildEmptyComprehensiveDto(window);
  }

  const cacheKey = JSON.stringify({ filter, range: window.range });
  if (!deps?.adminClient && !deps?.now) {
    const cached = aggregateCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.payload as AdminComprehensiveAnalyticsDto;
    }
  }

  const admin = deps?.adminClient ?? getSupabaseAdminClient();
  const data = await fetchPlatformSnapshotRows(admin);

  const fromMs = window.fromIso ? Date.parse(window.fromIso) : null;
  const toMs = window.toIso ? Date.parse(window.toIso) : null;

  const customers = data.profiles.filter((p) => p.role === "CUSTOMER");
  const shopOwners = data.profiles.filter((p) => p.role === "SHOP_OWNER");

  // Overview stats (platform totals across current database state)
  const overviewEnquiryStats = {
    newCount: 0,
    whatsappInitiatedCount: 0,
    contactedCount: 0,
    underDiscussionCount: 0,
    quotationSharedCount: 0,
    confirmedCount: 0,
    completedCount: 0,
    cancelledCount: 0,
  };
  for (const e of data.enquiries) {
    switch (e.status) {
      case "NEW":
        overviewEnquiryStats.newCount += 1;
        break;
      case "WHATSAPP_INITIATED":
        overviewEnquiryStats.whatsappInitiatedCount += 1;
        break;
      case "CONTACTED":
        overviewEnquiryStats.contactedCount += 1;
        break;
      case "UNDER_DISCUSSION":
        overviewEnquiryStats.underDiscussionCount += 1;
        break;
      case "QUOTATION_SHARED":
        overviewEnquiryStats.quotationSharedCount += 1;
        break;
      case "CONFIRMED":
        overviewEnquiryStats.confirmedCount += 1;
        break;
      case "COMPLETED":
        overviewEnquiryStats.completedCount += 1;
        break;
      case "CANCELLED":
        overviewEnquiryStats.cancelledCount += 1;
        break;
    }
  }

  let activeFollowUps = 0;
  let overdueFollowUps = 0;
  for (const f of data.followUps) {
    const eff = computeEffectiveFollowUpStatus(f.status, f.scheduled_for, now);
    if (eff === "OVERDUE") {
      overdueFollowUps += 1;
      activeFollowUps += 1;
    } else if (eff === "DUE_TODAY" || eff === "PENDING") {
      activeFollowUps += 1;
    }
  }

  const pendingShopApprovals = data.shops.filter(
    (s) => s.approval_status === "PENDING_APPROVAL",
  ).length;

  const overview: AdminAdvancedOverviewDto = {
    platformStats: {
      totalCustomers: customers.length,
      activeCustomers: customers.filter((c) => c.account_status === "ACTIVE").length,
      totalShops: data.shops.length,
      approvedShops: data.shops.filter((s) => s.approval_status === "APPROVED").length,
      pendingShops: pendingShopApprovals,
      rejectedShops: data.shops.filter((s) => s.approval_status === "REJECTED").length,
      suspendedShops: data.shops.filter((s) => s.approval_status === "SUSPENDED").length,
      totalShopOwners: shopOwners.length,
      totalComponents: data.components.length,
      totalCategories: data.categories.length,
      totalSavedBuilds: data.builds.length,
      totalEnquiries: data.enquiries.length,
    },
    enquiryStats: overviewEnquiryStats,
    operationalStats: {
      pendingShopApprovals,
      activeFollowUps,
      overdueFollowUps,
      unreadAdminNotifications: data.unreadAdminNotificationsCount,
      recentAuditEventsCount: data.auditLogs.length,
    },
  };

  // Window-scoped analytics
  const enquiriesInWindow = data.enquiries.filter((e) => inWindow(e.created_at, fromMs, toMs));
  const buildsInWindow = data.builds.filter((b) => inWindow(b.created_at, fromMs, toMs));
  const customersInWindow = customers.filter((c) => inWindow(c.created_at, fromMs, toMs));
  const followUpsInWindow = data.followUps.filter((f) => inWindow(f.created_at, fromMs, toMs));

  const useDailyGranularity =
    filter.range === "TODAY" ||
    filter.range === "LAST_7_DAYS" ||
    filter.range === "LAST_30_DAYS" ||
    filter.range === "CURRENT_MONTH" ||
    filter.range === "PREVIOUS_MONTH";
  const timeSeriesGranularity: "day" | "month" = useDailyGranularity ? "day" : "month";
  const periodLen = useDailyGranularity ? 10 : 7;

  const tsMap = new Map<string, AdminTimeSeriesPoint>();
  const ensurePoint = (iso: string | null | undefined) => {
    if (!iso) return null;
    const key = iso.slice(0, periodLen);
    let pt = tsMap.get(key);
    if (!pt) {
      pt = {
        period: key,
        customersRegistered: 0,
        shopsRegistered: 0,
        shopsApproved: 0,
        enquiriesCreated: 0,
        enquiriesConfirmedOrCompleted: 0,
        enquiriesCancelled: 0,
        pcBuildsCreated: 0,
        componentsAdded: 0,
        inventoryUpdates: 0,
      };
      tsMap.set(key, pt);
    }
    return pt;
  };

  for (const c of customersInWindow) {
    const pt = ensurePoint(c.created_at);
    if (pt) pt.customersRegistered += 1;
  }
  for (const s of data.shops) {
    if (inWindow(s.created_at, fromMs, toMs)) {
      const pt = ensurePoint(s.created_at);
      if (pt) pt.shopsRegistered += 1;
    }
    if (
      s.approval_status === "APPROVED" &&
      s.reviewed_at &&
      inWindow(s.reviewed_at, fromMs, toMs)
    ) {
      const pt = ensurePoint(s.reviewed_at);
      if (pt) pt.shopsApproved += 1;
    }
  }
  for (const e of enquiriesInWindow) {
    const pt = ensurePoint(e.created_at);
    if (pt) {
      pt.enquiriesCreated += 1;
      if (e.status === "CONFIRMED" || e.status === "COMPLETED") {
        pt.enquiriesConfirmedOrCompleted += 1;
      }
      if (e.status === "CANCELLED") {
        pt.enquiriesCancelled += 1;
      }
    }
  }
  for (const b of buildsInWindow) {
    const pt = ensurePoint(b.created_at);
    if (pt) pt.pcBuildsCreated += 1;
  }
  for (const comp of data.components) {
    if (inWindow(comp.created_at, fromMs, toMs)) {
      const pt = ensurePoint(comp.created_at);
      if (pt) pt.componentsAdded += 1;
    }
  }
  for (const sc of data.shopComponents) {
    if (inWindow(sc.updated_at, fromMs, toMs)) {
      const pt = ensurePoint(sc.updated_at);
      if (pt) pt.inventoryUpdates += 1;
    }
  }

  const timeSeries = Array.from(tsMap.values()).sort((a, b) => a.period.localeCompare(b.period));

  // Shop performance analytics with filters
  const qLower = filter.q?.trim().toLowerCase() ?? "";
  const cityLower = filter.city?.trim().toLowerCase() ?? "";
  const availableCities = Array.from(new Set(data.shops.map((s) => s.city).filter(Boolean))).sort();

  const shopPerformanceAll: AdminShopPerformanceRowDto[] = data.shops.map((s) => {
    const shopEnqs = enquiriesInWindow.filter((e) => e.shop_id === s.id);
    const shopFus = followUpsInWindow.filter((f) => f.shop_id === s.id);

    const newCount = shopEnqs.filter((e) => e.status === "NEW").length;
    const contactedCount = shopEnqs.filter((e) => CONTACTED_OR_LATER.has(e.status)).length;
    const confirmedCount = shopEnqs.filter((e) => e.status === "CONFIRMED").length;
    const completedCount = shopEnqs.filter((e) => e.status === "COMPLETED").length;
    const cancelledCount = shopEnqs.filter((e) => e.status === "CANCELLED").length;
    const converted = confirmedCount + completedCount;

    const fuCompleted = shopFus.filter((f) => f.status === "COMPLETED").length;
    const fuOpen = shopFus.filter((f) => f.status === "PENDING").length;

    let latestActIso: string | null = s.updated_at;
    for (const e of shopEnqs) {
      const cand = e.last_shop_activity_at ?? e.updated_at;
      if (!latestActIso || cand > latestActIso) latestActIso = cand;
    }

    return {
      shopId: s.id,
      shopName: s.name,
      city: s.city,
      state: s.state,
      approvalStatus: s.approval_status,
      isActive: s.is_active,
      registrationDate: s.created_at,
      totalEnquiries: shopEnqs.length,
      newCount,
      contactedCount,
      confirmedCount,
      completedCount,
      cancelledCount,
      followUpTotal: shopFus.length,
      followUpCompleted: fuCompleted,
      followUpPendingOrOverdue: fuOpen,
      followUpCompletionPct:
        shopFus.length > 0 ? round1((fuCompleted / shopFus.length) * 100) : null,
      conversionRatePct: shopEnqs.length > 0 ? round1((converted / shopEnqs.length) * 100) : null,
      lastActivityAt: latestActIso,
    };
  });

  const shopPerformance = shopPerformanceAll
    .filter((sp) => {
      if (filter.approval !== "ALL" && sp.approvalStatus !== filter.approval) return false;
      if (filter.activityState === "ACTIVE" && !sp.isActive) return false;
      if (filter.activityState === "INACTIVE" && sp.isActive) return false;
      if (filter.hasEnquiries === "WITH_ENQUIRIES" && sp.totalEnquiries === 0) return false;
      if (filter.hasEnquiries === "WITHOUT_ENQUIRIES" && sp.totalEnquiries > 0) return false;
      if (cityLower && !sp.city.toLowerCase().includes(cityLower)) return false;
      if (qLower && !`${sp.shopName} ${sp.city} ${sp.state}`.toLowerCase().includes(qLower)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.totalEnquiries - a.totalEnquiries);

  // Aggregate Customer Analytics (zero PII exposed)
  const buildCustomerSet = new Set(data.builds.map((b) => b.customer_id));
  const enquiryCustomerSet = new Set(data.enquiries.map((e) => e.customer_id));
  const completedCustomerSet = new Set(
    data.enquiries.filter((e) => e.status === "COMPLETED").map((e) => e.customer_id),
  );
  const cityCounts = new Map<string, number>();
  for (const c of customers) {
    const cityLabel = c.default_city?.trim() || "Unspecified";
    cityCounts.set(cityLabel, (cityCounts.get(cityLabel) ?? 0) + 1);
  }
  const topCities = Array.from(cityCounts.entries())
    .map(([city, customerCount]) => ({ city, customerCount }))
    .sort((a, b) => b.customerCount - a.customerCount)
    .slice(0, 8);

  // Advanced Enquiry Analytics + First Response Time + Aging + Purpose
  const statusMap = new Map<EnquiryStatus, number>(ALL_STATUSES.map((s) => [s, 0]));
  const purposeMap = new Map<string, number>();
  const agingMap = { LT_1_DAY: 0, DAYS_1_TO_3: 0, DAYS_4_TO_7: 0, GT_7_DAYS: 0 };
  const windowEnqIds = new Set(enquiriesInWindow.map((e) => e.id));

  for (const e of enquiriesInWindow) {
    statusMap.set(e.status, (statusMap.get(e.status) ?? 0) + 1);
    const p = e.configuration_snapshot?.purpose || "UNSPECIFIED";
    purposeMap.set(p, (purposeMap.get(p) ?? 0) + 1);

    if (e.status !== "COMPLETED" && e.status !== "CANCELLED") {
      const ageDays = Math.max(0, (now.getTime() - Date.parse(e.created_at)) / 86_400_000);
      if (ageDays < 1) agingMap.LT_1_DAY += 1;
      else if (ageDays <= 3) agingMap.DAYS_1_TO_3 += 1;
      else if (ageDays <= 7) agingMap.DAYS_4_TO_7 += 1;
      else agingMap.GT_7_DAYS += 1;
    }
  }

  // Genuine average first response time over window enquiries
  const firstContactMsMap = new Map<string, number>();
  for (const act of data.activities) {
    if (!windowEnqIds.has(act.enquiry_id)) continue;
    const isContact =
      act.activity_type === "SHOP_COMMUNICATION_LOGGED" ||
      (act.activity_type === "SHOP_STATUS_UPDATED" &&
        CONTACTED_OR_LATER.has(
          String((act.metadata as { toStatus?: string } | null)?.toStatus ?? "") as EnquiryStatus,
        ));
    if (!isContact) continue;
    const ms = Date.parse(act.created_at);
    if (!Number.isFinite(ms)) continue;
    const prev = firstContactMsMap.get(act.enquiry_id);
    if (prev === undefined || ms < prev) firstContactMsMap.set(act.enquiry_id, ms);
  }

  let responseTotalHours = 0;
  let responseSampleSize = 0;
  for (const e of enquiriesInWindow) {
    const fcMs = firstContactMsMap.get(e.id);
    const createdMs = Date.parse(e.created_at);
    if (fcMs !== undefined && Number.isFinite(createdMs) && fcMs >= createdMs) {
      responseTotalHours += (fcMs - createdMs) / 3_600_000;
      responseSampleSize += 1;
    }
  }

  const totalInWindow = enquiriesInWindow.length;
  const confirmedWin = statusMap.get("CONFIRMED") ?? 0;
  const completedWin = statusMap.get("COMPLETED") ?? 0;
  const cancelledWin = statusMap.get("CANCELLED") ?? 0;
  const convertedCount = confirmedWin + completedWin;
  const fuCompletedWin = followUpsInWindow.filter((f) => f.status === "COMPLETED").length;

  // Consolidated Platform Activity Feed (real records sorted by timestamp DESC)
  const shopNameMap = new Map(data.shops.map((s) => [s.id, s.name]));
  const profileNameMap = new Map(data.profiles.map((p) => [p.id, p.full_name ?? p.role]));

  const feedItems: AdminPlatformActivityItemDto[] = [];

  for (const s of data.shops.slice(0, 20)) {
    feedItems.push({
      id: `shop-reg-${s.id}`,
      eventType: "SHOP_REGISTERED",
      actorLabel: profileNameMap.get(s.owner_user_id) ?? "Shop Owner",
      relatedRecord: s.name,
      timestamp: s.created_at,
      description: `Shop "${s.name}" (${s.city}) registered (${s.approval_status}).`,
    });
  }
  for (const e of data.enquiries.slice(0, 25)) {
    feedItems.push({
      id: `enq-${e.id}`,
      eventType: e.status === "CONFIRMED" ? "ENQUIRY_CONFIRMED" : "ENQUIRY_SUBMITTED",
      actorLabel: "Customer",
      relatedRecord: e.enquiry_no,
      timestamp: e.created_at,
      description: `Enquiry ${e.enquiry_no} ("${e.build_name}") for ${shopNameMap.get(e.shop_id) ?? "Shop"} (${e.status}).`,
    });
  }
  for (const a of data.auditLogs.slice(0, 30)) {
    const { changeSummary } = formatAuditSummary(a);
    feedItems.push({
      id: `audit-${a.id}`,
      eventType: a.action,
      actorLabel: a.actor_role ?? "SYSTEM",
      relatedRecord: a.entity_type,
      timestamp: a.created_at,
      description: changeSummary,
    });
  }

  feedItems.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

  const payload: AdminComprehensiveAnalyticsDto = {
    window,
    overview,
    timeSeries,
    timeSeriesGranularity,
    shopPerformance,
    availableCities,
    customerAnalytics: {
      totalRegistered: customers.length,
      newRegistrationsInWindow: customersInWindow.length,
      activeCustomers: customers.filter((c) => c.account_status === "ACTIVE").length,
      customersWithSavedBuilds: buildCustomerSet.size,
      customersWithEnquiries: enquiryCustomerSet.size,
      customersWithCompletedEnquiries: completedCustomerSet.size,
      topCities,
    },
    enquiryAnalytics: {
      totalInWindow,
      convertedCount,
      conversionRatePct: totalInWindow > 0 ? round1((convertedCount / totalInWindow) * 100) : null,
      completionRatePct: convertedCount > 0 ? round1((completedWin / convertedCount) * 100) : null,
      cancellationRatePct: totalInWindow > 0 ? round1((cancelledWin / totalInWindow) * 100) : null,
      followUpCompletionPct:
        followUpsInWindow.length > 0
          ? round1((fuCompletedWin / followUpsInWindow.length) * 100)
          : null,
      avgResponseHours:
        responseSampleSize > 0 ? round1(responseTotalHours / responseSampleSize) : null,
      responseSampleSize,
      byStatus: ALL_STATUSES.map((status) => ({
        status,
        count: statusMap.get(status) ?? 0,
      })),
      byPurpose: Array.from(purposeMap.entries())
        .map(([purpose, count]) => ({
          purpose,
          label:
            purpose in PC_BUILD_PURPOSE_LABELS
              ? PC_BUILD_PURPOSE_LABELS[purpose as PcBuildPurpose]
              : purpose === "UNSPECIFIED"
                ? "Unspecified"
                : purpose,
          count,
        }))
        .sort((a, b) => b.count - a.count),
      agingBuckets: [
        { key: "LT_1_DAY", label: "< 1 day", count: agingMap.LT_1_DAY },
        { key: "DAYS_1_TO_3", label: "1–3 days", count: agingMap.DAYS_1_TO_3 },
        { key: "DAYS_4_TO_7", label: "4–7 days", count: agingMap.DAYS_4_TO_7 },
        { key: "GT_7_DAYS", label: "> 7 days", count: agingMap.GT_7_DAYS },
      ],
      definitions: {
        timezone: "UTC (based on entity created_at timestamps)",
        conversionRate:
          "(Confirmed + Completed enquiries in window) / Total enquiries in window × 100.",
        completionRate:
          "Completed enquiries in window / (Confirmed + Completed enquiries in window) × 100.",
        cancellationRate: "Cancelled enquiries in window / Total enquiries in window × 100.",
        followUpCompletion:
          "Completed follow-ups created in window / Total follow-ups created in window × 100.",
        averageResponseTime:
          "Mean hours from enquiry created_at to first recorded shop contact activity (excludes enquiries without contact events).",
      },
    },
    catalogueStats: (() => {
      let lowStockShopListings = 0;
      let outOfStockShopListings = 0;
      let totalPhysicalUnits = 0;
      let totalReservedUnits = 0;
      let totalAvailableUnits = 0;
      for (const sc of data.shopComponents) {
        const qty =
          typeof sc.stock_quantity === "number"
            ? sc.stock_quantity
            : sc.availability_status === "OUT_OF_STOCK" || sc.availability_status === "DISCONTINUED"
              ? 0
              : sc.availability_status === "LIMITED"
                ? 2
                : 5;
        const res = typeof sc.reserved_quantity === "number" ? sc.reserved_quantity : 0;
        const avail =
          typeof sc.available_quantity === "number"
            ? sc.available_quantity
            : Math.max(0, qty - res);
        const minThr = typeof sc.min_stock_threshold === "number" ? sc.min_stock_threshold : 2;
        totalPhysicalUnits += qty;
        totalReservedUnits += res;
        totalAvailableUnits += avail;
        if (sc.availability_status === "OUT_OF_STOCK") {
          outOfStockShopListings += 1;
        } else if (sc.availability_status !== "DISCONTINUED" && avail > 0 && avail <= minThr) {
          lowStockShopListings += 1;
        }
      }
      return {
        totalComponents: data.components.length,
        approvedComponents: data.components.filter((c) => c.approval_status === "APPROVED").length,
        pendingComponents: data.components.filter((c) => c.approval_status === "PENDING_APPROVAL")
          .length,
        totalCategories: data.categories.length,
        totalShopInventoryMappings: data.shopComponents.length,
        availableInventoryMappings: data.shopComponents.filter(
          (sc) => sc.is_enabled && sc.availability_status === "AVAILABLE",
        ).length,
        lowStockShopListings,
        outOfStockShopListings,
        totalPhysicalUnits,
        totalReservedUnits,
        totalAvailableUnits,
      };
    })(),
    activityFeed: feedItems.slice(0, 40),
  };

  if (!deps?.adminClient && !deps?.now) {
    aggregateCache.set(cacheKey, {
      expiresAt: Date.now() + ANALYTICS_CACHE_TTL_MS,
      payload,
    });
  }

  return payload;
}

function buildEmptyComprehensiveDto(window: AdminDateWindow): AdminComprehensiveAnalyticsDto {
  return {
    window,
    overview: {
      platformStats: {
        totalCustomers: 0,
        activeCustomers: 0,
        totalShops: 0,
        approvedShops: 0,
        pendingShops: 0,
        rejectedShops: 0,
        suspendedShops: 0,
        totalShopOwners: 0,
        totalComponents: 0,
        totalCategories: 0,
        totalSavedBuilds: 0,
        totalEnquiries: 0,
      },
      enquiryStats: {
        newCount: 0,
        whatsappInitiatedCount: 0,
        contactedCount: 0,
        underDiscussionCount: 0,
        quotationSharedCount: 0,
        confirmedCount: 0,
        completedCount: 0,
        cancelledCount: 0,
      },
      operationalStats: {
        pendingShopApprovals: 0,
        activeFollowUps: 0,
        overdueFollowUps: 0,
        unreadAdminNotifications: 0,
        recentAuditEventsCount: 0,
      },
    },
    timeSeries: [],
    timeSeriesGranularity: "day",
    shopPerformance: [],
    availableCities: [],
    customerAnalytics: {
      totalRegistered: 0,
      newRegistrationsInWindow: 0,
      activeCustomers: 0,
      customersWithSavedBuilds: 0,
      customersWithEnquiries: 0,
      customersWithCompletedEnquiries: 0,
      topCities: [],
    },
    enquiryAnalytics: {
      totalInWindow: 0,
      convertedCount: 0,
      conversionRatePct: null,
      completionRatePct: null,
      cancellationRatePct: null,
      followUpCompletionPct: null,
      avgResponseHours: null,
      responseSampleSize: 0,
      byStatus: ALL_STATUSES.map((status) => ({ status, count: 0 })),
      byPurpose: [],
      agingBuckets: [
        { key: "LT_1_DAY", label: "< 1 day", count: 0 },
        { key: "DAYS_1_TO_3", label: "1–3 days", count: 0 },
        { key: "DAYS_4_TO_7", label: "4–7 days", count: 0 },
        { key: "GT_7_DAYS", label: "> 7 days", count: 0 },
      ],
      definitions: {
        timezone: "UTC (based on entity created_at timestamps)",
        conversionRate:
          "(Confirmed + Completed enquiries in window) / Total enquiries in window × 100.",
        completionRate:
          "Completed enquiries in window / (Confirmed + Completed enquiries in window) × 100.",
        cancellationRate: "Cancelled enquiries in window / Total enquiries in window × 100.",
        followUpCompletion:
          "Completed follow-ups created in window / Total follow-ups created in window × 100.",
        averageResponseTime:
          "Mean hours from enquiry created_at to first recorded shop contact activity (excludes enquiries without contact events).",
      },
    },
    catalogueStats: {
      totalComponents: 0,
      approvedComponents: 0,
      pendingComponents: 0,
      totalCategories: 0,
      totalShopInventoryMappings: 0,
      availableInventoryMappings: 0,
      lowStockShopListings: 0,
      outOfStockShopListings: 0,
      totalPhysicalUnits: 0,
      totalReservedUnits: 0,
      totalAvailableUnits: 0,
    },
    activityFeed: [],
  };
}

export async function listAdminAuditLogsFiltered(
  actor: AuthenticatedContext,
  rawFilter?: Partial<AdminAuditLogAdvancedFilterInput>,
  deps?: AdminAnalyticsServiceDeps,
): Promise<AdminAuditLogPageDto> {
  assertRoleAccess(actor, ["SUPER_ADMIN"]);
  const filter = adminAuditLogAdvancedFilterSchema.parse(rawFilter ?? {});

  if (!deps?.adminClient && !isSupabaseConfigured()) {
    return {
      items: [],
      pagination: { page: 1, pageSize: filter.pageSize, totalCount: 0, totalPages: 1 },
    };
  }

  const admin = deps?.adminClient ?? getSupabaseAdminClient();
  const { data: rows } = await admin
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(500);

  const fromMs = filter.fromDate ? Date.parse(`${filter.fromDate}T00:00:00.000Z`) : null;
  const toMs = filter.toDate ? Date.parse(`${filter.toDate}T23:59:59.999Z`) : null;
  const actionQ = filter.action?.trim().toLowerCase() ?? "";

  const filtered = ((rows ?? []) as AuditLogRow[]).filter((r) => {
    if (filter.actorUserId && r.actor_user_id !== filter.actorUserId) return false;
    if (filter.actorRole !== "ALL" && r.actor_role !== filter.actorRole) return false;
    if (filter.entityType && filter.entityType !== "ALL" && r.entity_type !== filter.entityType) {
      return false;
    }
    if (actionQ && !r.action.toLowerCase().includes(actionQ)) return false;
    const ms = Date.parse(r.created_at);
    if (fromMs !== null && Number.isFinite(ms) && ms < fromMs) return false;
    if (toMs !== null && Number.isFinite(ms) && ms > toMs) return false;
    return true;
  });

  const totalCount = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / filter.pageSize));
  const safePage = Math.min(filter.page, totalPages);
  const start = (safePage - 1) * filter.pageSize;

  const items = filtered.slice(start, start + filter.pageSize).map((r) => {
    const { changeSummary, reason } = formatAuditSummary(r);
    return {
      id: r.id,
      actorUserId: r.actor_user_id,
      actorRole: r.actor_role,
      action: r.action,
      entityType: r.entity_type,
      entityId: r.entity_id,
      changeSummary,
      reason,
      createdAt: r.created_at,
    };
  });

  return {
    items,
    pagination: {
      page: safePage,
      pageSize: filter.pageSize,
      totalCount,
      totalPages,
    },
  };
}

function escapeCsvCell(raw: string | number | boolean | null | undefined): string {
  const s = String(raw ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Super Admin privacy-safe & formula-safe CSV exporter supporting all 8 platform reports.
 * Never exports customer phone/email/address, passwords, tokens, or commercial prices.
 */
export async function exportAdminReportCsv(
  actor: AuthenticatedContext,
  reportType: AdminExportType,
  rawFilter?: Partial<AdminAnalyticsFilterInput>,
  deps?: AdminAnalyticsServiceDeps,
): Promise<{ filename: string; csv: string; rowCount: number }> {
  assertRoleAccess(actor, ["SUPER_ADMIN"]);
  const now = deps?.now ?? new Date();
  const analytics = await getAdminComprehensiveAnalytics(actor, rawFilter, deps);
  const admin = deps?.adminClient ?? getSupabaseAdminClient();

  let headers: string[] = [];
  let rows: Array<Array<string | number | boolean | null>> = [];

  if (reportType === "PLATFORM_OVERVIEW") {
    headers = ["Metric", "Category", "Value"];
    const p = analytics.overview.platformStats;
    const o = analytics.overview.operationalStats;
    rows = [
      ["Total Registered Customers", "Customers", p.totalCustomers],
      ["Active Customers", "Customers", p.activeCustomers],
      ["Total Registered Shops", "Shops", p.totalShops],
      ["Approved Shops", "Shops", p.approvedShops],
      ["Pending Shop Approvals", "Shops", p.pendingShops],
      ["Rejected Shops", "Shops", p.rejectedShops],
      ["Suspended Shops", "Shops", p.suspendedShops],
      ["Total Shop Owners", "Users", p.totalShopOwners],
      ["Total Master Components", "Catalogue", p.totalComponents],
      ["Total Categories", "Catalogue", p.totalCategories],
      ["Total Saved PC Builds", "Builds", p.totalSavedBuilds],
      ["Total Submitted Enquiries", "Enquiries", p.totalEnquiries],
      ["Active Follow-Ups", "Operations", o.activeFollowUps],
      ["Overdue Follow-Ups", "Operations", o.overdueFollowUps],
      ["Unread Admin Notifications", "Operations", o.unreadAdminNotifications],
    ];
  } else if (reportType === "SHOP_PERFORMANCE") {
    headers = [
      "Shop Name",
      "City",
      "Approval Status",
      "Active Storefront",
      "Total Enquiries",
      "New",
      "Contacted+",
      "Confirmed",
      "Completed",
      "Cancelled",
      "Conversion Rate (%)",
      "Follow-Up Completion (%)",
      "Last Activity At",
    ];
    rows = analytics.shopPerformance.map((s) => [
      s.shopName,
      s.city,
      s.approvalStatus,
      s.isActive ? "ACTIVE" : "INACTIVE",
      s.totalEnquiries,
      s.newCount,
      s.contactedCount,
      s.confirmedCount,
      s.completedCount,
      s.cancelledCount,
      s.conversionRatePct ?? "Unavailable",
      s.followUpCompletionPct ?? "Unavailable",
      s.lastActivityAt ?? "",
    ]);
  } else if (reportType === "CUSTOMER_TRENDS") {
    headers = ["Period (UTC)", "Customers Registered", "PC Builds Created", "Enquiries Created"];
    rows = analytics.timeSeries.map((pt) => [
      pt.period,
      pt.customersRegistered,
      pt.pcBuildsCreated,
      pt.enquiriesCreated,
    ]);
  } else if (reportType === "ENQUIRY_STATISTICS") {
    headers = ["Status", "Count in Selected Window"];
    rows = analytics.enquiryAnalytics.byStatus.map((s) => [s.status, s.count]);
  } else if (reportType === "COMPONENT_CATALOGUE") {
    const { data: comps } = await admin
      .from("components")
      .select("sku_code, brand, model_name, approval_status, is_active, created_at")
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    headers = ["SKU", "Brand", "Model", "Approval Status", "Active", "Created At"];
    rows = (
      (comps ?? []) as Array<
        Pick<
          ComponentRow,
          "sku_code" | "brand" | "model_name" | "approval_status" | "is_active" | "created_at"
        >
      >
    ).map((c) => [c.sku_code, c.brand, c.model_name, c.approval_status, c.is_active, c.created_at]);
  } else if (reportType === "INVENTORY_SUMMARY") {
    const { data: scRows } = await admin
      .from("shop_components")
      .select("shop_id, availability_status, is_enabled, updated_at");
    const shopMap = new Map(analytics.shopPerformance.map((s) => [s.shopId, s.shopName]));
    headers = ["Shop Name", "Availability Status", "Enabled", "Updated At"];
    rows = (
      (scRows ?? []) as Array<
        Pick<ShopComponentRow, "shop_id" | "availability_status" | "is_enabled" | "updated_at">
      >
    ).map((sc) => [
      shopMap.get(sc.shop_id) ?? sc.shop_id,
      sc.availability_status,
      sc.is_enabled,
      sc.updated_at,
    ]);
  } else if (reportType === "FOLLOW_UP_REPORTS") {
    headers = [
      "Shop Name",
      "Follow-Ups Total",
      "Completed",
      "Open / Overdue",
      "Completion Rate (%)",
    ];
    rows = analytics.shopPerformance.map((s) => [
      s.shopName,
      s.followUpTotal,
      s.followUpCompleted,
      s.followUpPendingOrOverdue,
      s.followUpCompletionPct ?? "Unavailable",
    ]);
  } else if (reportType === "AUDIT_LOGS") {
    const auditPage = await listAdminAuditLogsFiltered(actor, { page: 1, pageSize: 100 }, deps);
    headers = ["Timestamp", "Actor ID", "Actor Role", "Action", "Entity Type", "Summary", "Reason"];
    rows = auditPage.items.map((a) => [
      a.createdAt,
      a.actorUserId ?? "System",
      a.actorRole ?? "SYSTEM",
      a.action,
      a.entityType,
      a.changeSummary,
      a.reason ?? "",
    ]);
  }

  const csvLines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ];

  try {
    await admin.from("audit_logs").insert({
      actor_user_id: actor.userId,
      actor_role: actor.role,
      action: "ADMIN_REPORT_EXPORTED",
      entity_type: "admin_reports",
      entity_id: reportType,
      after_state: {
        reportType,
        range: analytics.window.range,
        exportedRows: rows.length,
      },
    });
  } catch {
    // Optional in lightweight test doubles
  }

  return {
    filename: `buildmyrig-admin-${reportType.toLowerCase()}-${now.toISOString().slice(0, 10)}.csv`,
    csv: csvLines.join("\n"),
    rowCount: rows.length,
  };
}
