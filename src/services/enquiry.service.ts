import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { assertRoleAccess } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { isSupabaseConfigured } from "@/lib/env";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type {
  BuildCustomerRequirements,
  PreparedEnquirySnapshot,
} from "@/lib/validation/build-summary";
import { assertNoCommercialFields } from "@/lib/validation/catalogue";
import { uuidSchema } from "@/lib/validation/common";
import {
  ENQUIRY_REFERENCE_REGEX,
  computeEnquiryBuildHash,
  customerEnquiryFilterSchema,
  generateEnquiryReferenceCode,
  type CreateEnquiryRequestInput,
  type CustomerEnquiryFilterInput,
} from "@/lib/validation/enquiry";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import { getFinalBuildSummary } from "@/services/build-summary.service";
import { dispatchNotification } from "@/services/notification.service";
import type {
  CompatibilityStatus,
  Database,
  EnquiryActivityRow,
  EnquiryItemRow,
  EnquiryRow,
  EnquiryStatus,
  EnquiryStatusHistoryRow,
} from "@/types/database.types";

/**
 * Shop-private operational activity types that must never leak to customer-facing timelines.
 */
export const CUSTOMER_HIDDEN_ACTIVITY_TYPES = new Set<string>([
  "SHOP_NOTE_ADDED",
  "SHOP_NOTE_EDITED",
  "SHOP_NOTE_DELETED",
  "SHOP_FOLLOW_UP_UPDATED",
  "SHOP_FOLLOW_UP_CREATED",
  "SHOP_FOLLOW_UP_COMPLETED",
  "SHOP_FOLLOW_UP_RESCHEDULED",
  "SHOP_FOLLOW_UP_CANCELLED",
  "SHOP_AVAILABILITY_REVALIDATED",
  "SHOP_COMMUNICATION_LOGGED",
]);

export interface EnquiryServiceDeps {
  supabase?: SupabaseClient<Database> | null;
  adminClient?: SupabaseClient<Database> | null;
}

export interface CustomerEnquiryListItemDto {
  id: string;
  enquiryNo: string;
  buildId: string | null;
  buildName: string;
  status: EnquiryStatus;
  compatibilityStatus: CompatibilityStatus;
  estimatedLoadWatts: number;
  recommendedPsuWatts: number;
  shop: {
    id: string;
    slug: string;
    name: string;
    city: string;
    state: string;
  };
  itemCount: number;
  latestVisibleActivity: {
    activityType: string;
    description: string;
    createdAt: string;
  } | null;
  submittedAt: string;
  createdAt: string;
  updatedAt: string;
  whatsappUrlGeneratedAt: string | null;
  whatsappOpenedAt: string | null;
  whatsappOpenCount: number;
  customerConfirmedSentAt: string | null;
}

export interface CustomerEnquiryQueryResultDto {
  items: CustomerEnquiryListItemDto[];
  shops: Array<{ id: string; name: string; city: string; state: string }>;
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
}

export interface CustomerEnquiryDetailDto extends CustomerEnquiryListItemDto {
  buildHash: string;
  customerContactSnapshot: EnquiryRow["customer_contact_snapshot"];
  customerRequirements: BuildCustomerRequirements;
  configurationSnapshot: PreparedEnquirySnapshot;
  shopPublicDetails: {
    id: string;
    slug: string;
    name: string;
    city: string;
    state: string;
    addressLine1: string;
    pincode: string;
    contactPhone: string;
    whatsappEnabled: boolean;
  };
  items: Array<{
    id: string;
    categoryId: string | null;
    categorySlug: string;
    categoryName: string;
    componentId: string | null;
    skuCode: string;
    brand: string;
    modelName: string;
    quantity: number;
    availabilityAtSubmit: string;
    specsSnapshot: Record<string, unknown>;
    primaryImageUrl: string | null;
  }>;
  statusHistory: Array<{
    id: string;
    fromStatus: EnquiryStatus | null;
    toStatus: EnquiryStatus;
    changeReason: string | null;
    createdAt: string;
  }>;
  activities: Array<{
    id: string;
    activityType: string;
    description: string;
    metadata: Record<string, unknown>;
    createdAt: string;
  }>;
  whatsappNotice: string;
}

export interface CreateEnquiryResult {
  enquiry: CustomerEnquiryDetailDto;
  idempotentReplay: boolean;
}

async function resolveDb(deps?: EnquiryServiceDeps): Promise<SupabaseClient<Database>> {
  const client = deps?.supabase ?? (await getSupabaseServerClient());
  if (!client) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Supabase environment variables must be configured to manage enquiries.",
      503,
    );
  }
  return client;
}

export async function createCustomerEnquiry(
  context: AuthenticatedContext,
  input: CreateEnquiryRequestInput,
  deps?: EnquiryServiceDeps,
): Promise<CreateEnquiryResult> {
  assertRoleAccess(context, ["CUSTOMER"]);
  assertNoCommercialFields(input);

  if (!deps?.supabase && !isSupabaseConfigured()) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Submitting enquiries requires configured Supabase credentials.",
      503,
    );
  }

  const supabase = await resolveDb(deps);

  // 1. Validate active customer profile in DB
  const { data: profileRow } = await supabase
    .from("profiles")
    .select("id, role, account_status")
    .eq("id", context.userId)
    .maybeSingle();

  if (!profileRow || profileRow.role !== "CUSTOMER" || profileRow.account_status !== "ACTIVE") {
    throw new AppError(
      "FORBIDDEN",
      "An active customer profile is required before submitting build enquiries.",
      403,
    );
  }

  // 2. Check idempotency key early to make double-clicks and network retries 100% safe
  const { data: existingEnquiry } = await supabase
    .from("enquiries")
    .select("id")
    .eq("customer_id", context.userId)
    .eq("idempotency_key", input.idempotencyKey)
    .is("deleted_at", null)
    .maybeSingle();

  if (existingEnquiry) {
    const detail = await getCustomerEnquiryDetail(context, existingEnquiry.id, { supabase });
    return assertCustomerPricePrivacy({
      enquiry: detail,
      idempotentReplay: true,
    });
  }

  // 3. Load final build summary & verify ownership + version
  let summary = await getFinalBuildSummary(context, input.buildId, { supabase });

  if (
    input.expectedVersion !== undefined &&
    input.expectedVersion !== null &&
    summary.build.version !== input.expectedVersion
  ) {
    throw new AppError(
      "CONFLICT",
      "Your build configuration changed in another session. Review the updated summary before submitting.",
      409,
    );
  }

  // 4. Preserve newly supplied requirements onto pc_builds even if validation blocks submission
  if (input.requirements) {
    const mergedReqs: BuildCustomerRequirements = {
      ...summary.requirements,
      ...input.requirements,
    };
    assertNoCommercialFields(mergedReqs);
    await supabase
      .from("pc_builds")
      .update({ customer_requirements: mergedReqs })
      .eq("id", input.buildId)
      .eq("customer_id", context.userId)
      .is("deleted_at", null);

    summary = await getFinalBuildSummary(context, input.buildId, { supabase });
  }

  // 5. Enforce full 14-point validation before enquiry persistence
  if (!summary.validation.canPrepareSnapshot || !summary.shopReview.shop) {
    throw new AppError(
      "VALIDATION_ERROR",
      summary.validation.blockingErrors[0]?.message ??
        "Resolve all blocking validation issues before submitting this enquiry.",
      400,
      {
        blockingErrors: summary.validation.blockingErrors,
        readinessStatus: summary.validation.readinessStatus,
      },
    );
  }

  if (summary.validation.requiresManualReviewAcknowledgement && !input.acknowledgeManualReview) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Please acknowledge the manual compatibility review items before submitting this enquiry.",
      400,
      { manualReviewItems: summary.validation.manualReviewItems },
    );
  }

  const submittedAt = new Date().toISOString();
  const flatItems = summary.categoryGroups.flatMap((group) =>
    group.items.map((item) => ({
      categoryId: item.categoryId,
      categorySlug: item.categorySlug,
      categoryName: item.categoryName,
      componentId: item.componentId,
      skuCode: item.skuCode,
      brand: item.brand,
      modelName: item.modelName,
      quantity: item.quantity,
      availabilityAtPreparation: item.availabilityStatus,
      specs: item.specs,
      primaryImageUrl: item.primaryImageUrl,
    })),
  );

  const buildHash = computeEnquiryBuildHash({
    shopId: summary.shopReview.shop.id,
    buildId: summary.build.id,
    items: flatItems.map((i) => ({
      componentId: i.componentId,
      skuCode: i.skuCode,
      quantity: i.quantity,
    })),
  });

  const customerContactSnapshot: EnquiryRow["customer_contact_snapshot"] = {
    fullName: summary.effectiveContact.fullName,
    phone: summary.effectiveContact.phone,
    email: summary.effectiveContact.email,
    city: summary.effectiveContact.city,
    pincode: summary.effectiveContact.pincode,
  };

  const configSnapshot: PreparedEnquirySnapshot = {
    snapshotVersion: "22.1.0",
    preparedAt: submittedAt,
    buildId: summary.build.id,
    buildVersion: summary.build.version,
    customerId: context.userId,
    buildName: summary.build.name,
    purpose: summary.build.purpose,
    shop: {
      id: summary.shopReview.shop.id,
      slug: summary.shopReview.shop.slug,
      name: summary.shopReview.shop.name,
      city: summary.shopReview.shop.city,
      state: summary.shopReview.shop.state,
      addressLine1: summary.shopReview.shop.addressLine1,
      contactPhone: summary.shopReview.shop.contactPhone,
      whatsappNumber: summary.shopReview.shop.whatsappNumber,
    },
    customerContact: customerContactSnapshot,
    items: flatItems,
    compatibility: {
      overallOutcome: summary.evaluation.overallOutcome,
      engineVersion: summary.evaluation.engineVersion,
      findingsCount: summary.evaluation.findings.length,
      needsReviewCount: summary.evaluation.needsReviewFindings.length,
      incompatibleCount: summary.evaluation.incompatibleFindings.length,
      missingSpecGaps: summary.evaluation.missingSpecGaps,
    },
    psuRecommendation: {
      estimatedSystemLoadWatts: summary.evaluation.psuReport.estimatedSystemLoadWatts,
      recommendedPsuWatts: summary.evaluation.psuReport.recommendedPsuWatts,
      psuStatus: summary.evaluation.psuReport.psuStatus,
    },
    requirements: summary.requirements,
    readinessStatus: summary.validation.readinessStatus,
  };

  assertNoCommercialFields(configSnapshot);
  assertNoCommercialFields(customerContactSnapshot);

  const itemsPayload = flatItems.map((i) => ({
    category_id: i.categoryId,
    category_slug: i.categorySlug,
    category_name: i.categoryName,
    component_id: i.componentId,
    sku_code: i.skuCode,
    brand: i.brand,
    model_name: i.modelName,
    quantity: i.quantity,
    availability_at_submit: i.availabilityAtPreparation,
    specs_snapshot: i.specs,
    primary_image_url: i.primaryImageUrl,
  }));

  let createdEnquiryId: string | null = null;
  let idempotentReplay = false;
  const canUseRpc = typeof (supabase as { rpc?: unknown }).rpc === "function";

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidateRef = generateEnquiryReferenceCode();

    if (canUseRpc) {
      const rpcRes = await supabase.rpc("create_enquiry_atomic", {
        p_customer_id: context.userId,
        p_shop_id: summary.shopReview.shop.id,
        p_build_id: summary.build.id,
        p_enquiry_no: candidateRef,
        p_idempotency_key: input.idempotencyKey,
        p_build_name: summary.build.name,
        p_build_hash: buildHash,
        p_customer_contact_snapshot: customerContactSnapshot,
        p_customer_requirements: summary.requirements as Record<string, unknown>,
        p_configuration_snapshot: configSnapshot as unknown as Record<string, unknown>,
        p_compatibility_status: summary.evaluation.dbStatus,
        p_estimated_load_watts: summary.evaluation.estimatedLoadWatts,
        p_recommended_psu_watts: summary.evaluation.recommendedPsuWatts,
        p_items: itemsPayload,
      });

      if (!rpcRes.error && Array.isArray(rpcRes.data) && rpcRes.data[0]) {
        createdEnquiryId = rpcRes.data[0].enquiry_id;
        idempotentReplay = Boolean(rpcRes.data[0].idempotent_replay);
        break;
      }

      const msg = rpcRes.error?.message ?? "";
      const code = (rpcRes.error as { code?: string } | null)?.code;
      if (code === "23505" && input.idempotencyKey) {
        const { data: winner } = await supabase
          .from("enquiries")
          .select("id")
          .eq("customer_id", context.userId)
          .eq("idempotency_key", input.idempotencyKey)
          .is("deleted_at", null)
          .maybeSingle();
        if (winner?.id) {
          createdEnquiryId = winner.id;
          idempotentReplay = true;
          break;
        }
      }
      if ((code === "23505" || msg.includes("enquiry_no")) && attempt < 4) {
        continue;
      }
      throw new AppError("INTERNAL_ERROR", msg || "Unable to create enquiry atomically.", 500);
    } else {
      // Deterministic transactional mock fallback
      const { data: collision } = await supabase
        .from("enquiries")
        .select("id")
        .eq("enquiry_no", candidateRef)
        .maybeSingle();
      if (collision) continue;

      const { data: insertedEnq, error: insertErr } = await supabase
        .from("enquiries")
        .insert({
          enquiry_no: candidateRef,
          idempotency_key: input.idempotencyKey,
          customer_id: context.userId,
          shop_id: summary.shopReview.shop.id,
          build_id: summary.build.id,
          build_name: summary.build.name,
          build_hash: buildHash,
          status: "NEW",
          customer_contact_snapshot: customerContactSnapshot,
          customer_requirements: summary.requirements,
          configuration_snapshot: configSnapshot,
          compatibility_status: summary.evaluation.dbStatus,
          estimated_load_watts: summary.evaluation.estimatedLoadWatts,
          recommended_psu_watts: summary.evaluation.recommendedPsuWatts,
          submitted_at: submittedAt,
          whatsapp_url_generated_at: null,
          whatsapp_opened_at: null,
          whatsapp_open_count: 0,
        })
        .select("id")
        .single();

      if (insertErr || !insertedEnq) {
        const insertCode = (insertErr as { code?: string } | null)?.code;
        if (insertCode === "23505" && input.idempotencyKey) {
          const { data: winner } = await supabase
            .from("enquiries")
            .select("id")
            .eq("customer_id", context.userId)
            .eq("idempotency_key", input.idempotencyKey)
            .is("deleted_at", null)
            .maybeSingle();
          if (winner?.id) {
            createdEnquiryId = winner.id;
            idempotentReplay = true;
            break;
          }
        }
        throw new AppError("INTERNAL_ERROR", "Unable to store submitted enquiry.", 500);
      }

      createdEnquiryId = insertedEnq.id;

      await Promise.all([
        itemsPayload.length > 0
          ? supabase
              .from("enquiry_items")
              .insert(itemsPayload.map((item) => ({ ...item, enquiry_id: insertedEnq.id })))
          : Promise.resolve(),
        supabase.from("enquiry_status_history").insert({
          enquiry_id: insertedEnq.id,
          from_status: null,
          to_status: "NEW",
          changed_by_user_id: context.userId,
          change_reason: "Customer submitted validated PC build enquiry.",
        }),
        supabase.from("enquiry_activities").insert({
          enquiry_id: insertedEnq.id,
          activity_type: "ENQUIRY_CREATED",
          actor_user_id: context.userId,
          actor_role: "CUSTOMER",
          description: "Enquiry created with validated configuration snapshot.",
          metadata: {
            enquiryNo: candidateRef,
            buildId: summary.build.id,
            shopId: summary.shopReview.shop.id,
          },
        }),
        supabase
          .from("pc_builds")
          .update({ build_status: "SUBMITTED" })
          .eq("id", summary.build.id)
          .eq("customer_id", context.userId),
      ]);

      try {
        await supabase.from("audit_logs").insert({
          actor_user_id: context.userId,
          actor_role: "CUSTOMER",
          action: "ENQUIRY_CREATED",
          entity_type: "enquiries",
          entity_id: insertedEnq.id,
          after_state: {
            enquiryNo: candidateRef,
            shopId: summary.shopReview.shop.id,
            buildId: summary.build.id,
            status: "NEW",
          },
        });
      } catch {
        // Optional in lightweight test doubles
      }
      break;
    }
  }

  if (!createdEnquiryId) {
    throw new AppError(
      "INTERNAL_ERROR",
      "Unable to allocate unique enquiry reference after retries.",
      500,
    );
  }

  const detail = await getCustomerEnquiryDetail(context, createdEnquiryId, { supabase });

  // Non-blocking in-app notifications for both Shop Owner and Customer (idempotent via dedupeKey)
  if (!idempotentReplay) {
    try {
      const adminClient = deps?.adminClient ?? getSupabaseAdminClient();
      const targetClient = adminClient ?? supabase;

      if (adminClient) {
        const { data: shopOwner } = await adminClient
          .from("shops")
          .select("owner_user_id")
          .eq("id", summary.shopReview.shop.id)
          .maybeSingle();

        if (shopOwner?.owner_user_id) {
          await dispatchNotification(adminClient, {
            userId: shopOwner.owner_user_id,
            targetRole: "SHOP_OWNER",
            eventType: "NEW_CUSTOMER_ENQUIRY",
            title: `New PC Build Enquiry for ${summary.build.name}`,
            body: `${customerContactSnapshot.fullName} submitted a verified custom build configuration.`,
            entityType: "enquiries",
            entityId: createdEnquiryId,
            dedupeKey: `shop-enquiry:${createdEnquiryId}:created`,
            destinationUrl: `/shop/enquiries/${createdEnquiryId}`,
          });
        }
      }

      if (targetClient) {
        await dispatchNotification(targetClient, {
          userId: context.userId,
          targetRole: "CUSTOMER",
          eventType: "ENQUIRY_CREATED",
          title: `Enquiry ${detail.enquiryNo} Created`,
          body: `Your custom PC enquiry for "${detail.buildName}" was submitted to ${detail.shop.name}.`,
          entityType: "enquiries",
          entityId: createdEnquiryId,
          dedupeKey: `enquiry:${createdEnquiryId}:created`,
          destinationUrl: `/my-enquiries/${createdEnquiryId}`,
        });
      }
    } catch {
      // Never abort enquiry creation over notification side effects
    }
  }

  return assertCustomerPricePrivacy({
    enquiry: detail,
    idempotentReplay,
  });
}

export async function listCustomerEnquiries(
  context: AuthenticatedContext,
  deps?: EnquiryServiceDeps,
): Promise<CustomerEnquiryListItemDto[]> {
  assertRoleAccess(context, ["CUSTOMER"]);
  if (!deps?.supabase && !isSupabaseConfigured()) {
    return [];
  }

  const supabase = await resolveDb(deps);
  const { data: rows } = await supabase
    .from("enquiries")
    .select(
      "id, enquiry_no, build_id, shop_id, build_name, status, compatibility_status, estimated_load_watts, recommended_psu_watts, configuration_snapshot, submitted_at, created_at, updated_at, whatsapp_url_generated_at, whatsapp_opened_at, whatsapp_open_count, customer_confirmed_sent_at",
    )
    .eq("customer_id", context.userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  const enquiryRows = (rows ?? []) as EnquiryRow[];
  if (enquiryRows.length === 0) return [];

  const shopIds = Array.from(new Set(enquiryRows.map((e) => e.shop_id)));
  const enquiryIds = enquiryRows.map((e) => e.id);

  const [{ data: shopRows }, { data: itemRows }, { data: activityRows }] = await Promise.all([
    supabase.from("shops").select("id, slug, name, city, state").in("id", shopIds),
    supabase.from("enquiry_items").select("enquiry_id, quantity").in("enquiry_id", enquiryIds),
    supabase
      .from("enquiry_activities")
      .select("enquiry_id, activity_type, description, created_at")
      .in("enquiry_id", enquiryIds)
      .order("created_at", { ascending: false }),
  ]);

  const shopMap = new Map((shopRows ?? []).map((s) => [s.id, s]));
  const itemCounts = new Map<string, number>();
  for (const row of itemRows ?? []) {
    itemCounts.set(row.enquiry_id, (itemCounts.get(row.enquiry_id) ?? 0) + 1);
  }

  const latestVisibleMap = new Map<
    string,
    { activityType: string; description: string; createdAt: string }
  >();
  for (const act of (activityRows ?? []) as Array<{
    enquiry_id: string;
    activity_type: string;
    description: string;
    visibility_level?: string | null;
    created_at: string;
  }>) {
    if (
      CUSTOMER_HIDDEN_ACTIVITY_TYPES.has(act.activity_type) ||
      act.visibility_level === "INTERNAL"
    ) {
      continue;
    }
    if (!latestVisibleMap.has(act.enquiry_id)) {
      latestVisibleMap.set(act.enquiry_id, {
        activityType: act.activity_type,
        description: act.description,
        createdAt: act.created_at,
      });
    }
  }

  const mapped: CustomerEnquiryListItemDto[] = enquiryRows.map((e) => {
    const shop = shopMap.get(e.shop_id);
    const snapShop = e.configuration_snapshot?.shop;
    return {
      id: e.id,
      enquiryNo: e.enquiry_no,
      buildId: e.build_id,
      buildName: e.build_name,
      status: e.status,
      compatibilityStatus: e.compatibility_status,
      estimatedLoadWatts: e.estimated_load_watts,
      recommendedPsuWatts: e.recommended_psu_watts,
      shop: {
        id: e.shop_id,
        slug: shop?.slug ?? snapShop?.slug ?? "",
        name: shop?.name ?? snapShop?.name ?? "Shop",
        city: shop?.city ?? snapShop?.city ?? "",
        state: shop?.state ?? snapShop?.state ?? "",
      },
      itemCount: itemCounts.get(e.id) ?? e.configuration_snapshot?.items?.length ?? 0,
      latestVisibleActivity: latestVisibleMap.get(e.id) ?? null,
      submittedAt: e.submitted_at,
      createdAt: e.created_at,
      updatedAt: e.updated_at,
      whatsappUrlGeneratedAt: e.whatsapp_url_generated_at,
      whatsappOpenedAt: e.whatsapp_opened_at,
      whatsappOpenCount: e.whatsapp_open_count ?? 0,
      customerConfirmedSentAt: e.customer_confirmed_sent_at ?? null,
    };
  });

  return assertCustomerPricePrivacy(mapped);
}

export async function queryCustomerEnquiries(
  context: AuthenticatedContext,
  rawFilter?: Partial<CustomerEnquiryFilterInput>,
  deps?: EnquiryServiceDeps,
): Promise<CustomerEnquiryQueryResultDto> {
  const filter = customerEnquiryFilterSchema.parse(rawFilter ?? {});
  const allItems = await listCustomerEnquiries(context, deps);

  const shopsMap = new Map<string, { id: string; name: string; city: string; state: string }>();
  for (const item of allItems) {
    if (!shopsMap.has(item.shop.id)) {
      shopsMap.set(item.shop.id, {
        id: item.shop.id,
        name: item.shop.name,
        city: item.shop.city,
        state: item.shop.state,
      });
    }
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const qLower = filter.q?.trim().toLowerCase() ?? "";

  let filtered = allItems.filter((item) => {
    if (filter.status !== "ALL" && item.status !== filter.status) {
      return false;
    }
    if (filter.shopId !== "ALL" && item.shop.id !== filter.shopId) {
      return false;
    }
    if (filter.dateFilter !== "ALL") {
      const createdMs = new Date(item.createdAt).getTime();
      if (filter.dateFilter === "TODAY" && createdMs < startOfToday) return false;
      if (
        filter.dateFilter === "LAST_7_DAYS" &&
        createdMs < now.getTime() - 7 * 24 * 60 * 60 * 1000
      ) {
        return false;
      }
      if (
        filter.dateFilter === "LAST_30_DAYS" &&
        createdMs < now.getTime() - 30 * 24 * 60 * 60 * 1000
      ) {
        return false;
      }
    }
    if (qLower) {
      const haystack = `${item.enquiryNo} ${item.buildName} ${item.shop.name}`.toLowerCase();
      if (!haystack.includes(qLower)) return false;
    }
    return true;
  });

  if (filter.sort === "oldest") {
    filtered = [...filtered].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
  } else if (filter.sort === "recently_updated") {
    filtered = [...filtered].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }

  const totalCount = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / filter.pageSize));
  const safePage = Math.min(filter.page, totalPages);
  const start = (safePage - 1) * filter.pageSize;
  const items = filtered.slice(start, start + filter.pageSize);

  return assertCustomerPricePrivacy({
    items,
    shops: Array.from(shopsMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
    pagination: {
      page: safePage,
      pageSize: filter.pageSize,
      totalCount,
      totalPages,
    },
  });
}

export async function getCustomerEnquiryDetail(
  context: AuthenticatedContext,
  enquiryIdOrNo: string,
  deps?: EnquiryServiceDeps,
): Promise<CustomerEnquiryDetailDto> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const supabase = await resolveDb(deps);

  const isUuid = uuidSchema.safeParse(enquiryIdOrNo).success;
  const isRef = ENQUIRY_REFERENCE_REGEX.test(enquiryIdOrNo.trim().toUpperCase());
  if (!isUuid && !isRef) {
    throw new AppError("VALIDATION_ERROR", "Invalid enquiry identifier format.", 400);
  }

  let query = supabase
    .from("enquiries")
    .select("*")
    .eq("customer_id", context.userId)
    .is("deleted_at", null);

  if (isUuid) {
    query = query.eq("id", enquiryIdOrNo);
  } else {
    query = query.eq("enquiry_no", enquiryIdOrNo.trim().toUpperCase());
  }

  const { data: enquiry } = await query.maybeSingle();
  if (!enquiry) {
    throw new AppError("NOT_FOUND", "Enquiry not found in your customer account.", 404);
  }

  const enq = enquiry as EnquiryRow;
  const [{ data: items }, { data: history }, { data: activities }, { data: shopRow }] =
    await Promise.all([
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
        .from("shops")
        .select(
          "id, slug, name, city, state, address_line1, pincode, contact_phone, whatsapp_number",
        )
        .eq("id", enq.shop_id)
        .maybeSingle(),
    ]);

  const snapShop = enq.configuration_snapshot?.shop;

  return assertCustomerPricePrivacy<CustomerEnquiryDetailDto>({
    id: enq.id,
    enquiryNo: enq.enquiry_no,
    buildId: enq.build_id,
    buildName: enq.build_name,
    buildHash: enq.build_hash,
    status: enq.status,
    compatibilityStatus: enq.compatibility_status,
    estimatedLoadWatts: enq.estimated_load_watts,
    recommendedPsuWatts: enq.recommended_psu_watts,
    shop: {
      id: enq.shop_id,
      slug: shopRow?.slug ?? snapShop?.slug ?? "",
      name: shopRow?.name ?? snapShop?.name ?? "Selected Shop",
      city: shopRow?.city ?? snapShop?.city ?? "",
      state: shopRow?.state ?? snapShop?.state ?? "",
    },
    shopPublicDetails: {
      id: enq.shop_id,
      slug: shopRow?.slug ?? snapShop?.slug ?? "",
      name: shopRow?.name ?? snapShop?.name ?? "Selected Shop",
      city: shopRow?.city ?? snapShop?.city ?? "",
      state: shopRow?.state ?? snapShop?.state ?? "",
      addressLine1: shopRow?.address_line1 ?? snapShop?.addressLine1 ?? "",
      pincode: shopRow?.pincode ?? "",
      contactPhone: shopRow?.contact_phone ?? snapShop?.contactPhone ?? "",
      whatsappEnabled: Boolean(shopRow?.whatsapp_number ?? snapShop?.whatsappNumber),
    },
    itemCount: (items ?? []).length,
    latestVisibleActivity: (() => {
      const visible = ((activities ?? []) as EnquiryActivityRow[]).filter(
        (a) =>
          !CUSTOMER_HIDDEN_ACTIVITY_TYPES.has(a.activity_type) && a.visibility_level !== "INTERNAL",
      );
      const last = visible[visible.length - 1];
      return last
        ? {
            activityType: last.activity_type,
            description: last.description,
            createdAt: last.created_at,
          }
        : null;
    })(),
    submittedAt: enq.submitted_at,
    createdAt: enq.created_at,
    updatedAt: enq.updated_at,
    whatsappUrlGeneratedAt: enq.whatsapp_url_generated_at,
    whatsappOpenedAt: enq.whatsapp_opened_at,
    whatsappOpenCount: enq.whatsapp_open_count ?? 0,
    customerConfirmedSentAt: enq.customer_confirmed_sent_at ?? null,
    customerContactSnapshot: enq.customer_contact_snapshot,
    customerRequirements: enq.customer_requirements,
    configurationSnapshot: enq.configuration_snapshot,
    items: ((items ?? []) as EnquiryItemRow[]).map((i) => ({
      id: i.id,
      categoryId: i.category_id,
      categorySlug: i.category_slug,
      categoryName: i.category_name,
      componentId: i.component_id,
      skuCode: i.sku_code,
      brand: i.brand,
      modelName: i.model_name,
      quantity: i.quantity,
      availabilityAtSubmit: i.availability_at_submit,
      specsSnapshot: i.specs_snapshot,
      primaryImageUrl: i.primary_image_url,
    })),
    statusHistory: ((history ?? []) as EnquiryStatusHistoryRow[]).map((h) => ({
      id: h.id,
      fromStatus: h.from_status,
      toStatus: h.to_status,
      changeReason: h.change_reason,
      createdAt: h.created_at,
    })),
    activities: ((activities ?? []) as EnquiryActivityRow[])
      .filter(
        (a) =>
          !CUSTOMER_HIDDEN_ACTIVITY_TYPES.has(a.activity_type) && a.visibility_level !== "INTERNAL",
      )
      .map((a) => ({
        id: a.id,
        activityType: a.activity_type,
        description: a.description,
        metadata: a.metadata,
        createdAt: a.created_at,
      })),
    whatsappNotice:
      "Creating this enquiry saved your validated configuration in BuildMyRig. Opening WhatsApp does NOT prove message delivery—please manually review and send the prefilled message.",
  });
}
