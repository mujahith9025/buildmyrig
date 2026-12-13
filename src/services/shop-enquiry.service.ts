import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { assertShopPermission, hasShopPermission } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { PC_BUILD_PURPOSE_LABELS, type PcBuildPurpose } from "@/lib/builder/selection-rules";
import {
  assertValidEnquiryStatusTransition,
  getPermittedNextStatusesForRole,
  resolveCustomerNotificationForStatus,
} from "@/lib/enquiry/status-transitions";
import { isSupabaseConfigured } from "@/lib/env";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type {
  BuildCustomerRequirements,
  PreparedEnquirySnapshot,
} from "@/lib/validation/build-summary";
import { uuidSchema } from "@/lib/validation/common";
import { ENQUIRY_REFERENCE_REGEX } from "@/lib/validation/enquiry";
import {
  COMMUNICATION_CHANNEL_LABELS,
  type ShopEnquiryActionInput,
  type ShopEnquiryFilterInput,
} from "@/lib/validation/shop-enquiry";
import {
  buildWhatsAppClickToChatUrl,
  validateAndNormalizeShopWhatsApp,
} from "@/lib/whatsapp/message-builder";
import { dispatchNotification } from "@/services/notification.service";
import { classifyActivityVisibility } from "@/services/shop-followup.service";
import type {
  CompatibilityStatus,
  ComponentRow,
  Database,
  EnquiryActivityRow,
  EnquiryInternalNoteRow,
  EnquiryItemRow,
  EnquiryRow,
  EnquiryStatus,
  EnquiryStatusHistoryRow,
  ShopComponentRow,
  ShopMemberRole,
} from "@/types/database.types";

export interface ShopEnquiryServiceDeps {
  supabase?: SupabaseClient<Database> | null;
  adminClient?: SupabaseClient<Database> | null;
}

export interface ShopEnquiryDashboardMetricsDto {
  totalEnquiries: number;
  newCount: number;
  whatsappInitiatedCount: number;
  contactedCount: number;
  underDiscussionCount: number;
  quotationSharedCount: number;
  confirmedCount: number;
  completedCount: number;
  cancelledCount: number;
  pendingFollowUpsCount: number;
}

export interface ShopEnquiryInboxItemDto {
  id: string;
  enquiryNo: string;
  customerName: string;
  customerLocation: string | null;
  buildName: string;
  purpose: string | null;
  purposeLabel: string | null;
  status: EnquiryStatus;
  compatibilityStatus: CompatibilityStatus;
  itemCount: number;
  estimatedLoadWatts: number;
  recommendedPsuWatts: number;
  nextFollowUpAt: string | null;
  isFollowUpDue: boolean;
  whatsappOpenCount: number;
  customerConfirmedSentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ShopEnquiryInboxListDto {
  shopId: string;
  memberRole: ShopMemberRole;
  metrics: ShopEnquiryDashboardMetricsDto;
  items: ShopEnquiryInboxItemDto[];
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
}

export interface ShopEnquiryDetailDto {
  id: string;
  enquiryNo: string;
  shopId: string;
  shopName: string;
  status: EnquiryStatus;
  version: number;
  buildId: string | null;
  buildName: string;
  purpose: string | null;
  purposeLabel: string | null;
  compatibilityStatus: CompatibilityStatus;
  estimatedLoadWatts: number;
  recommendedPsuWatts: number;
  missingSpecGaps: string[];
  needsReviewCount: number;
  incompatibleCount: number;
  nextFollowUpAt: string | null;
  lastShopActivityAt: string | null;
  quotationSharedAt: string | null;
  quotationRef: string | null;
  confirmedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  reopenedAt: string | null;
  reopenReason: string | null;
  permittedNextStatuses: EnquiryStatus[];
  whatsappUrlGeneratedAt: string | null;
  whatsappOpenedAt: string | null;
  whatsappOpenCount: number;
  customerConfirmedSentAt: string | null;
  createdAt: string;
  updatedAt: string;
  customer: {
    fullName: string;
    phoneDisplay: string;
    emailDisplay: string;
    phoneCallable: string | null;
    emailAddress: string | null;
    city: string | null;
    pincode: string | null;
    piiRedacted: boolean;
  };
  requirements: BuildCustomerRequirements;
  configurationSnapshot: PreparedEnquirySnapshot;
  items: Array<{
    id: string;
    componentId: string | null;
    categorySlug: string;
    categoryName: string;
    skuCode: string;
    brand: string;
    modelName: string;
    quantity: number;
    availabilityAtSubmit: string;
    specsSnapshot: Record<string, unknown>;
    primaryImageUrl: string | null;
    liveShopAvailability: {
      status: string;
      stockStatus: string;
      isEnabled: boolean;
      selectable: boolean;
      masterActive: boolean;
    } | null;
  }>;
  statusHistory: Array<{
    id: string;
    fromStatus: EnquiryStatus | null;
    toStatus: EnquiryStatus;
    changedByUserId: string;
    changedByName: string | null;
    changeReason: string | null;
    createdAt: string;
  }>;
  activities: Array<{
    id: string;
    activityType: string;
    actorUserId: string | null;
    actorName: string | null;
    actorRole: string | null;
    visibilityLevel: "CUSTOMER_VISIBLE" | "INTERNAL";
    description: string;
    metadata: Record<string, unknown>;
    createdAt: string;
  }>;
  internalNotes: Array<{
    id: string;
    authorUserId: string;
    authorName: string | null;
    authorRole: ShopMemberRole;
    noteText: string;
    internalQuoteRef: string | null;
    nextFollowUpAt: string | null;
    createdAt: string;
    updatedAt: string;
    canEdit: boolean;
    canDelete: boolean;
  }>;
  permissions: {
    memberRole: ShopMemberRole;
    canViewCustomerPii: boolean;
    canAddNotes: boolean;
    canUpdateBasicStatuses: boolean;
    canUpdateTerminalStatuses: boolean;
    canReopenCancelled: boolean;
    canCallOrWhatsAppCustomer: boolean;
  };
  communication: {
    whatsappToCustomerUrl: string | null;
    telCustomerHref: string | null;
    whatsappReplyDisclaimer: string;
  };
}

function maskPhone(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.length <= 4) return "••••";
  return `${trimmed.slice(0, 3)}••••${trimmed.slice(-4)}`;
}

function maskEmail(email: string): string {
  const parts = email.split("@");
  if (parts.length !== 2) return "***";
  const local = parts[0] ?? "";
  return `${local.slice(0, 1)}***@${parts[1]}`;
}

function resolveDbClient(deps?: ShopEnquiryServiceDeps): Promise<SupabaseClient<Database> | null> {
  if (deps?.supabase !== undefined) return Promise.resolve(deps.supabase);
  return getSupabaseServerClient();
}

function computeMetricsFromRows(
  rows: EnquiryRow[],
  now = new Date(),
): ShopEnquiryDashboardMetricsDto {
  const endOfTodayMs = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999),
  ).getTime();

  const metrics: ShopEnquiryDashboardMetricsDto = {
    totalEnquiries: rows.length,
    newCount: 0,
    whatsappInitiatedCount: 0,
    contactedCount: 0,
    underDiscussionCount: 0,
    quotationSharedCount: 0,
    confirmedCount: 0,
    completedCount: 0,
    cancelledCount: 0,
    pendingFollowUpsCount: 0,
  };

  for (const row of rows) {
    switch (row.status) {
      case "NEW":
        metrics.newCount += 1;
        break;
      case "WHATSAPP_INITIATED":
        metrics.whatsappInitiatedCount += 1;
        break;
      case "CONTACTED":
        metrics.contactedCount += 1;
        break;
      case "UNDER_DISCUSSION":
        metrics.underDiscussionCount += 1;
        break;
      case "QUOTATION_SHARED":
        metrics.quotationSharedCount += 1;
        break;
      case "CONFIRMED":
        metrics.confirmedCount += 1;
        break;
      case "COMPLETED":
        metrics.completedCount += 1;
        break;
      case "CANCELLED":
        metrics.cancelledCount += 1;
        break;
    }

    if (
      row.next_follow_up_at &&
      row.status !== "COMPLETED" &&
      row.status !== "CANCELLED" &&
      Date.parse(row.next_follow_up_at) <= endOfTodayMs
    ) {
      metrics.pendingFollowUpsCount += 1;
    }
  }

  return metrics;
}

export async function getShopEnquiryDashboardMetrics(
  context: AuthenticatedContext,
  deps?: ShopEnquiryServiceDeps,
): Promise<ShopEnquiryDashboardMetricsDto> {
  const scoped = assertShopPermission(context, "SHOP_DASHBOARD_VIEW");
  if (!deps?.supabase && !isSupabaseConfigured()) {
    return computeMetricsFromRows([]);
  }

  const supabase = await resolveDbClient(deps);
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  const { data: rows } = await supabase
    .from("enquiries")
    .select("*")
    .eq("shop_id", scoped.shopId)
    .is("deleted_at", null);

  return computeMetricsFromRows((rows ?? []) as EnquiryRow[]);
}

export async function listShopEnquiries(
  context: AuthenticatedContext,
  filter: ShopEnquiryFilterInput,
  deps?: ShopEnquiryServiceDeps,
): Promise<ShopEnquiryInboxListDto> {
  const scoped = assertShopPermission(context, "SHOP_ENQUIRY_VIEW");

  if (!deps?.supabase && !isSupabaseConfigured()) {
    return {
      shopId: scoped.shopId,
      memberRole: scoped.shopMemberRole,
      metrics: computeMetricsFromRows([]),
      items: [],
      pagination: { page: filter.page, pageSize: filter.pageSize, totalCount: 0, totalPages: 1 },
    };
  }

  const supabase = await resolveDbClient(deps);
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  // Strictly scoped to authenticated user's approved shop
  const { data: rowsData } = await supabase
    .from("enquiries")
    .select("*")
    .eq("shop_id", scoped.shopId)
    .is("deleted_at", null);

  const allRows = (rowsData ?? []) as EnquiryRow[];
  const now = new Date();
  const metrics = computeMetricsFromRows(allRows, now);
  const nowMs = now.getTime();
  const endOfTodayMs = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999),
  ).getTime();

  const searchLower = filter.q?.trim().toLowerCase() ?? "";

  let filtered = allRows.filter((row) => {
    if (filter.status !== "ALL" && row.status !== filter.status) {
      return false;
    }

    const rowPurpose = row.configuration_snapshot?.purpose ?? null;
    if (filter.purpose !== "ALL" && rowPurpose !== filter.purpose) {
      return false;
    }

    if (searchLower) {
      const refMatch = row.enquiry_no.toLowerCase().includes(searchLower);
      const nameMatch = (row.customer_contact_snapshot?.fullName ?? "")
        .toLowerCase()
        .includes(searchLower);
      const buildMatch = row.build_name.toLowerCase().includes(searchLower);
      if (!refMatch && !nameMatch && !buildMatch) return false;
    }

    if (filter.dateFilter !== "ALL") {
      const createdMs = Date.parse(row.created_at);
      if (filter.dateFilter === "TODAY") {
        const startToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
        if (createdMs < startToday) return false;
      } else if (filter.dateFilter === "LAST_7_DAYS") {
        if (createdMs < nowMs - 7 * 86_400_000) return false;
      } else if (filter.dateFilter === "LAST_30_DAYS") {
        if (createdMs < nowMs - 30 * 86_400_000) return false;
      }
    }

    if (filter.followUpFilter !== "ALL") {
      if (filter.followUpFilter === "NONE" && row.next_follow_up_at) return false;
      if (filter.followUpFilter === "SCHEDULED" && !row.next_follow_up_at) return false;
      if (
        filter.followUpFilter === "DUE_OR_OVERDUE" &&
        (!row.next_follow_up_at ||
          row.status === "COMPLETED" ||
          row.status === "CANCELLED" ||
          Date.parse(row.next_follow_up_at) > endOfTodayMs)
      ) {
        return false;
      }
    }

    return true;
  });

  filtered = filtered.sort((a, b) => {
    if (filter.sort === "oldest") {
      return a.created_at.localeCompare(b.created_at);
    }
    if (filter.sort === "recently_updated") {
      return b.updated_at.localeCompare(a.updated_at);
    }
    return b.created_at.localeCompare(a.created_at);
  });

  const totalCount = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / filter.pageSize));
  const safePage = Math.min(filter.page, totalPages);
  const offset = (safePage - 1) * filter.pageSize;
  const pageRows = filtered.slice(offset, offset + filter.pageSize);

  const pageIds = pageRows.map((r) => r.id);
  const { data: itemRows } =
    pageIds.length > 0
      ? await supabase.from("enquiry_items").select("enquiry_id").in("enquiry_id", pageIds)
      : { data: [] as Array<{ enquiry_id: string }> };

  const countMap = new Map<string, number>();
  for (const r of itemRows ?? []) {
    countMap.set(r.enquiry_id, (countMap.get(r.enquiry_id) ?? 0) + 1);
  }

  const items: ShopEnquiryInboxItemDto[] = pageRows.map((row) => {
    const rawPurpose = row.configuration_snapshot?.purpose ?? null;
    const purposeLabel =
      rawPurpose && rawPurpose in PC_BUILD_PURPOSE_LABELS
        ? PC_BUILD_PURPOSE_LABELS[rawPurpose as PcBuildPurpose]
        : rawPurpose;
    const location = [row.customer_contact_snapshot?.city, row.customer_contact_snapshot?.pincode]
      .filter(Boolean)
      .join(" - ");

    const isFollowUpDue = Boolean(
      row.next_follow_up_at &&
      row.status !== "COMPLETED" &&
      row.status !== "CANCELLED" &&
      Date.parse(row.next_follow_up_at) <= endOfTodayMs,
    );

    return {
      id: row.id,
      enquiryNo: row.enquiry_no,
      customerName: row.customer_contact_snapshot?.fullName ?? "Customer",
      customerLocation: location || null,
      buildName: row.build_name,
      purpose: rawPurpose,
      purposeLabel,
      status: row.status,
      compatibilityStatus: row.compatibility_status,
      itemCount: countMap.get(row.id) ?? row.configuration_snapshot?.items?.length ?? 0,
      estimatedLoadWatts: row.estimated_load_watts,
      recommendedPsuWatts: row.recommended_psu_watts,
      nextFollowUpAt: row.next_follow_up_at ?? null,
      isFollowUpDue,
      whatsappOpenCount: row.whatsapp_open_count ?? 0,
      customerConfirmedSentAt: row.customer_confirmed_sent_at ?? null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });

  return {
    shopId: scoped.shopId,
    memberRole: scoped.shopMemberRole,
    metrics,
    items,
    pagination: {
      page: safePage,
      pageSize: filter.pageSize,
      totalCount,
      totalPages,
    },
  };
}

export async function getShopEnquiryDetail(
  context: AuthenticatedContext,
  enquiryIdOrNo: string,
  deps?: ShopEnquiryServiceDeps,
): Promise<ShopEnquiryDetailDto> {
  const scoped = assertShopPermission(context, "SHOP_ENQUIRY_VIEW");
  const supabase = await resolveDbClient(deps);
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  const isUuid = uuidSchema.safeParse(enquiryIdOrNo).success;
  const isRef = ENQUIRY_REFERENCE_REGEX.test(enquiryIdOrNo.trim().toUpperCase());
  if (!isUuid && !isRef) {
    throw new AppError("VALIDATION_ERROR", "Invalid enquiry identifier format.", 400);
  }

  // Strictly scoped to scoped.shopId so modified IDs targeting another shop always 404
  let query = supabase
    .from("enquiries")
    .select("*")
    .eq("shop_id", scoped.shopId)
    .is("deleted_at", null);

  if (isUuid) {
    query = query.eq("id", enquiryIdOrNo);
  } else {
    query = query.eq("enquiry_no", enquiryIdOrNo.trim().toUpperCase());
  }

  const { data: row } = await query.maybeSingle();
  if (!row) {
    throw new AppError("NOT_FOUND", "Enquiry not found for your authorized shop.", 404);
  }

  const enq = row as EnquiryRow;

  const [
    { data: items },
    { data: history },
    { data: activities },
    { data: notes },
    { data: shop },
  ] = await Promise.all([
    supabase.from("enquiry_items").select("*").eq("enquiry_id", enq.id),
    supabase
      .from("enquiry_status_history")
      .select("*")
      .eq("enquiry_id", enq.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("enquiry_activities")
      .select("*")
      .eq("enquiry_id", enq.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("enquiry_internal_notes")
      .select("*")
      .eq("enquiry_id", enq.id)
      .eq("shop_id", scoped.shopId)
      .order("created_at", { ascending: false }),
    supabase.from("shops").select("id, name").eq("id", scoped.shopId).maybeSingle(),
  ]);

  const itemRows = (items ?? []) as EnquiryItemRow[];
  const historyRows = (history ?? []) as EnquiryStatusHistoryRow[];
  const activityRows = (activities ?? []) as EnquiryActivityRow[];
  const noteRows = (notes ?? []) as EnquiryInternalNoteRow[];

  const actorIds = Array.from(
    new Set(
      [
        ...historyRows.map((h) => h.changed_by_user_id),
        ...activityRows.map((a) => a.actor_user_id),
        ...noteRows.map((n) => n.author_user_id),
      ].filter((id): id is string => Boolean(id)),
    ),
  );

  const actorNameMap = new Map<string, string | null>();
  if (actorIds.length > 0) {
    try {
      const { data: profileRows } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", actorIds);
      for (const p of (profileRows ?? []) as Array<{ id: string; full_name: string | null }>) {
        actorNameMap.set(p.id, p.full_name ?? null);
      }
    } catch {
      // Optional in lightweight unit test doubles
    }
  }

  const componentIds = Array.from(
    new Set(itemRows.map((i) => i.component_id).filter((id): id is string => Boolean(id))),
  );
  const compMap = new Map<string, Pick<ComponentRow, "id" | "is_active" | "approval_status">>();
  const shopCompMap = new Map<
    string,
    Pick<
      ShopComponentRow,
      "component_id" | "availability_status" | "stock_status" | "is_enabled" | "approval_status"
    >
  >();
  let liveInventoryChecked = false;

  if (componentIds.length > 0) {
    try {
      const [compRes, scRes] = await Promise.all([
        supabase.from("components").select("id, is_active, approval_status").in("id", componentIds),
        supabase
          .from("shop_components")
          .select("component_id, availability_status, stock_status, is_enabled, approval_status")
          .eq("shop_id", scoped.shopId)
          .in("component_id", componentIds),
      ]);
      if (!compRes.error && !scRes.error && Array.isArray(scRes.data)) {
        liveInventoryChecked = true;
        for (const c of (compRes.data ?? []) as Array<
          Pick<ComponentRow, "id" | "is_active" | "approval_status">
        >) {
          compMap.set(c.id, c);
        }
        for (const sc of scRes.data as Array<
          Pick<
            ShopComponentRow,
            | "component_id"
            | "availability_status"
            | "stock_status"
            | "is_enabled"
            | "approval_status"
          >
        >) {
          shopCompMap.set(sc.component_id, sc);
        }
      }
    } catch {
      // Optional in lightweight unit test doubles
    }
  }

  const canViewCustomerPii = hasShopPermission(
    scoped.shopMemberRole,
    "SHOP_ENQUIRY_CUSTOMER_PII_VIEW",
  );
  const canUpdateTerminalStatuses = hasShopPermission(
    scoped.shopMemberRole,
    "SHOP_ENQUIRY_STATUS_TERMINAL",
  );
  const canAddNotes = hasShopPermission(scoped.shopMemberRole, "SHOP_ENQUIRY_NOTE_ADD");
  const canUpdateBasicStatuses = hasShopPermission(scoped.shopMemberRole, "SHOP_ENQUIRY_MANAGE");
  const canReopenCancelled = canUpdateTerminalStatuses && enq.status === "CANCELLED";
  const permittedNextStatuses = getPermittedNextStatusesForRole(enq.status, scoped.shopMemberRole);

  const rawPhone = enq.customer_contact_snapshot?.phone ?? "";
  const rawEmail = enq.customer_contact_snapshot?.email ?? "";
  const waCheck = canViewCustomerPii ? validateAndNormalizeShopWhatsApp(rawPhone) : null;
  const shopDisplayName = shop?.name ?? enq.configuration_snapshot?.shop?.name ?? "Our Shop";

  const whatsappToCustomerUrl =
    waCheck?.valid && waCheck.waDigits
      ? buildWhatsAppClickToChatUrl(
          waCheck.waDigits,
          `Hello ${enq.customer_contact_snapshot?.fullName ?? ""}, this is ${shopDisplayName} regarding your BuildMyRig enquiry ${enq.enquiry_no} (${enq.build_name}).`,
        )
      : null;

  const telCustomerHref = canViewCustomerPii && waCheck?.e164 ? `tel:${waCheck.e164}` : null;

  const rawPurpose = enq.configuration_snapshot?.purpose ?? null;
  const purposeLabel =
    rawPurpose && rawPurpose in PC_BUILD_PURPOSE_LABELS
      ? PC_BUILD_PURPOSE_LABELS[rawPurpose as PcBuildPurpose]
      : rawPurpose;

  return {
    id: enq.id,
    enquiryNo: enq.enquiry_no,
    shopId: scoped.shopId,
    shopName: shopDisplayName,
    status: enq.status,
    version: enq.version ?? 1,
    buildId: enq.build_id,
    buildName: enq.build_name,
    purpose: rawPurpose,
    purposeLabel,
    compatibilityStatus: enq.compatibility_status,
    estimatedLoadWatts: enq.estimated_load_watts,
    recommendedPsuWatts: enq.recommended_psu_watts,
    missingSpecGaps: enq.configuration_snapshot?.compatibility?.missingSpecGaps ?? [],
    needsReviewCount: enq.configuration_snapshot?.compatibility?.needsReviewCount ?? 0,
    incompatibleCount: enq.configuration_snapshot?.compatibility?.incompatibleCount ?? 0,
    nextFollowUpAt: enq.next_follow_up_at ?? null,
    lastShopActivityAt: enq.last_shop_activity_at ?? null,
    quotationSharedAt: enq.quotation_shared_at ?? null,
    quotationRef: enq.quotation_ref ?? null,
    confirmedAt: enq.confirmed_at ?? null,
    completedAt: enq.completed_at ?? null,
    cancelledAt: enq.cancelled_at ?? null,
    cancellationReason: enq.cancellation_reason ?? null,
    reopenedAt: enq.reopened_at ?? null,
    reopenReason: enq.reopen_reason ?? null,
    permittedNextStatuses,
    whatsappUrlGeneratedAt: enq.whatsapp_url_generated_at,
    whatsappOpenedAt: enq.whatsapp_opened_at,
    whatsappOpenCount: enq.whatsapp_open_count ?? 0,
    customerConfirmedSentAt: enq.customer_confirmed_sent_at ?? null,
    createdAt: enq.created_at,
    updatedAt: enq.updated_at,
    customer: {
      fullName: enq.customer_contact_snapshot?.fullName ?? "Customer",
      phoneDisplay: canViewCustomerPii ? rawPhone : maskPhone(rawPhone),
      emailDisplay: canViewCustomerPii ? rawEmail : maskEmail(rawEmail),
      phoneCallable: canViewCustomerPii ? rawPhone || null : null,
      emailAddress: canViewCustomerPii ? rawEmail || null : null,
      city: enq.customer_contact_snapshot?.city ?? null,
      pincode: enq.customer_contact_snapshot?.pincode ?? null,
      piiRedacted: !canViewCustomerPii,
    },
    requirements: enq.customer_requirements ?? {},
    configurationSnapshot: enq.configuration_snapshot,
    items: itemRows.map((i) => {
      let liveShopAvailability: ShopEnquiryDetailDto["items"][number]["liveShopAvailability"] =
        null;
      if (liveInventoryChecked && i.component_id) {
        const master = compMap.get(i.component_id);
        const sc = shopCompMap.get(i.component_id);
        const masterActive = master
          ? master.is_active !== false && master.approval_status === "APPROVED"
          : true;
        if (sc) {
          const selectable = Boolean(
            masterActive &&
            sc.is_enabled &&
            sc.approval_status === "APPROVED" &&
            (sc.availability_status === "AVAILABLE" || sc.availability_status === "LIMITED"),
          );
          liveShopAvailability = {
            status: sc.availability_status,
            stockStatus: sc.stock_status,
            isEnabled: sc.is_enabled,
            selectable,
            masterActive,
          };
        } else {
          liveShopAvailability = {
            status: "NOT_LISTED",
            stockStatus: "OUT_OF_STOCK",
            isEnabled: false,
            selectable: false,
            masterActive,
          };
        }
      }

      return {
        id: i.id,
        componentId: i.component_id,
        categorySlug: i.category_slug,
        categoryName: i.category_name,
        skuCode: i.sku_code,
        brand: i.brand,
        modelName: i.model_name,
        quantity: i.quantity,
        availabilityAtSubmit: i.availability_at_submit,
        specsSnapshot: i.specs_snapshot,
        primaryImageUrl: i.primary_image_url,
        liveShopAvailability,
      };
    }),
    statusHistory: historyRows.map((h) => ({
      id: h.id,
      fromStatus: h.from_status,
      toStatus: h.to_status,
      changedByUserId: h.changed_by_user_id,
      changedByName: actorNameMap.get(h.changed_by_user_id) ?? null,
      changeReason: h.change_reason,
      createdAt: h.created_at,
    })),
    activities: activityRows.map((a) => ({
      id: a.id,
      activityType: a.activity_type,
      actorUserId: a.actor_user_id,
      actorName: a.actor_user_id ? (actorNameMap.get(a.actor_user_id) ?? null) : null,
      actorRole: a.actor_role,
      visibilityLevel: classifyActivityVisibility(a.activity_type, a.visibility_level),
      description: a.description,
      metadata: a.metadata,
      createdAt: a.created_at,
    })),
    internalNotes: noteRows.map((n) => {
      const canModifyNote =
        canAddNotes && (canUpdateTerminalStatuses || n.author_user_id === context.userId);
      return {
        id: n.id,
        authorUserId: n.author_user_id,
        authorName: actorNameMap.get(n.author_user_id) ?? null,
        authorRole: n.author_role,
        noteText: n.note_text,
        internalQuoteRef: n.internal_quote_ref,
        nextFollowUpAt: n.next_follow_up_at,
        createdAt: n.created_at,
        updatedAt: n.updated_at ?? n.created_at,
        canEdit: canModifyNote,
        canDelete: canModifyNote,
      };
    }),
    permissions: {
      memberRole: scoped.shopMemberRole,
      canViewCustomerPii,
      canAddNotes,
      canUpdateBasicStatuses,
      canUpdateTerminalStatuses,
      canReopenCancelled,
      canCallOrWhatsAppCustomer: canViewCustomerPii && Boolean(rawPhone),
    },
    communication: {
      whatsappToCustomerUrl,
      telCustomerHref,
      whatsappReplyDisclaimer:
        "Opening WhatsApp launches a direct chat draft in your browser/app; you must manually press Send, and delivery is not tracked automatically.",
    },
  };
}

export async function performShopEnquiryAction(
  context: AuthenticatedContext,
  enquiryIdOrNo: string,
  input: ShopEnquiryActionInput,
  deps?: ShopEnquiryServiceDeps,
): Promise<ShopEnquiryDetailDto> {
  const scoped = assertShopPermission(context, "SHOP_ENQUIRY_MANAGE");
  const supabase = await resolveDbClient(deps);
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  const current = await getShopEnquiryDetail(context, enquiryIdOrNo, { supabase });
  const now = new Date().toISOString();

  if (input.action === "UPDATE_STATUS") {
    if (!input.toStatus) {
      throw new AppError("VALIDATION_ERROR", "Target status is required.", 400);
    }

    if (input.expectedVersion != null && input.expectedVersion !== current.version) {
      throw new AppError(
        "CONFLICT",
        "This enquiry was updated by someone else. Please refresh and try again.",
        409,
        { currentVersion: current.version, expectedVersion: input.expectedVersion },
      );
    }

    const transition = assertValidEnquiryStatusTransition({
      fromStatus: current.status,
      toStatus: input.toStatus,
      reason: input.reason,
      memberRole: scoped.shopMemberRole,
    });

    if (input.toStatus !== current.status) {
      const cleanReason =
        input.reason?.trim() ||
        `Shop ${scoped.shopMemberRole.toLowerCase()} updated status to ${input.toStatus}.`;
      const quotationRef =
        input.toStatus === "QUOTATION_SHARED" && input.quotationRef?.trim()
          ? input.quotationRef.trim()
          : null;

      let usedRpc = false;
      if (typeof supabase.rpc === "function") {
        const rpcRes = await supabase.rpc("transition_shop_enquiry_atomic", {
          p_enquiry_id: current.id,
          p_shop_id: scoped.shopId,
          p_actor_user_id: context.userId,
          p_actor_role: scoped.shopMemberRole,
          p_from_status: current.status,
          p_to_status: input.toStatus,
          p_expected_version: input.expectedVersion ?? current.version,
          p_reason: cleanReason,
          p_quotation_ref: quotationRef,
        });

        if (!rpcRes.error) {
          usedRpc = true;
        } else {
          const msg = rpcRes.error.message ?? "";
          if (msg.includes("CONFLICT_STALE_VERSION") || msg.includes("CONFLICT_STATUS_CHANGED")) {
            throw new AppError(
              "CONFLICT",
              "This enquiry was updated concurrently by another user. Please refresh and try again.",
              409,
            );
          }
          // Fall back when running against lightweight mock DBs without RPC implementations
        }
      }

      if (!usedRpc) {
        const nextVersion = current.version + 1;
        const updatePayload: Database["public"]["Tables"]["enquiries"]["Update"] = {
          status: input.toStatus,
          version: nextVersion,
          last_shop_activity_at: now,
          ...(input.toStatus === "QUOTATION_SHARED"
            ? {
                quotation_shared_at: now,
                quotation_shared_by: context.userId,
                ...(quotationRef ? { quotation_ref: quotationRef } : {}),
              }
            : {}),
          ...(input.toStatus === "CONFIRMED"
            ? { confirmed_at: now, confirmed_by: context.userId }
            : {}),
          ...(input.toStatus === "COMPLETED"
            ? { completed_at: now, completed_by: context.userId }
            : {}),
          ...(input.toStatus === "CANCELLED"
            ? {
                cancelled_at: now,
                cancelled_by: context.userId,
                cancellation_reason: cleanReason,
              }
            : {}),
          ...(transition.isReopening
            ? {
                reopened_at: now,
                reopened_by: context.userId,
                reopen_reason: cleanReason,
              }
            : {}),
        };

        const activityType = transition.isReopening
          ? "SHOP_ENQUIRY_REOPENED"
          : "SHOP_STATUS_UPDATED";
        const activityDescription = transition.isReopening
          ? `Enquiry reopened from Cancelled to Under Discussion: ${cleanReason}`
          : `Status updated from ${current.status} to ${input.toStatus}.`;

        await Promise.all([
          supabase
            .from("enquiries")
            .update(updatePayload)
            .eq("id", current.id)
            .eq("shop_id", scoped.shopId),
          supabase.from("enquiry_status_history").insert({
            enquiry_id: current.id,
            from_status: current.status,
            to_status: input.toStatus,
            changed_by_user_id: context.userId,
            change_reason: cleanReason,
          }),
          supabase.from("enquiry_activities").insert({
            enquiry_id: current.id,
            activity_type: activityType,
            actor_user_id: context.userId,
            actor_role: "SHOP_OWNER",
            description: activityDescription,
            metadata: {
              fromStatus: current.status,
              toStatus: input.toStatus,
              memberRole: scoped.shopMemberRole,
              version: nextVersion,
              ...(quotationRef ? { quotationRef } : {}),
            },
          }),
        ]);

        try {
          await supabase.from("audit_logs").insert({
            actor_user_id: context.userId,
            actor_role: "SHOP_OWNER",
            action: transition.isReopening
              ? "SHOP_ENQUIRY_REOPENED"
              : "SHOP_ENQUIRY_STATUS_UPDATED",
            entity_type: "enquiries",
            entity_id: current.id,
            after_state: {
              shopId: scoped.shopId,
              fromStatus: current.status,
              toStatus: input.toStatus,
              version: nextVersion,
              reason: cleanReason,
            },
          });
        } catch {
          // Optional in lightweight test doubles
        }
      }

      // Phase 27 Notification Hook: customer-visible lifecycle status changes (never exposes notes/pricing)
      const notificationSpec = resolveCustomerNotificationForStatus({
        toStatus: input.toStatus,
        enquiryNo: current.enquiryNo,
        buildName: current.buildName,
        shopName: current.shopName,
        isReopening: transition.isReopening,
      });

      if (notificationSpec) {
        try {
          const { data: ownerRef } = await supabase
            .from("enquiries")
            .select("customer_id")
            .eq("id", current.id)
            .eq("shop_id", scoped.shopId)
            .maybeSingle();

          const customerId = (ownerRef as { customer_id?: string } | null)?.customer_id;
          if (customerId) {
            const notifClient =
              deps?.adminClient !== undefined
                ? deps.adminClient
                : ((isSupabaseConfigured() ? getSupabaseAdminClient() : null) ??
                  deps?.supabase ??
                  null);

            if (notifClient) {
              await dispatchNotification(notifClient, {
                userId: customerId,
                targetRole: "CUSTOMER",
                eventType: notificationSpec.eventType,
                title: notificationSpec.title,
                body: notificationSpec.body,
                entityType: "enquiries",
                entityId: current.id,
                dedupeKey: `enquiry:${current.id}:status:${input.toStatus}:v${current.version + 1}`,
                destinationUrl: `/my-enquiries/${current.id}`,
              });
            }
          }
        } catch {
          // Notification failure must never block transactional status transitions
        }
      }
    }
  } else if (input.action === "ADD_NOTE") {
    assertShopPermission(context, "SHOP_ENQUIRY_NOTE_ADD");
    const noteText = input.noteText?.trim() ?? "";
    if (noteText.length < 2) {
      throw new AppError("VALIDATION_ERROR", "Internal note must be at least 2 characters.", 400);
    }

    await Promise.all([
      supabase.from("enquiry_internal_notes").insert({
        enquiry_id: current.id,
        shop_id: scoped.shopId,
        author_user_id: context.userId,
        author_role: scoped.shopMemberRole,
        note_text: noteText,
        internal_quote_ref: input.internalQuoteRef ?? null,
        next_follow_up_at: input.nextFollowUpAt ?? null,
      }),
      supabase
        .from("enquiries")
        .update({
          last_shop_activity_at: now,
          ...(input.nextFollowUpAt !== undefined
            ? { next_follow_up_at: input.nextFollowUpAt }
            : {}),
        })
        .eq("id", current.id)
        .eq("shop_id", scoped.shopId),
      supabase.from("enquiry_activities").insert({
        enquiry_id: current.id,
        activity_type: "SHOP_NOTE_ADDED",
        actor_user_id: context.userId,
        actor_role: "SHOP_OWNER",
        description: `Shop ${scoped.shopMemberRole.toLowerCase()} added an internal enquiry note.`,
        metadata: { hasFollowUpDate: Boolean(input.nextFollowUpAt) },
      }),
    ]);
  } else if (input.action === "EDIT_NOTE") {
    assertShopPermission(context, "SHOP_ENQUIRY_NOTE_ADD");
    if (!input.noteId) {
      throw new AppError("VALIDATION_ERROR", "noteId is required to edit an internal note.", 400);
    }
    const noteText = input.noteText?.trim() ?? "";
    if (noteText.length < 2) {
      throw new AppError("VALIDATION_ERROR", "Internal note must be at least 2 characters.", 400);
    }

    const { data: existingNote } = await supabase
      .from("enquiry_internal_notes")
      .select("id, author_user_id")
      .eq("id", input.noteId)
      .eq("enquiry_id", current.id)
      .eq("shop_id", scoped.shopId)
      .maybeSingle();

    if (!existingNote) {
      throw new AppError("NOT_FOUND", "Internal note not found for this enquiry.", 404);
    }

    const canEditAny = hasShopPermission(scoped.shopMemberRole, "SHOP_ENQUIRY_STATUS_TERMINAL");
    if (!canEditAny && existingNote.author_user_id !== context.userId) {
      throw new AppError(
        "FORBIDDEN",
        "Staff members can only edit their own internal enquiry notes.",
        403,
      );
    }

    await Promise.all([
      supabase
        .from("enquiry_internal_notes")
        .update({
          note_text: noteText,
          internal_quote_ref: input.internalQuoteRef ?? null,
          ...(input.nextFollowUpAt !== undefined
            ? { next_follow_up_at: input.nextFollowUpAt }
            : {}),
          updated_at: now,
        })
        .eq("id", input.noteId)
        .eq("enquiry_id", current.id)
        .eq("shop_id", scoped.shopId),
      supabase
        .from("enquiries")
        .update({
          last_shop_activity_at: now,
          ...(input.nextFollowUpAt !== undefined
            ? { next_follow_up_at: input.nextFollowUpAt }
            : {}),
        })
        .eq("id", current.id)
        .eq("shop_id", scoped.shopId),
      supabase.from("enquiry_activities").insert({
        enquiry_id: current.id,
        activity_type: "SHOP_NOTE_EDITED",
        actor_user_id: context.userId,
        actor_role: "SHOP_OWNER",
        description: `Shop ${scoped.shopMemberRole.toLowerCase()} edited an internal enquiry note.`,
        metadata: { noteId: input.noteId, memberRole: scoped.shopMemberRole },
      }),
    ]);
  } else if (input.action === "DELETE_NOTE") {
    assertShopPermission(context, "SHOP_ENQUIRY_NOTE_ADD");
    if (!input.noteId) {
      throw new AppError("VALIDATION_ERROR", "noteId is required to delete an internal note.", 400);
    }

    const { data: existingNote } = await supabase
      .from("enquiry_internal_notes")
      .select("id, author_user_id")
      .eq("id", input.noteId)
      .eq("enquiry_id", current.id)
      .eq("shop_id", scoped.shopId)
      .maybeSingle();

    if (!existingNote) {
      throw new AppError("NOT_FOUND", "Internal note not found for this enquiry.", 404);
    }

    const canDeleteAny = hasShopPermission(scoped.shopMemberRole, "SHOP_ENQUIRY_STATUS_TERMINAL");
    if (!canDeleteAny && existingNote.author_user_id !== context.userId) {
      throw new AppError(
        "FORBIDDEN",
        "Staff members can only delete their own internal enquiry notes.",
        403,
      );
    }

    await Promise.all([
      supabase
        .from("enquiry_internal_notes")
        .delete()
        .eq("id", input.noteId)
        .eq("enquiry_id", current.id)
        .eq("shop_id", scoped.shopId),
      supabase
        .from("enquiries")
        .update({ last_shop_activity_at: now })
        .eq("id", current.id)
        .eq("shop_id", scoped.shopId),
      supabase.from("enquiry_activities").insert({
        enquiry_id: current.id,
        activity_type: "SHOP_NOTE_DELETED",
        actor_user_id: context.userId,
        actor_role: "SHOP_OWNER",
        description: `Shop ${scoped.shopMemberRole.toLowerCase()} removed an internal enquiry note.`,
        metadata: { noteId: input.noteId, memberRole: scoped.shopMemberRole },
      }),
    ]);
  } else if (input.action === "LOG_COMMUNICATION") {
    const channel = input.communicationChannel ?? "PHONE_CALL";
    const channelLabel = COMMUNICATION_CHANNEL_LABELS[channel];
    const desc =
      channel === "WHATSAPP"
        ? "Shop team opened customer WhatsApp Click-to-Chat link (manual outreach; delivery unverified)."
        : `${channelLabel} logged by shop team.`;

    await Promise.all([
      supabase
        .from("enquiries")
        .update({ last_shop_activity_at: now })
        .eq("id", current.id)
        .eq("shop_id", scoped.shopId),
      supabase.from("enquiry_activities").insert({
        enquiry_id: current.id,
        activity_type: "SHOP_COMMUNICATION_LOGGED",
        actor_user_id: context.userId,
        actor_role: "SHOP_OWNER",
        description: input.reason?.trim() ? `${desc} (${input.reason.trim()})` : desc,
        metadata: { channel, channelLabel, memberRole: scoped.shopMemberRole },
      }),
    ]);
  } else if (input.action === "SCHEDULE_FOLLOW_UP") {
    await Promise.all([
      supabase
        .from("enquiries")
        .update({
          next_follow_up_at: input.nextFollowUpAt ?? null,
          last_shop_activity_at: now,
        })
        .eq("id", current.id)
        .eq("shop_id", scoped.shopId),
      supabase.from("enquiry_activities").insert({
        enquiry_id: current.id,
        activity_type: "SHOP_FOLLOW_UP_UPDATED",
        actor_user_id: context.userId,
        actor_role: "SHOP_OWNER",
        description: input.nextFollowUpAt
          ? `Follow-up scheduled for ${new Date(input.nextFollowUpAt).toLocaleString()}.`
          : "Follow-up reminder cleared.",
        metadata: { nextFollowUpAt: input.nextFollowUpAt ?? null },
      }),
    ]);
  } else if (input.action === "REVALIDATE_AVAILABILITY") {
    const unavailableItems = current.items.filter(
      (item) => item.liveShopAvailability && !item.liveShopAvailability.selectable,
    );
    const availableCount = current.items.length - unavailableItems.length;
    const summaryText =
      unavailableItems.length === 0
        ? `Live inventory recheck: all ${current.items.length} snapshot components are currently selectable in shop stock.`
        : `Live inventory recheck: ${availableCount}/${current.items.length} components selectable; ${unavailableItems.length} item(s) unavailable or out of stock (${unavailableItems.map((u) => u.modelName).join(", ")}). Submitted snapshot preserved.`;

    await Promise.all([
      supabase
        .from("enquiries")
        .update({ last_shop_activity_at: now })
        .eq("id", current.id)
        .eq("shop_id", scoped.shopId),
      supabase.from("enquiry_activities").insert({
        enquiry_id: current.id,
        activity_type: "SHOP_AVAILABILITY_REVALIDATED",
        actor_user_id: context.userId,
        actor_role: "SHOP_OWNER",
        description: summaryText,
        metadata: {
          totalItems: current.items.length,
          availableCount,
          unavailableCount: unavailableItems.length,
          unavailableSkus: unavailableItems.map((u) => u.skuCode),
          memberRole: scoped.shopMemberRole,
        },
      }),
    ]);
  }

  return getShopEnquiryDetail(context, current.id, { supabase });
}
