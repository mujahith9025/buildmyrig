import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { assertRoleAccess, assertShopPermission } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { invalidatePublicCacheByTag, PUBLIC_CACHE_TAGS } from "@/lib/cache/public-cache";
import { isSupabaseConfigured } from "@/lib/env";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";
import {
  adminModerateReviewSchema,
  adminReviewFilterSchema,
  assessReviewAbuseSignals,
  assertNoReviewCommercialLeak,
  createReviewSchema,
  editReviewSchema,
  flagReviewSchema,
  isEnquiryEligibleForReview,
  sanitizeAndGuardShopResponseText,
  sanitizeReviewText,
  shopReviewFilterSchema,
  shopReviewResponseSchema,
} from "@/lib/validation/reviews";
import { dispatchNotification } from "@/services/notification.service";
import type {
  Database,
  ReviewModerationStatus,
  ShopReviewReportRow,
  ShopReviewResponseRow,
  ShopReviewRow,
} from "@/types/database.types";

export interface ReviewServiceDeps {
  supabase?: SupabaseClient<Database> | null;
  adminClient?: SupabaseClient<Database> | null;
}

export interface ShopRatingDistribution {
  5: number;
  4: number;
  3: number;
  2: number;
  1: number;
}

export interface ShopRatingSummaryDto {
  averageRating: number | null;
  publishedReviewCount: number;
  distribution: ShopRatingDistribution;
  categoryAverages: {
    communication: number | null;
    availability: number | null;
    service: number | null;
    enquiryHandling: number | null;
  };
}

export interface PublicShopReviewDto {
  id: string;
  shopId: string;
  reviewerDisplayName: string;
  overallRating: number;
  communicationRating: number | null;
  availabilityRating: number | null;
  serviceRating: number | null;
  enquiryHandlingRating: number | null;
  title: string | null;
  reviewText: string;
  verifiedInteraction: boolean;
  isEdited: boolean;
  createdAt: string;
  updatedAt: string;
  shopResponse: {
    id: string;
    responseText: string;
    createdAt: string;
    updatedAt: string;
  } | null;
}

export interface PublicShopReviewsResultDto {
  shopId: string;
  summary: ShopRatingSummaryDto;
  reviews: PublicShopReviewDto[];
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
}

export interface CustomerOwnReviewDto {
  id: string;
  shopId: string;
  shopName: string;
  shopSlug: string;
  enquiryId: string;
  enquiryNo: string | null;
  overallRating: number;
  communicationRating: number | null;
  availabilityRating: number | null;
  serviceRating: number | null;
  enquiryHandlingRating: number | null;
  title: string | null;
  reviewText: string;
  status: ReviewModerationStatus;
  canEdit: boolean;
  canRequestReconsideration: boolean;
  editCount: number;
  verifiedInteraction: boolean;
  createdAt: string;
  updatedAt: string;
  shopResponse: {
    responseText: string;
    updatedAt: string;
  } | null;
}

export interface CustomerEnquiryReviewEligibilityDto {
  eligible: boolean;
  reason: string;
  enquiryStatus: string;
  shop: {
    id: string;
    name: string;
    slug: string;
  };
  existingReview: CustomerOwnReviewDto | null;
}

export interface ShopOwnerReviewItemDto extends PublicShopReviewDto {
  enquiryNo: string | null;
  flaggedByShop: boolean;
}

export interface ShopOwnerReviewsResultDto {
  summary: ShopRatingSummaryDto;
  analytics: {
    responseRatePercent: number;
    averageResponseHours: number | null;
    respondedCount: number;
    pendingResponseCount: number;
    openFlagsCount: number;
  };
  reviews: ShopOwnerReviewItemDto[];
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
}

export interface AdminModerationReviewDto {
  id: string;
  shopId: string;
  shopName: string;
  shopSlug: string;
  customerId: string;
  customerDisplayName: string;
  enquiryId: string;
  enquiryNo: string | null;
  overallRating: number;
  communicationRating: number | null;
  availabilityRating: number | null;
  serviceRating: number | null;
  enquiryHandlingRating: number | null;
  title: string | null;
  reviewText: string;
  status: ReviewModerationStatus;
  moderationReason: string | null;
  moderatedAt: string | null;
  editCount: number;
  verifiedInteraction: boolean;
  createdAt: string;
  updatedAt: string;
  shopResponse: {
    responseText: string;
    updatedAt: string;
  } | null;
  reports: Array<{
    id: string;
    reporterRole: string;
    reasonCategory: string;
    details: string;
    status: string;
    createdAt: string;
  }>;
}

export interface AdminReviewAnalyticsDto {
  counts: {
    totalReviews: number;
    publishedCount: number;
    pendingCount: number;
    flaggedCount: number;
    rejectedCount: number;
    hiddenCount: number;
    openReportsCount: number;
  };
  averagePublishedRating: number | null;
  shopResponseRatePercent: number;
  averageResponseHours: number | null;
  suspiciousBurstCount: number;
  topShops: Array<{
    shopId: string;
    shopName: string;
    shopSlug: string;
    averageRating: number;
    reviewCount: number;
  }>;
  lowRatedAlerts: Array<{
    shopId: string;
    shopName: string;
    shopSlug: string;
    averageRating: number;
    reviewCount: number;
  }>;
}

const CUSTOMER_MAX_EDITS = 3;

export function maskReviewerName(fullName: string | null | undefined): string {
  const cleaned = (fullName ?? "").replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return "Verified Customer";
  }
  const parts = cleaned.split(" ").filter(Boolean);
  if (parts.length === 1) {
    const first = parts[0]!;
    return first.length > 2 ? `${first.slice(0, 1).toUpperCase()}${first.slice(1)}` : first;
  }
  const first = parts[0]!;
  const lastInitial = parts[parts.length - 1]!.slice(0, 1).toUpperCase();
  return `${first} ${lastInitial}.`;
}

function emptyDistribution(): ShopRatingDistribution {
  return { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function computePublicRatingSummary(rows: readonly ShopReviewRow[]): ShopRatingSummaryDto {
  const published = rows.filter((row) => row.status === "PUBLISHED");
  const count = published.length;
  const dist = emptyDistribution();

  if (count === 0) {
    return {
      averageRating: null,
      publishedReviewCount: 0,
      distribution: dist,
      categoryAverages: {
        communication: null,
        availability: null,
        service: null,
        enquiryHandling: null,
      },
    };
  }

  let overallSum = 0;
  let commSum = 0;
  let commCount = 0;
  let availSum = 0;
  let availCount = 0;
  let servSum = 0;
  let servCount = 0;
  let handSum = 0;
  let handCount = 0;

  for (const row of published) {
    overallSum += row.overall_rating;
    const starKey = row.overall_rating as 1 | 2 | 3 | 4 | 5;
    if (starKey >= 1 && starKey <= 5) {
      dist[starKey] += 1;
    }
    if (typeof row.communication_rating === "number") {
      commSum += row.communication_rating;
      commCount += 1;
    }
    if (typeof row.availability_rating === "number") {
      availSum += row.availability_rating;
      availCount += 1;
    }
    if (typeof row.service_rating === "number") {
      servSum += row.service_rating;
      servCount += 1;
    }
    if (typeof row.enquiry_handling_rating === "number") {
      handSum += row.enquiry_handling_rating;
      handCount += 1;
    }
  }

  return {
    averageRating: roundOneDecimal(overallSum / count),
    publishedReviewCount: count,
    distribution: dist,
    categoryAverages: {
      communication: commCount > 0 ? roundOneDecimal(commSum / commCount) : null,
      availability: availCount > 0 ? roundOneDecimal(availSum / availCount) : null,
      service: servCount > 0 ? roundOneDecimal(servSum / servCount) : null,
      enquiryHandling: handCount > 0 ? roundOneDecimal(handSum / handCount) : null,
    },
  };
}

function getAdmin(deps?: ReviewServiceDeps): SupabaseClient<Database> {
  return deps?.adminClient ?? getSupabaseAdminClient();
}

async function getReaderClient(deps?: ReviewServiceDeps): Promise<SupabaseClient<Database> | null> {
  if (deps?.adminClient) return deps.adminClient;
  if (deps?.supabase) return deps.supabase;
  if (!isSupabaseConfigured()) return null;
  return await getSupabaseServerClient();
}

async function recordReviewAudit(
  admin: SupabaseClient<Database>,
  payload: {
    actorUserId: string | null;
    actorRole: AuthenticatedContext["role"] | null;
    action: string;
    entityType: string;
    entityId: string | null;
    beforeState?: Record<string, unknown> | null;
    afterState?: Record<string, unknown> | null;
  },
): Promise<void> {
  try {
    await admin.from("audit_logs").insert({
      actor_user_id: payload.actorUserId,
      actor_role: payload.actorRole,
      action: payload.action,
      entity_type: payload.entityType,
      entity_id: payload.entityId,
      before_state: payload.beforeState ?? null,
      after_state: payload.afterState ?? null,
    });
  } catch {
    // Non-fatal in case a stripped unit test double omits audit_logs
  }
}

function sortReviewRows(
  rows: ShopReviewRow[],
  sort: "newest" | "oldest" | "rating_desc" | "rating_asc",
): ShopReviewRow[] {
  const copy = [...rows];
  copy.sort((a, b) => {
    if (sort === "oldest") {
      return a.created_at.localeCompare(b.created_at);
    }
    if (sort === "rating_desc") {
      if (b.overall_rating !== a.overall_rating) return b.overall_rating - a.overall_rating;
      return b.created_at.localeCompare(a.created_at);
    }
    if (sort === "rating_asc") {
      if (a.overall_rating !== b.overall_rating) return a.overall_rating - b.overall_rating;
      return b.created_at.localeCompare(a.created_at);
    }
    return b.created_at.localeCompare(a.created_at);
  });
  return copy;
}

/**
 * Computes published-only rating counts & averages for public shop directory cards safely.
 */
export async function getPublicShopRatingStatsMap(
  supabase: SupabaseClient<Database>,
  shopIds: string[],
): Promise<Map<string, { averageRating: number | null; publishedReviewCount: number }>> {
  const result = new Map<string, { averageRating: number | null; publishedReviewCount: number }>();
  if (shopIds.length === 0) return result;

  try {
    const { data, error } = await supabase
      .from("shop_reviews")
      .select("shop_id, overall_rating, status")
      .in("shop_id", shopIds)
      .eq("status", "PUBLISHED");

    if (error || !data) {
      return result;
    }

    const grouped = new Map<string, { sum: number; count: number }>();
    for (const row of data) {
      if (row.status !== "PUBLISHED") continue;
      const entry = grouped.get(row.shop_id) ?? { sum: 0, count: 0 };
      entry.sum += row.overall_rating;
      entry.count += 1;
      grouped.set(row.shop_id, entry);
    }

    for (const [shopId, agg] of grouped.entries()) {
      result.set(shopId, {
        averageRating: agg.count > 0 ? roundOneDecimal(agg.sum / agg.count) : null,
        publishedReviewCount: agg.count,
      });
    }
  } catch {
    // Gracefully fallback when shop_reviews table is absent in earlier test mocks
  }

  return result;
}

export async function getPublicShopReviewsSummary(
  shopId: string,
  rawFilter: Record<string, unknown> = {},
  deps?: ReviewServiceDeps,
): Promise<PublicShopReviewsResultDto> {
  const safeShopId = uuidSchema.parse(shopId);
  const filter = shopReviewFilterSchema.parse(rawFilter);

  const client = await getReaderClient(deps);
  if (!client) {
    return assertNoReviewCommercialLeak<PublicShopReviewsResultDto>({
      shopId: safeShopId,
      summary: computePublicRatingSummary([]),
      reviews: [],
      pagination: { page: filter.page, pageSize: filter.pageSize, totalCount: 0, totalPages: 1 },
    });
  }

  const { data: reviewRows, error } = await client
    .from("shop_reviews")
    .select("*")
    .eq("shop_id", safeShopId)
    .eq("status", "PUBLISHED");

  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to load published shop reviews.", 500);
  }

  const publishedRows = (reviewRows ?? []).filter((r) => r.status === "PUBLISHED");
  const summary = computePublicRatingSummary(publishedRows);

  const filtered = filter.rating
    ? publishedRows.filter((r) => r.overall_rating === filter.rating)
    : publishedRows;
  const sorted = sortReviewRows(filtered, filter.sort);

  const totalCount = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / filter.pageSize));
  const safePage = Math.min(filter.page, totalPages);
  const start = (safePage - 1) * filter.pageSize;
  const pageRows = sorted.slice(start, start + filter.pageSize);

  const customerIds = Array.from(new Set(pageRows.map((r) => r.customer_id)));
  const reviewIds = pageRows.map((r) => r.id);

  const [profilesRes, responsesRes] = await Promise.all([
    customerIds.length > 0
      ? client.from("profiles").select("id, full_name").in("id", customerIds)
      : Promise.resolve({
          data: [] as Array<{ id: string; full_name: string | null }>,
          error: null,
        }),
    reviewIds.length > 0
      ? client.from("shop_review_responses").select("*").in("review_id", reviewIds)
      : Promise.resolve({ data: [] as ShopReviewResponseRow[], error: null }),
  ]);

  const nameById = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, maskReviewerName(p.full_name)]),
  );
  const respByReviewId = new Map((responsesRes.data ?? []).map((resp) => [resp.review_id, resp]));

  const reviews: PublicShopReviewDto[] = pageRows.map((r) => {
    const resp = respByReviewId.get(r.id);
    return {
      id: r.id,
      shopId: r.shop_id,
      reviewerDisplayName: nameById.get(r.customer_id) ?? "Verified Customer",
      overallRating: r.overall_rating,
      communicationRating: r.communication_rating,
      availabilityRating: r.availability_rating,
      serviceRating: r.service_rating,
      enquiryHandlingRating: r.enquiry_handling_rating,
      title: r.title,
      reviewText: r.review_text,
      verifiedInteraction: r.verified_interaction,
      isEdited: r.edit_count > 0,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      shopResponse: resp
        ? {
            id: resp.id,
            responseText: resp.response_text,
            createdAt: resp.created_at,
            updatedAt: resp.updated_at,
          }
        : null,
    };
  });

  return assertNoReviewCommercialLeak<PublicShopReviewsResultDto>({
    shopId: safeShopId,
    summary,
    reviews,
    pagination: {
      page: safePage,
      pageSize: filter.pageSize,
      totalCount,
      totalPages,
    },
  });
}

export async function getCustomerReviewEligibilityForEnquiry(
  context: AuthenticatedContext,
  enquiryId: string,
  deps?: ReviewServiceDeps,
): Promise<CustomerEnquiryReviewEligibilityDto> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const safeEnquiryId = uuidSchema.parse(enquiryId);
  const admin = getAdmin(deps);

  const { data: enquiry, error } = await admin
    .from("enquiries")
    .select("id, enquiry_no, customer_id, shop_id, status")
    .eq("id", safeEnquiryId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error || !enquiry) {
    throw new AppError("NOT_FOUND", "Enquiry record not found.", 404);
  }
  if (enquiry.customer_id !== context.userId) {
    throw new AppError("FORBIDDEN", "You can only review your own enquiries.", 403);
  }

  const [{ data: shop }, { data: existing }] = await Promise.all([
    admin.from("shops").select("id, name, slug").eq("id", enquiry.shop_id).maybeSingle(),
    admin.from("shop_reviews").select("*").eq("enquiry_id", safeEnquiryId).maybeSingle(),
  ]);

  let existingDto: CustomerOwnReviewDto | null = null;
  if (existing) {
    const { data: resp } = await admin
      .from("shop_review_responses")
      .select("response_text, updated_at")
      .eq("review_id", existing.id)
      .maybeSingle();

    existingDto = {
      id: existing.id,
      shopId: existing.shop_id,
      shopName: shop?.name ?? "Shop",
      shopSlug: shop?.slug ?? "",
      enquiryId: existing.enquiry_id,
      enquiryNo: enquiry.enquiry_no,
      overallRating: existing.overall_rating,
      communicationRating: existing.communication_rating,
      availabilityRating: existing.availability_rating,
      serviceRating: existing.service_rating,
      enquiryHandlingRating: existing.enquiry_handling_rating,
      title: existing.title,
      reviewText: existing.review_text,
      status: existing.status,
      canEdit:
        (existing.status === "PENDING_MODERATION" || existing.status === "PUBLISHED") &&
        existing.edit_count < CUSTOMER_MAX_EDITS,
      canRequestReconsideration: existing.status === "REJECTED" || existing.status === "HIDDEN",
      editCount: existing.edit_count,
      verifiedInteraction: existing.verified_interaction,
      createdAt: existing.created_at,
      updatedAt: existing.updated_at,
      shopResponse: resp ? { responseText: resp.response_text, updatedAt: resp.updated_at } : null,
    };
  }

  const eligible = !existing && isEnquiryEligibleForReview(enquiry.status);
  const reason = existing
    ? "A review has already been submitted for this enquiry."
    : eligible
      ? "This completed enquiry is eligible for a verified customer review."
      : `Reviews unlock once the shop marks your enquiry as COMPLETED (current status: ${enquiry.status}).`;

  return assertNoReviewCommercialLeak({
    eligible,
    reason,
    enquiryStatus: enquiry.status,
    shop: {
      id: enquiry.shop_id,
      name: shop?.name ?? "Shop",
      slug: shop?.slug ?? "",
    },
    existingReview: existingDto,
  });
}

export async function submitCustomerReview(
  context: AuthenticatedContext,
  rawInput: unknown,
  deps?: ReviewServiceDeps,
): Promise<CustomerOwnReviewDto> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const input = createReviewSchema.parse(rawInput);
  const admin = getAdmin(deps);

  const { data: enquiry, error: enqError } = await admin
    .from("enquiries")
    .select("id, enquiry_no, customer_id, shop_id, status")
    .eq("id", input.enquiryId)
    .is("deleted_at", null)
    .maybeSingle();

  if (enqError || !enquiry) {
    throw new AppError("NOT_FOUND", "Enquiry record not found.", 404);
  }
  if (enquiry.customer_id !== context.userId) {
    throw new AppError("FORBIDDEN", "You can only review your own completed enquiry.", 403);
  }
  if (enquiry.shop_id !== input.shopId) {
    throw new AppError(
      "VALIDATION_ERROR",
      "The selected shop does not match this enquiry's shop.",
      400,
    );
  }
  if (!isEnquiryEligibleForReview(enquiry.status)) {
    throw new AppError(
      "CONFLICT",
      "Reviews are permitted only for enquiries that have reached COMPLETED status.",
      409,
    );
  }

  const [{ data: duplicate }, { data: shop }] = await Promise.all([
    admin.from("shop_reviews").select("id").eq("enquiry_id", input.enquiryId).maybeSingle(),
    admin
      .from("shops")
      .select("id, name, slug, approval_status, is_active, deleted_at")
      .eq("id", input.shopId)
      .maybeSingle(),
  ]);

  if (duplicate) {
    throw new AppError(
      "CONFLICT",
      "A review has already been submitted for this completed enquiry.",
      409,
    );
  }

  if (!shop || shop.deleted_at || shop.approval_status !== "APPROVED" || !shop.is_active) {
    throw new AppError("NOT_FOUND", "Approved target shop was not found.", 404);
  }

  const abuseCheck = assessReviewAbuseSignals(input.reviewText);

  // Burst detection: >3 reviews submitted by the same user inside a 10-minute window routes cleanly to FLAGGED
  let burstFlagReason: string | null = null;
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data: recentCustomerReviews } = await admin
    .from("shop_reviews")
    .select("id, created_at")
    .eq("customer_id", context.userId);
  const recentBurstCount = (recentCustomerReviews ?? []).filter(
    (r) => r.created_at >= tenMinutesAgo,
  ).length;
  if (recentBurstCount >= 3) {
    burstFlagReason = "High review submission velocity detected; queued for moderation review.";
  }

  const flagged = abuseCheck.flagged || Boolean(burstFlagReason);
  const initialStatus: ReviewModerationStatus = flagged ? "FLAGGED" : "PENDING_MODERATION";
  const initialReason = abuseCheck.flagReason ?? burstFlagReason ?? null;

  const { data: inserted, error: insertError } = await admin
    .from("shop_reviews")
    .insert({
      shop_id: input.shopId,
      customer_id: context.userId,
      enquiry_id: input.enquiryId,
      overall_rating: input.overallRating,
      communication_rating: input.communicationRating ?? null,
      availability_rating: input.availabilityRating ?? null,
      service_rating: input.serviceRating ?? null,
      enquiry_handling_rating: input.enquiryHandlingRating ?? null,
      title: input.title ?? null,
      review_text: abuseCheck.sanitizedText,
      status: initialStatus,
      verified_interaction: true,
      edit_count: 0,
      moderation_reason: initialReason,
    })
    .select("*")
    .single();

  if (insertError || !inserted) {
    throw new AppError("INTERNAL_ERROR", "Unable to save customer review.", 500);
  }

  await Promise.all([
    recordReviewAudit(admin, {
      actorUserId: context.userId,
      actorRole: "CUSTOMER",
      action: "REVIEW_SUBMITTED",
      entityType: "shop_reviews",
      entityId: inserted.id,
      afterState: {
        shop_id: inserted.shop_id,
        enquiry_id: inserted.enquiry_id,
        overall_rating: inserted.overall_rating,
        status: inserted.status,
      },
    }),
    dispatchNotification(admin, {
      userId: context.userId,
      targetRole: "CUSTOMER",
      eventType: "REVIEW_SUBMITTED",
      title: "Review submitted for moderation",
      body: `Thank you for reviewing ${shop.name}. Your feedback is queued for moderation before appearing publicly.`,
      entityType: "shop_reviews",
      entityId: inserted.id,
      dedupeKey: `review:submitted:${inserted.id}`,
      destinationUrl: `/my-enquiries/${enquiry.id}`,
    }),
    dispatchNotification(admin, {
      targetRole: "SUPER_ADMIN",
      eventType: flagged ? "REVIEW_FLAGGED_SUBMISSION" : "REVIEW_PENDING_MODERATION",
      title: flagged
        ? "Flagged shop review requires moderation"
        : "New customer review awaiting moderation",
      body: flagged
        ? `A review for ${shop.name} (${inserted.overall_rating}/5) triggered automated abuse/velocity screening.`
        : `A ${inserted.overall_rating}-star customer review was submitted for ${shop.name}.`,
      entityType: "shop_reviews",
      entityId: inserted.id,
      dedupeKey: `review:admin_queue:${inserted.id}`,
      destinationUrl: "/admin/reviews",
    }),
  ]);

  return assertNoReviewCommercialLeak<CustomerOwnReviewDto>({
    id: inserted.id,
    shopId: inserted.shop_id,
    shopName: shop.name,
    shopSlug: shop.slug,
    enquiryId: inserted.enquiry_id,
    enquiryNo: enquiry.enquiry_no,
    overallRating: inserted.overall_rating,
    communicationRating: inserted.communication_rating,
    availabilityRating: inserted.availability_rating,
    serviceRating: inserted.service_rating,
    enquiryHandlingRating: inserted.enquiry_handling_rating,
    title: inserted.title,
    reviewText: inserted.review_text,
    status: inserted.status,
    canEdit: true,
    canRequestReconsideration: false,
    editCount: inserted.edit_count,
    verifiedInteraction: inserted.verified_interaction,
    createdAt: inserted.created_at,
    updatedAt: inserted.updated_at,
    shopResponse: null,
  });
}

export async function editCustomerReview(
  context: AuthenticatedContext,
  reviewId: string,
  rawInput: unknown,
  deps?: ReviewServiceDeps,
): Promise<CustomerOwnReviewDto> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const safeId = uuidSchema.parse(reviewId);
  const input = editReviewSchema.parse(rawInput);
  const admin = getAdmin(deps);

  const { data: existing, error } = await admin
    .from("shop_reviews")
    .select("*")
    .eq("id", safeId)
    .maybeSingle();

  if (error || !existing) {
    throw new AppError("NOT_FOUND", "Review not found.", 404);
  }
  if (existing.customer_id !== context.userId) {
    throw new AppError("FORBIDDEN", "You can only edit your own reviews.", 403);
  }
  if (existing.status !== "PENDING_MODERATION" && existing.status !== "PUBLISHED") {
    throw new AppError(
      "CONFLICT",
      "Only pending or published reviews may be edited directly. Rejected or hidden reviews can request moderation reconsideration.",
      409,
    );
  }
  if (existing.edit_count >= CUSTOMER_MAX_EDITS) {
    throw new AppError(
      "CONFLICT",
      `Maximum edit limit (${CUSTOMER_MAX_EDITS}) reached for this review.`,
      409,
    );
  }

  const nextTextRaw = input.reviewText ?? existing.review_text;
  const abuseCheck = assessReviewAbuseSignals(nextTextRaw);
  const nextStatus: ReviewModerationStatus = abuseCheck.flagged ? "FLAGGED" : "PENDING_MODERATION";

  const { data: updated, error: updateErr } = await admin
    .from("shop_reviews")
    .update({
      overall_rating: input.overallRating ?? existing.overall_rating,
      communication_rating:
        input.communicationRating !== undefined
          ? input.communicationRating
          : existing.communication_rating,
      availability_rating:
        input.availabilityRating !== undefined
          ? input.availabilityRating
          : existing.availability_rating,
      service_rating:
        input.serviceRating !== undefined ? input.serviceRating : existing.service_rating,
      enquiry_handling_rating:
        input.enquiryHandlingRating !== undefined
          ? input.enquiryHandlingRating
          : existing.enquiry_handling_rating,
      title: input.title !== undefined ? input.title : existing.title,
      review_text: abuseCheck.sanitizedText,
      status: nextStatus,
      moderation_reason: abuseCheck.flagged ? abuseCheck.flagReason : null,
      edit_count: existing.edit_count + 1,
      last_edited_at: new Date().toISOString(),
    })
    .eq("id", safeId)
    .select("*")
    .single();

  if (updateErr || !updated) {
    throw new AppError("INTERNAL_ERROR", "Unable to update customer review.", 500);
  }

  const [{ data: shop }, { data: enquiry }, { data: resp }] = await Promise.all([
    admin.from("shops").select("id, name, slug").eq("id", updated.shop_id).maybeSingle(),
    admin.from("enquiries").select("id, enquiry_no").eq("id", updated.enquiry_id).maybeSingle(),
    admin
      .from("shop_review_responses")
      .select("response_text, updated_at")
      .eq("review_id", updated.id)
      .maybeSingle(),
  ]);

  await Promise.all([
    recordReviewAudit(admin, {
      actorUserId: context.userId,
      actorRole: "CUSTOMER",
      action: "REVIEW_EDITED",
      entityType: "shop_reviews",
      entityId: updated.id,
      beforeState: {
        overall_rating: existing.overall_rating,
        status: existing.status,
        edit_count: existing.edit_count,
      },
      afterState: {
        overall_rating: updated.overall_rating,
        status: updated.status,
        edit_count: updated.edit_count,
      },
    }),
    dispatchNotification(admin, {
      targetRole: "SUPER_ADMIN",
      eventType: "REVIEW_EDITED_REMODERATION",
      title: "Edited customer review requires re-moderation",
      body: `Customer edited review for ${shop?.name ?? "shop"}; status moved to ${updated.status}.`,
      entityType: "shop_reviews",
      entityId: updated.id,
      dedupeKey: `review:edited:${updated.id}:${updated.edit_count}`,
      destinationUrl: "/admin/reviews",
    }),
  ]);

  return assertNoReviewCommercialLeak({
    id: updated.id,
    shopId: updated.shop_id,
    shopName: shop?.name ?? "Shop",
    shopSlug: shop?.slug ?? "",
    enquiryId: updated.enquiry_id,
    enquiryNo: enquiry?.enquiry_no ?? null,
    overallRating: updated.overall_rating,
    communicationRating: updated.communication_rating,
    availabilityRating: updated.availability_rating,
    serviceRating: updated.service_rating,
    enquiryHandlingRating: updated.enquiry_handling_rating,
    title: updated.title,
    reviewText: updated.review_text,
    status: updated.status,
    canEdit: updated.edit_count < CUSTOMER_MAX_EDITS,
    canRequestReconsideration: false,
    editCount: updated.edit_count,
    verifiedInteraction: updated.verified_interaction,
    createdAt: updated.created_at,
    updatedAt: updated.updated_at,
    shopResponse: resp ? { responseText: resp.response_text, updatedAt: resp.updated_at } : null,
  });
}

export async function requestModerationReconsideration(
  context: AuthenticatedContext,
  reviewId: string,
  detailsRaw: string,
  deps?: ReviewServiceDeps,
): Promise<{ submitted: boolean }> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const safeId = uuidSchema.parse(reviewId);
  const details = sanitizeReviewText(detailsRaw);
  if (details.length < 5) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Provide reconsideration details (at least 5 characters).",
      400,
    );
  }
  const admin = getAdmin(deps);

  const { data: review } = await admin
    .from("shop_reviews")
    .select("*")
    .eq("id", safeId)
    .maybeSingle();

  if (!review) {
    throw new AppError("NOT_FOUND", "Review not found.", 404);
  }
  if (review.customer_id !== context.userId) {
    throw new AppError(
      "FORBIDDEN",
      "You can only request review reconsideration for your own review.",
      403,
    );
  }
  if (review.status !== "REJECTED" && review.status !== "HIDDEN") {
    throw new AppError(
      "CONFLICT",
      "Reconsideration can only be requested for rejected or hidden reviews.",
      409,
    );
  }

  await admin.from("shop_review_reports").insert({
    review_id: review.id,
    shop_id: review.shop_id,
    reporter_user_id: context.userId,
    reporter_role: "CUSTOMER",
    reason_category: "MODERATION_RECONSIDERATION",
    details,
    status: "OPEN",
  });

  await Promise.all([
    recordReviewAudit(admin, {
      actorUserId: context.userId,
      actorRole: "CUSTOMER",
      action: "REVIEW_RECONSIDERATION_REQUESTED",
      entityType: "shop_reviews",
      entityId: review.id,
    }),
    dispatchNotification(admin, {
      targetRole: "SUPER_ADMIN",
      eventType: "REVIEW_RECONSIDERATION_REQUESTED",
      title: "Customer requested review reconsideration",
      body: "A customer requested moderation reconsideration on a rejected/hidden review.",
      entityType: "shop_reviews",
      entityId: review.id,
      dedupeKey: `review:reconsider:${review.id}`,
      destinationUrl: "/admin/reviews",
    }),
  ]);

  return { submitted: true };
}

export async function listCustomerOwnReviews(
  context: AuthenticatedContext,
  deps?: ReviewServiceDeps,
): Promise<CustomerOwnReviewDto[]> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const admin = getAdmin(deps);

  const { data: rows, error } = await admin
    .from("shop_reviews")
    .select("*")
    .eq("customer_id", context.userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to load your reviews.", 500);
  }

  const list = rows ?? [];
  if (list.length === 0) return [];

  const shopIds = Array.from(new Set(list.map((r) => r.shop_id)));
  const enquiryIds = Array.from(new Set(list.map((r) => r.enquiry_id)));
  const reviewIds = list.map((r) => r.id);

  const [shopsRes, enquiriesRes, responsesRes] = await Promise.all([
    admin.from("shops").select("id, name, slug").in("id", shopIds),
    admin.from("enquiries").select("id, enquiry_no").in("id", enquiryIds),
    admin.from("shop_review_responses").select("*").in("review_id", reviewIds),
  ]);

  const shopMap = new Map((shopsRes.data ?? []).map((s) => [s.id, s]));
  const enqMap = new Map((enquiriesRes.data ?? []).map((e) => [e.id, e]));
  const respMap = new Map((responsesRes.data ?? []).map((resp) => [resp.review_id, resp]));

  const dtos: CustomerOwnReviewDto[] = list.map((r) => {
    const shop = shopMap.get(r.shop_id);
    const enq = enqMap.get(r.enquiry_id);
    const resp = respMap.get(r.id);
    return {
      id: r.id,
      shopId: r.shop_id,
      shopName: shop?.name ?? "Shop",
      shopSlug: shop?.slug ?? "",
      enquiryId: r.enquiry_id,
      enquiryNo: enq?.enquiry_no ?? null,
      overallRating: r.overall_rating,
      communicationRating: r.communication_rating,
      availabilityRating: r.availability_rating,
      serviceRating: r.service_rating,
      enquiryHandlingRating: r.enquiry_handling_rating,
      title: r.title,
      reviewText: r.review_text,
      status: r.status,
      canEdit:
        (r.status === "PENDING_MODERATION" || r.status === "PUBLISHED") &&
        r.edit_count < CUSTOMER_MAX_EDITS,
      canRequestReconsideration: r.status === "REJECTED" || r.status === "HIDDEN",
      editCount: r.edit_count,
      verifiedInteraction: r.verified_interaction,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      shopResponse: resp ? { responseText: resp.response_text, updatedAt: resp.updated_at } : null,
    };
  });

  return assertNoReviewCommercialLeak(dtos);
}

export async function listShopReviewsForOwner(
  context: AuthenticatedContext,
  rawFilter: Record<string, unknown> = {},
  deps?: ReviewServiceDeps,
): Promise<ShopOwnerReviewsResultDto> {
  const scoped = assertShopPermission(context, "SHOP_REVIEW_VIEW");
  const filter = shopReviewFilterSchema.parse(rawFilter);
  const admin = getAdmin(deps);

  // Shop owners strictly inspect only PUBLISHED reviews for their own authorized shop
  const { data: rows, error } = await admin
    .from("shop_reviews")
    .select("*")
    .eq("shop_id", scoped.shopId)
    .eq("status", "PUBLISHED");

  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to load shop reviews.", 500);
  }

  const publishedRows = (rows ?? []).filter(
    (r) => r.shop_id === scoped.shopId && r.status === "PUBLISHED",
  );
  const summary = computePublicRatingSummary(publishedRows);

  const allReviewIds = publishedRows.map((r) => r.id);
  const [{ data: allResponses }, { data: openReports }] = await Promise.all([
    allReviewIds.length > 0
      ? admin.from("shop_review_responses").select("*").in("review_id", allReviewIds)
      : Promise.resolve({ data: [] as ShopReviewResponseRow[] }),
    admin.from("shop_review_reports").select("*").eq("shop_id", scoped.shopId).eq("status", "OPEN"),
  ]);

  const respByReviewId = new Map((allResponses ?? []).map((resp) => [resp.review_id, resp]));
  const respondedCount = respByReviewId.size;
  const responseRatePercent =
    publishedRows.length > 0 ? Math.round((respondedCount / publishedRows.length) * 100) : 0;

  let responseHourSum = 0;
  let responseHourCount = 0;
  for (const r of publishedRows) {
    const resp = respByReviewId.get(r.id);
    if (resp) {
      const diffHours = Math.max(
        0,
        (new Date(resp.created_at).getTime() - new Date(r.created_at).getTime()) / (1000 * 60 * 60),
      );
      responseHourSum += diffHours;
      responseHourCount += 1;
    }
  }

  const filtered = filter.rating
    ? publishedRows.filter((r) => r.overall_rating === filter.rating)
    : publishedRows;
  const sorted = sortReviewRows(filtered, filter.sort);

  const totalCount = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / filter.pageSize));
  const safePage = Math.min(filter.page, totalPages);
  const start = (safePage - 1) * filter.pageSize;
  const pageRows = sorted.slice(start, start + filter.pageSize);

  const customerIds = Array.from(new Set(pageRows.map((r) => r.customer_id)));
  const enquiryIds = Array.from(new Set(pageRows.map((r) => r.enquiry_id)));

  const [{ data: profiles }, { data: enquiries }] = await Promise.all([
    customerIds.length > 0
      ? admin.from("profiles").select("id, full_name").in("id", customerIds)
      : Promise.resolve({ data: [] as Array<{ id: string; full_name: string | null }> }),
    enquiryIds.length > 0
      ? admin.from("enquiries").select("id, enquiry_no").in("id", enquiryIds)
      : Promise.resolve({ data: [] as Array<{ id: string; enquiry_no: string }> }),
  ]);

  const nameMap = new Map((profiles ?? []).map((p) => [p.id, maskReviewerName(p.full_name)]));
  const enqMap = new Map((enquiries ?? []).map((e) => [e.id, e.enquiry_no]));
  const flaggedSet = new Set((openReports ?? []).map((rep) => rep.review_id));

  const reviews: ShopOwnerReviewItemDto[] = pageRows.map((r) => {
    const resp = respByReviewId.get(r.id);
    return {
      id: r.id,
      shopId: r.shop_id,
      reviewerDisplayName: nameMap.get(r.customer_id) ?? "Verified Customer",
      enquiryNo: enqMap.get(r.enquiry_id) ?? null,
      flaggedByShop: flaggedSet.has(r.id),
      overallRating: r.overall_rating,
      communicationRating: r.communication_rating,
      availabilityRating: r.availability_rating,
      serviceRating: r.service_rating,
      enquiryHandlingRating: r.enquiry_handling_rating,
      title: r.title,
      reviewText: r.review_text,
      verifiedInteraction: r.verified_interaction,
      isEdited: r.edit_count > 0,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      shopResponse: resp
        ? {
            id: resp.id,
            responseText: resp.response_text,
            createdAt: resp.created_at,
            updatedAt: resp.updated_at,
          }
        : null,
    };
  });

  return assertNoReviewCommercialLeak({
    summary,
    analytics: {
      responseRatePercent,
      averageResponseHours:
        responseHourCount > 0 ? roundOneDecimal(responseHourSum / responseHourCount) : null,
      respondedCount,
      pendingResponseCount: Math.max(0, publishedRows.length - respondedCount),
      openFlagsCount: (openReports ?? []).length,
    },
    reviews,
    pagination: {
      page: safePage,
      pageSize: filter.pageSize,
      totalCount,
      totalPages,
    },
  });
}

export async function upsertShopReviewResponse(
  context: AuthenticatedContext,
  reviewId: string,
  rawInput: unknown,
  deps?: ReviewServiceDeps,
): Promise<{
  id: string;
  reviewId: string;
  responseText: string;
  createdAt: string;
  updatedAt: string;
}> {
  const scoped = assertShopPermission(context, "SHOP_REVIEW_RESPOND");
  const safeReviewId = uuidSchema.parse(reviewId);
  const parsed = shopReviewResponseSchema.parse(rawInput);
  const cleanText = sanitizeAndGuardShopResponseText(parsed.responseText);
  const admin = getAdmin(deps);

  const { data: review, error } = await admin
    .from("shop_reviews")
    .select("*")
    .eq("id", safeReviewId)
    .maybeSingle();

  if (error || !review) {
    throw new AppError("NOT_FOUND", "Review not found.", 404);
  }
  if (review.shop_id !== scoped.shopId) {
    throw new AppError(
      "FORBIDDEN",
      "You cannot respond to reviews belonging to another shop.",
      403,
    );
  }
  if (review.status !== "PUBLISHED") {
    throw new AppError(
      "CONFLICT",
      "Shops can only post public responses to published reviews.",
      409,
    );
  }

  const [{ data: existingResp }, { data: shop }] = await Promise.all([
    admin.from("shop_review_responses").select("*").eq("review_id", safeReviewId).maybeSingle(),
    admin.from("shops").select("id, name, slug").eq("id", scoped.shopId).maybeSingle(),
  ]);

  let saved: ShopReviewResponseRow | null = null;
  if (existingResp) {
    const { data: updated, error: updErr } = await admin
      .from("shop_review_responses")
      .update({
        response_text: cleanText,
        responder_user_id: context.userId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingResp.id)
      .select("*")
      .single();
    if (updErr || !updated) {
      throw new AppError("INTERNAL_ERROR", "Unable to update shop response.", 500);
    }
    saved = updated;
  } else {
    const { data: inserted, error: insErr } = await admin
      .from("shop_review_responses")
      .insert({
        review_id: review.id,
        shop_id: scoped.shopId,
        responder_user_id: context.userId,
        response_text: cleanText,
      })
      .select("*")
      .single();
    if (insErr || !inserted) {
      throw new AppError("INTERNAL_ERROR", "Unable to save shop response.", 500);
    }
    saved = inserted;
  }

  await Promise.all([
    recordReviewAudit(admin, {
      actorUserId: context.userId,
      actorRole: context.role,
      action: existingResp ? "SHOP_REVIEW_RESPONSE_UPDATED" : "SHOP_REVIEW_RESPONDED",
      entityType: "shop_review_responses",
      entityId: saved.id,
      beforeState: existingResp ? { response_text: existingResp.response_text } : null,
      afterState: {
        response_text: saved.response_text,
        review_id: review.id,
        shop_id: scoped.shopId,
      },
    }),
    dispatchNotification(admin, {
      userId: review.customer_id,
      targetRole: "CUSTOMER",
      eventType: "SHOP_REVIEW_RESPONSE_POSTED",
      title: `${shop?.name ?? "The shop"} responded to your review`,
      body: `${shop?.name ?? "Your selected shop"} posted an official response to your review.`,
      entityType: "shop_reviews",
      entityId: review.id,
      dedupeKey: `review:response:${review.id}:${saved.updated_at}`,
      destinationUrl: shop?.slug ? `/shops/${shop.slug}#reviews` : "/my-enquiries",
    }),
  ]);

  invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.REVIEWS);
  return assertNoReviewCommercialLeak({
    id: saved.id,
    reviewId: saved.review_id,
    responseText: saved.response_text,
    createdAt: saved.created_at,
    updatedAt: saved.updated_at,
  });
}

export async function flagShopReview(
  context: AuthenticatedContext,
  reviewId: string,
  rawInput: unknown,
  deps?: ReviewServiceDeps,
): Promise<{ reportId: string; status: ReviewModerationStatus }> {
  const scoped = assertShopPermission(context, "SHOP_REVIEW_FLAG");
  const safeReviewId = uuidSchema.parse(reviewId);
  const input = flagReviewSchema.parse(rawInput);
  const admin = getAdmin(deps);

  const { data: review } = await admin
    .from("shop_reviews")
    .select("*")
    .eq("id", safeReviewId)
    .maybeSingle();

  if (!review) {
    throw new AppError("NOT_FOUND", "Review not found.", 404);
  }
  if (review.shop_id !== scoped.shopId) {
    throw new AppError("FORBIDDEN", "You can only report reviews on your own shop.", 403);
  }
  if (review.status !== "PUBLISHED") {
    throw new AppError("CONFLICT", "Only published reviews can be flagged by a shop.", 409);
  }

  const cleanDetails = sanitizeReviewText(input.details);
  const { data: report, error: repErr } = await admin
    .from("shop_review_reports")
    .insert({
      review_id: review.id,
      shop_id: scoped.shopId,
      reporter_user_id: context.userId,
      reporter_role: "SHOP_OWNER",
      reason_category: input.reasonCategory,
      details: cleanDetails,
      status: "OPEN",
    })
    .select("*")
    .single();

  if (repErr || !report) {
    throw new AppError("INTERNAL_ERROR", "Unable to record abuse report.", 500);
  }

  // Flagging routes to Super Admin review instead of allowing shops to self-delete negative feedback
  await admin.from("shop_reviews").update({ status: "FLAGGED" }).eq("id", review.id);

  await Promise.all([
    recordReviewAudit(admin, {
      actorUserId: context.userId,
      actorRole: context.role,
      action: "SHOP_REVIEW_FLAGGED",
      entityType: "shop_reviews",
      entityId: review.id,
      beforeState: { status: review.status },
      afterState: { status: "FLAGGED", report_id: report.id, category: input.reasonCategory },
    }),
    dispatchNotification(admin, {
      targetRole: "SUPER_ADMIN",
      eventType: "SHOP_REVIEW_FLAGGED",
      title: "Shop flagged a published review for moderation",
      body: `A shop flagged review (${input.reasonCategory}) for Super Admin verification.`,
      entityType: "shop_reviews",
      entityId: review.id,
      dedupeKey: `review:flag:${report.id}`,
      destinationUrl: "/admin/reviews",
    }),
  ]);

  invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.REVIEWS);
  invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.SHOPS);
  return {
    reportId: report.id,
    status: "FLAGGED",
  };
}

export async function listAdminReviewsForModeration(
  actor: AuthenticatedContext,
  rawFilter: Record<string, unknown> = {},
  deps?: ReviewServiceDeps,
): Promise<{
  reviews: AdminModerationReviewDto[];
  analytics: AdminReviewAnalyticsDto;
  pagination: { page: number; pageSize: number; totalCount: number; totalPages: number };
}> {
  assertRoleAccess(actor, ["SUPER_ADMIN"]);
  const filter = adminReviewFilterSchema.parse(rawFilter);
  const admin = getAdmin(deps);

  const [{ data: allReviews }, { data: allShops }, { data: allResponses }, { data: allReports }] =
    await Promise.all([
      admin.from("shop_reviews").select("*").order("created_at", { ascending: false }),
      admin.from("shops").select("id, name, slug"),
      admin.from("shop_review_responses").select("*"),
      admin.from("shop_review_reports").select("*").order("created_at", { ascending: false }),
    ]);

  const reviewsList = allReviews ?? [];
  const shopsList = allShops ?? [];
  const responsesList = allResponses ?? [];
  const reportsList = allReports ?? [];

  const analytics = computeAdminReviewAnalyticsFromData(
    reviewsList,
    shopsList,
    responsesList,
    reportsList,
  );

  const shopById = new Map(shopsList.map((s) => [s.id, s]));
  const respByReview = new Map(responsesList.map((resp) => [resp.review_id, resp]));
  const reportsByReview = new Map<string, ShopReviewReportRow[]>();
  for (const rep of reportsList) {
    const arr = reportsByReview.get(rep.review_id) ?? [];
    arr.push(rep);
    reportsByReview.set(rep.review_id, arr);
  }

  const qLower = filter.q?.trim().toLowerCase();
  const filtered = reviewsList.filter((r) => {
    if (filter.status !== "ALL" && r.status !== filter.status) return false;
    if (filter.shopId && r.shop_id !== filter.shopId) return false;
    if (qLower) {
      const shopName = shopById.get(r.shop_id)?.name ?? "";
      const hay = `${shopName} ${r.title ?? ""} ${r.review_text}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });

  const totalCount = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / filter.pageSize));
  const safePage = Math.min(filter.page, totalPages);
  const start = (safePage - 1) * filter.pageSize;
  const pageRows = filtered.slice(start, start + filter.pageSize);

  const customerIds = Array.from(new Set(pageRows.map((r) => r.customer_id)));
  const enquiryIds = Array.from(new Set(pageRows.map((r) => r.enquiry_id)));

  const [{ data: profiles }, { data: enquiries }] = await Promise.all([
    customerIds.length > 0
      ? admin.from("profiles").select("id, full_name").in("id", customerIds)
      : Promise.resolve({ data: [] as Array<{ id: string; full_name: string | null }> }),
    enquiryIds.length > 0
      ? admin.from("enquiries").select("id, enquiry_no").in("id", enquiryIds)
      : Promise.resolve({ data: [] as Array<{ id: string; enquiry_no: string }> }),
  ]);

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, maskReviewerName(p.full_name)]));
  const enqMap = new Map((enquiries ?? []).map((e) => [e.id, e.enquiry_no]));

  const items: AdminModerationReviewDto[] = pageRows.map((r) => {
    const shop = shopById.get(r.shop_id);
    const resp = respByReview.get(r.id);
    return {
      id: r.id,
      shopId: r.shop_id,
      shopName: shop?.name ?? "Unknown Shop",
      shopSlug: shop?.slug ?? "",
      customerId: r.customer_id,
      customerDisplayName: profileMap.get(r.customer_id) ?? "Verified Customer",
      enquiryId: r.enquiry_id,
      enquiryNo: enqMap.get(r.enquiry_id) ?? null,
      overallRating: r.overall_rating,
      communicationRating: r.communication_rating,
      availabilityRating: r.availability_rating,
      serviceRating: r.service_rating,
      enquiryHandlingRating: r.enquiry_handling_rating,
      title: r.title,
      reviewText: r.review_text,
      status: r.status,
      moderationReason: r.moderation_reason,
      moderatedAt: r.moderated_at,
      editCount: r.edit_count,
      verifiedInteraction: r.verified_interaction,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      shopResponse: resp ? { responseText: resp.response_text, updatedAt: resp.updated_at } : null,
      reports: (reportsByReview.get(r.id) ?? []).map((rep) => ({
        id: rep.id,
        reporterRole: rep.reporter_role,
        reasonCategory: rep.reason_category,
        details: rep.details,
        status: rep.status,
        createdAt: rep.created_at,
      })),
    };
  });

  return assertNoReviewCommercialLeak({
    reviews: items,
    analytics,
    pagination: {
      page: safePage,
      pageSize: filter.pageSize,
      totalCount,
      totalPages,
    },
  });
}

function computeAdminReviewAnalyticsFromData(
  reviewsList: ShopReviewRow[],
  shopsList: Array<{ id: string; name: string; slug: string }>,
  responsesList: ShopReviewResponseRow[],
  reportsList: ShopReviewReportRow[],
): AdminReviewAnalyticsDto {
  const counts = {
    totalReviews: reviewsList.length,
    publishedCount: 0,
    pendingCount: 0,
    flaggedCount: 0,
    rejectedCount: 0,
    hiddenCount: 0,
    openReportsCount: reportsList.filter((rep) => rep.status === "OPEN").length,
  };

  let pubSum = 0;
  const shopAgg = new Map<string, { sum: number; count: number }>();
  const customerWindowMap = new Map<string, number[]>();

  for (const r of reviewsList) {
    if (r.status === "PUBLISHED") {
      counts.publishedCount += 1;
      pubSum += r.overall_rating;
      const entry = shopAgg.get(r.shop_id) ?? { sum: 0, count: 0 };
      entry.sum += r.overall_rating;
      entry.count += 1;
      shopAgg.set(r.shop_id, entry);
    } else if (r.status === "PENDING_MODERATION") {
      counts.pendingCount += 1;
    } else if (r.status === "FLAGGED") {
      counts.flaggedCount += 1;
    } else if (r.status === "REJECTED") {
      counts.rejectedCount += 1;
    } else if (r.status === "HIDDEN") {
      counts.hiddenCount += 1;
    }

    const times = customerWindowMap.get(r.customer_id) ?? [];
    times.push(new Date(r.created_at).getTime());
    customerWindowMap.set(r.customer_id, times);
  }

  let suspiciousBurstCount = 0;
  for (const times of customerWindowMap.values()) {
    if (times.length < 3) continue;
    times.sort((a, b) => a - b);
    for (let i = 0; i <= times.length - 3; i += 1) {
      if (times[i + 2]! - times[i]! <= 10 * 60 * 1000) {
        suspiciousBurstCount += 1;
        break;
      }
    }
  }

  const respByReview = new Map(responsesList.map((resp) => [resp.review_id, resp]));
  let publishedResponded = 0;
  let respHourSum = 0;
  let respHourCount = 0;
  for (const r of reviewsList) {
    if (r.status !== "PUBLISHED") continue;
    const resp = respByReview.get(r.id);
    if (resp) {
      publishedResponded += 1;
      respHourSum += Math.max(
        0,
        (new Date(resp.created_at).getTime() - new Date(r.created_at).getTime()) / (1000 * 60 * 60),
      );
      respHourCount += 1;
    }
  }

  const shopById = new Map(shopsList.map((s) => [s.id, s]));
  const rankedShops = Array.from(shopAgg.entries()).map(([shopId, agg]) => {
    const shop = shopById.get(shopId);
    return {
      shopId,
      shopName: shop?.name ?? "Shop",
      shopSlug: shop?.slug ?? "",
      averageRating: roundOneDecimal(agg.sum / agg.count),
      reviewCount: agg.count,
    };
  });

  const topShops = [...rankedShops]
    .sort((a, b) => b.averageRating - a.averageRating || b.reviewCount - a.reviewCount)
    .slice(0, 5);

  const lowRatedAlerts = rankedShops
    .filter((s) => s.averageRating < 3.0)
    .sort((a, b) => a.averageRating - b.averageRating)
    .slice(0, 5);

  return {
    counts,
    averagePublishedRating:
      counts.publishedCount > 0 ? roundOneDecimal(pubSum / counts.publishedCount) : null,
    shopResponseRatePercent:
      counts.publishedCount > 0
        ? Math.round((publishedResponded / counts.publishedCount) * 100)
        : 0,
    averageResponseHours: respHourCount > 0 ? roundOneDecimal(respHourSum / respHourCount) : null,
    suspiciousBurstCount,
    topShops,
    lowRatedAlerts,
  };
}

export async function moderateReviewAsAdmin(
  actor: AuthenticatedContext,
  reviewId: string,
  rawInput: unknown,
  deps?: ReviewServiceDeps,
): Promise<{
  id: string;
  status: ReviewModerationStatus;
  moderatedAt: string;
}> {
  assertRoleAccess(actor, ["SUPER_ADMIN"]);
  const safeId = uuidSchema.parse(reviewId);
  const input = adminModerateReviewSchema.parse(rawInput);
  const admin = getAdmin(deps);

  const { data: review, error } = await admin
    .from("shop_reviews")
    .select("*")
    .eq("id", safeId)
    .maybeSingle();

  if (error || !review) {
    throw new AppError("NOT_FOUND", "Review not found.", 404);
  }

  const nextStatus: ReviewModerationStatus =
    input.action === "PUBLISH" || input.action === "RESTORE"
      ? "PUBLISHED"
      : input.action === "REJECT"
        ? "REJECTED"
        : "HIDDEN";

  const nowIso = new Date().toISOString();
  const cleanReason = input.reason ? sanitizeReviewText(input.reason) : null;

  const { data: updated, error: updErr } = await admin
    .from("shop_reviews")
    .update({
      status: nextStatus,
      moderation_reason: cleanReason,
      moderated_by: actor.userId,
      moderated_at: nowIso,
    })
    .eq("id", safeId)
    .select("*")
    .single();

  if (updErr || !updated) {
    throw new AppError("INTERNAL_ERROR", "Unable to moderate review.", 500);
  }

  // Mark open abuse/reconsideration reports on this review as reviewed
  await admin
    .from("shop_review_reports")
    .update({
      status: nextStatus === "PUBLISHED" ? "DISMISSED" : "REVIEWED",
      resolved_by: actor.userId,
      resolved_at: nowIso,
    })
    .eq("review_id", safeId)
    .eq("status", "OPEN");

  const { data: shop } = await admin
    .from("shops")
    .select("id, name, slug, owner_user_id")
    .eq("id", review.shop_id)
    .maybeSingle();

  await recordReviewAudit(admin, {
    actorUserId: actor.userId,
    actorRole: "SUPER_ADMIN",
    action: "REVIEW_MODERATED",
    entityType: "shop_reviews",
    entityId: safeId,
    beforeState: { status: review.status, moderation_reason: review.moderation_reason },
    afterState: {
      action: input.action,
      status: nextStatus,
      moderation_reason: cleanReason,
    },
  });

  // Never leak private internal moderation notes inside customer-facing notifications
  const customerTitle =
    nextStatus === "PUBLISHED"
      ? `Your review for ${shop?.name ?? "the shop"} is now published`
      : nextStatus === "REJECTED"
        ? `Update on your review for ${shop?.name ?? "the shop"}`
        : `Visibility update for your review on ${shop?.name ?? "the shop"}`;

  const customerBody =
    nextStatus === "PUBLISHED"
      ? `Your verified review for ${shop?.name ?? "your selected shop"} is live on their public profile.`
      : "Your review did not meet public review guidelines and was not published. You may submit a reconsideration request from your enquiry history.";

  await dispatchNotification(admin, {
    userId: review.customer_id,
    targetRole: "CUSTOMER",
    eventType: `REVIEW_${nextStatus}`,
    title: customerTitle,
    body: customerBody,
    entityType: "shop_reviews",
    entityId: safeId,
    dedupeKey: `review:mod:${safeId}:${nextStatus}:${nowIso}`,
    destinationUrl:
      nextStatus === "PUBLISHED" && shop?.slug
        ? `/shops/${shop.slug}#reviews`
        : `/my-enquiries/${review.enquiry_id}`,
  });

  if (nextStatus === "PUBLISHED" && shop?.owner_user_id) {
    await dispatchNotification(admin, {
      userId: shop.owner_user_id,
      targetRole: "SHOP_OWNER",
      eventType: "SHOP_REVIEW_PUBLISHED",
      title: "New verified customer review published",
      body: `A ${review.overall_rating}-star customer review was published on ${shop.name}.`,
      entityType: "shop_reviews",
      entityId: safeId,
      dedupeKey: `review:shop_published:${safeId}:${nowIso}`,
      destinationUrl: "/shop/reviews",
    });
  }

  invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.REVIEWS);
  invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.SHOPS);
  return {
    id: updated.id,
    status: updated.status,
    moderatedAt: nowIso,
  };
}
