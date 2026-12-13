import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { assertRoleAccess } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { evaluateBuilderConfiguration } from "@/lib/builder/compatibility";
import {
  PC_BUILD_PURPOSES,
  PC_BUILD_PURPOSE_LABELS,
  type PcBuildPurpose,
} from "@/lib/builder/selection-rules";
import type { CompatibilityEngineReport } from "@/lib/compatibility/types";
import { resolveShopAssetPublicUrl } from "@/lib/storage/shop-media";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  BUILD_READINESS_META,
  customerRequirementsSchema,
  type BuildCustomerRequirements,
  type BuildSubmissionReadinessStatus,
  type PrepareBuildSummaryRequestInput,
  type PreparedEnquirySnapshot,
  type ValidationIssueItem,
} from "@/lib/validation/build-summary";
import { assertNoCommercialFields } from "@/lib/validation/catalogue";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import { hydrateItemsWithShopCheck } from "@/services/builder.service";
import type {
  PublicComponentDto,
  PublicComponentShopAvailability,
} from "@/services/catalogue.service";
import { listCategories } from "@/services/category.service";
import {
  getCustomerEnquiryAutofill,
  type CustomerEnquiryAutofillDto,
} from "@/services/profile.service";
import { buildShopWhatsAppChatUrl, type PublicShopDetailDto } from "@/services/public-shop.service";
import type { Database, PcBuildItemRow, PcBuildStatus } from "@/types/database.types";

export interface BuildSummaryServiceDeps {
  supabase?: SupabaseClient<Database> | null;
}

export interface SummaryShopReviewDto {
  status: "ACTIVE" | "SUSPENDED" | "UNAVAILABLE" | "NOT_SELECTED";
  reason: string | null;
  shop: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    logoUrl: string | null;
    city: string;
    state: string;
    addressLine1: string;
    pincode: string;
    contactPhone: string;
    contactEmail: string;
    whatsappNumber: string | null;
    whatsappEnabled: boolean;
    whatsappLink: string | null;
    serviceAreas: string[];
    fulfillmentModes: string[];
  } | null;
}

export interface SummaryHardwareItemDto {
  buildItemId: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  componentId: string | null;
  skuCode: string;
  brand: string;
  modelName: string;
  primaryImageUrl: string | null;
  quantity: number;
  specs: Record<string, unknown>;
  socket: string | null;
  ddrGeneration: string | null;
  formFactor: string | null;
  tdpWatts: number | null;
  wattageRating: number | null;
  hasIgpu: boolean | null;
  lengthMm: number | null;
  heightMm: number | null;
  availabilityStatus: string;
  selectable: boolean;
  masterRemoved: boolean;
  masterUpdatedSinceSnapshot: boolean;
}

export interface SummaryCategoryGroupDto {
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  displayOrder: number;
  items: SummaryHardwareItemDto[];
}

export interface FinalBuildSummaryDto {
  build: {
    id: string;
    name: string;
    purpose: PcBuildPurpose | null;
    purposeLabel: string | null;
    purposeNotes: string | null;
    buildStatus: PcBuildStatus;
    version: number;
    createdAt: string;
    updatedAt: string;
    preparedAt: string | null;
  };
  shopReview: SummaryShopReviewDto;
  categoryGroups: SummaryCategoryGroupDto[];
  overview: {
    totalSelectedCategories: number;
    totalLineItems: number;
    totalComponentUnits: number;
    completedCoreSteps: number;
    totalCoreSteps: number;
    missingRequiredCategories: string[];
    optionalCategoriesSelected: number;
  };
  evaluation: CompatibilityEngineReport;
  customerProfile: CustomerEnquiryAutofillDto | null;
  effectiveContact: {
    fullName: string;
    phone: string;
    email: string;
    city: string | null;
    pincode: string | null;
    isContactComplete: boolean;
  };
  requirements: BuildCustomerRequirements;
  validation: {
    readinessStatus: BuildSubmissionReadinessStatus;
    readinessLabel: string;
    readinessDescription: string;
    canPrepareSnapshot: boolean;
    requiresManualReviewAcknowledgement: boolean;
    blockingErrors: ValidationIssueItem[];
    warnings: ValidationIssueItem[];
    manualReviewItems: ValidationIssueItem[];
  };
  preparedSnapshot: PreparedEnquirySnapshot | null;
  enquiryNotice: string;
}

function normalizePurposeValue(raw: string | null | undefined): PcBuildPurpose | null {
  if (!raw) return null;
  return (PC_BUILD_PURPOSES as readonly string[]).includes(raw) ? (raw as PcBuildPurpose) : null;
}

function toShopDtoForHydration(
  shopRow: Database["public"]["Tables"]["shops"]["Row"],
): PublicShopDetailDto {
  return {
    id: shopRow.id,
    slug: shopRow.slug,
    name: shopRow.name,
    description: shopRow.description,
    logoUrl: resolveShopAssetPublicUrl(shopRow.logo_path),
    bannerUrl: resolveShopAssetPublicUrl(shopRow.banner_path),
    contactEmail: shopRow.contact_email,
    contactPhone: shopRow.contact_phone,
    whatsappNumber: shopRow.whatsapp_number,
    whatsappLink: buildShopWhatsAppChatUrl(shopRow.whatsapp_number, shopRow.name),
    addressLine1: shopRow.address_line1,
    city: shopRow.city,
    state: shopRow.state,
    pincode: shopRow.pincode,
    serviceAreas: shopRow.service_areas ?? [],
    fulfillmentModes: shopRow.fulfillment_modes ?? [],
    businessHours: shopRow.business_hours ?? {},
    latitude: shopRow.latitude,
    longitude: shopRow.longitude,
    whatsappGreeting: shopRow.whatsapp_greeting,
    availablePartsCount: 0,
    stockedCategoriesCount: 0,
    categoryBreakdown: [],
  };
}

export async function getFinalBuildSummary(
  context: AuthenticatedContext,
  buildId: string,
  deps?: BuildSummaryServiceDeps,
): Promise<FinalBuildSummaryDto> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  // 1. Verify customer ownership strictly via customer_id
  const { data: build } = await supabase
    .from("pc_builds")
    .select("*")
    .eq("id", buildId)
    .eq("customer_id", context.userId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!build) {
    throw new AppError("NOT_FOUND", "Saved build not found in your account.", 404);
  }

  const [{ data: itemRowsData }, catRes, shopRes, profileAutofill] = await Promise.all([
    supabase.from("pc_build_items").select("*").eq("build_id", build.id),
    listCategories({ includeInactive: false }, { supabase }),
    build.shop_id
      ? supabase
          .from("shops")
          .select(
            "id, owner_user_id, slug, name, description, logo_path, banner_path, contact_email, contact_phone, whatsapp_number, address_line1, city, state, pincode, service_areas, fulfillment_modes, business_hours, latitude, longitude, whatsapp_greeting, approval_status, is_active, deleted_at",
          )
          .eq("id", build.shop_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    getCustomerEnquiryAutofill(context.userId, { supabase }).catch(() => null),
  ]);

  const itemRows = (itemRowsData ?? []) as PcBuildItemRow[];
  const categoriesById = new Map(catRes.categories.map((c) => [c.id, c]));

  // 2. Verify selected shop public status cleanly
  const rawShop = shopRes.data as Database["public"]["Tables"]["shops"]["Row"] | null;
  let shopReview: SummaryShopReviewDto;
  let activeShopForHydration: PublicShopDetailDto | null = null;

  if (!build.shop_id) {
    shopReview = {
      status: "NOT_SELECTED",
      reason: "No approved shop is assigned to this configuration yet.",
      shop: null,
    };
  } else if (!rawShop || rawShop.deleted_at !== null) {
    shopReview = {
      status: "UNAVAILABLE",
      reason: "The previously selected shop is no longer listed on BuildMyRig.",
      shop: null,
    };
  } else if (rawShop.approval_status !== "APPROVED" || !rawShop.is_active) {
    const suspended = rawShop.approval_status === "SUSPENDED";
    shopReview = {
      status: suspended ? "SUSPENDED" : "UNAVAILABLE",
      reason: suspended
        ? `${rawShop.name} is currently suspended and cannot accept new enquiries.`
        : `${rawShop.name} is currently inactive or pending approval.`,
      shop: {
        id: rawShop.id,
        slug: rawShop.slug,
        name: rawShop.name,
        description: rawShop.description,
        logoUrl: resolveShopAssetPublicUrl(rawShop.logo_path),
        city: rawShop.city,
        state: rawShop.state,
        addressLine1: rawShop.address_line1,
        pincode: rawShop.pincode,
        contactPhone: rawShop.contact_phone,
        contactEmail: rawShop.contact_email,
        whatsappNumber: null,
        whatsappEnabled: false,
        whatsappLink: null,
        serviceAreas: rawShop.service_areas ?? [],
        fulfillmentModes: rawShop.fulfillment_modes ?? [],
      },
    };
  } else {
    activeShopForHydration = toShopDtoForHydration(rawShop);
    shopReview = {
      status: "ACTIVE",
      reason: null,
      shop: {
        id: activeShopForHydration.id,
        slug: activeShopForHydration.slug,
        name: activeShopForHydration.name,
        description: activeShopForHydration.description,
        logoUrl: activeShopForHydration.logoUrl,
        city: activeShopForHydration.city,
        state: activeShopForHydration.state,
        addressLine1: activeShopForHydration.addressLine1,
        pincode: activeShopForHydration.pincode,
        contactPhone: activeShopForHydration.contactPhone,
        contactEmail: activeShopForHydration.contactEmail,
        whatsappNumber: activeShopForHydration.whatsappNumber || null,
        whatsappEnabled: Boolean(activeShopForHydration.whatsappNumber),
        whatsappLink: activeShopForHydration.whatsappNumber
          ? activeShopForHydration.whatsappLink
          : null,
        serviceAreas: activeShopForHydration.serviceAreas,
        fulfillmentModes: activeShopForHydration.fulfillmentModes,
      },
    };
  }

  // 3. Hydrate items preserving removed/unavailable entries transparently without replacing
  const requestedItems: Array<{ componentId: string; quantity: number }> = [];
  const savedByCompId = new Map<string, PcBuildItemRow>();
  const orphanRows: PcBuildItemRow[] = [];

  for (const row of itemRows) {
    if (row.component_id) {
      requestedItems.push({ componentId: row.component_id, quantity: row.quantity });
      savedByCompId.set(row.component_id, row);
    } else {
      orphanRows.push(row);
    }
  }

  const { hydratedItems } = await hydrateItemsWithShopCheck(
    supabase,
    requestedItems,
    categoriesById,
    activeShopForHydration,
    { preserveUnavailable: true, savedItemsByCompId: savedByCompId },
  );

  // Merge orphan rows where master component FK became NULL due to deletion
  const allBuilderItems = [...hydratedItems];
  for (const orphan of orphanRows) {
    const snap = orphan.component_snapshot ?? {};
    const cat = categoriesById.get(orphan.category_id);
    const catSlug =
      cat?.slug ?? (typeof snap.categorySlug === "string" ? snap.categorySlug : "accessories");
    const catName =
      cat?.name ?? (typeof snap.categoryName === "string" ? snap.categoryName : "Component");
    const fallbackComp: PublicComponentDto = {
      id: orphan.id,
      slug: typeof snap.slug === "string" ? snap.slug : orphan.id,
      skuCode: typeof snap.skuCode === "string" ? snap.skuCode : "REMOVED",
      brand: typeof snap.brand === "string" ? snap.brand : "Archived",
      modelName: typeof snap.modelName === "string" ? snap.modelName : "Deleted Component",
      shortSpecSummary: typeof snap.shortSpecSummary === "string" ? snap.shortSpecSummary : null,
      description: null,
      warrantyText: null,
      category: { id: orphan.category_id, slug: catSlug, name: catName },
      socket: typeof snap.socket === "string" ? snap.socket : null,
      ddrGeneration: typeof snap.ddrGeneration === "string" ? snap.ddrGeneration : null,
      formFactor: typeof snap.formFactor === "string" ? snap.formFactor : null,
      tdpWatts: typeof snap.tdpWatts === "number" ? snap.tdpWatts : null,
      peakWatts: null,
      wattageRating: typeof snap.wattageRating === "number" ? snap.wattageRating : null,
      hasIgpu: null,
      lengthMm: null,
      heightMm: null,
      specs:
        snap.specs && typeof snap.specs === "object" ? (snap.specs as Record<string, unknown>) : {},
      compatibilityReadiness: {
        ready: false,
        missingAttributes: ["Master component was deleted from catalogue"],
      },
      primaryImageUrl: null,
      images: [],
      shopAvailability: activeShopForHydration
        ? {
            shopId: activeShopForHydration.id,
            shopSlug: activeShopForHydration.slug,
            shopName: activeShopForHydration.name,
            status: "DISCONTINUED",
            selectable: false,
          }
        : null,
    };
    allBuilderItems.push({ component: fallbackComp, quantity: orphan.quantity });
  }

  // Reapply exact saved quantities
  const savedQtyByCompId = new Map(itemRows.map((r) => [r.component_id ?? r.id, r.quantity]));
  for (const entry of allBuilderItems) {
    entry.quantity = savedQtyByCompId.get(entry.component.id) ?? entry.quantity;
  }

  const purpose = normalizePurposeValue(build.purpose);
  const evaluation = evaluateBuilderConfiguration(allBuilderItems, purpose);

  // Build Category Groups ONLY for selected categories, ordered by master display_order
  const groupsMap = new Map<string, SummaryCategoryGroupDto>();
  const rowIdByCompId = new Map(itemRows.map((r) => [r.component_id ?? r.id, r]));

  for (const entry of allBuilderItems) {
    const comp = entry.component;
    const savedRow = rowIdByCompId.get(comp.id);
    const snap = savedRow?.component_snapshot ?? {};
    const cat = categoriesById.get(comp.category.id);

    const masterRemoved = Boolean(
      savedRow &&
      (!savedRow.component_id ||
        comp.compatibilityReadiness.missingAttributes.some(
          (m) => m.includes("removed or modified") || m.includes("deleted"),
        )),
    );
    const masterUpdatedSinceSnapshot = Boolean(
      !masterRemoved &&
      savedRow &&
      ((typeof snap.brand === "string" && snap.brand !== comp.brand) ||
        (typeof snap.modelName === "string" && snap.modelName !== comp.modelName)),
    );

    const avail: PublicComponentShopAvailability | null = comp.shopAvailability ?? null;
    const availabilityStatus = masterRemoved
      ? "MASTER_REMOVED"
      : avail
        ? avail.status
        : shopReview.status === "ACTIVE"
          ? "AVAILABLE"
          : "SHOP_UNAVAILABLE";
    const selectable =
      !masterRemoved && (avail ? avail.selectable : shopReview.status === "ACTIVE");

    const summaryItem: SummaryHardwareItemDto = {
      buildItemId: savedRow?.id ?? comp.id,
      categoryId: comp.category.id,
      categorySlug: comp.category.slug,
      categoryName: comp.category.name,
      componentId: savedRow?.component_id ?? null,
      skuCode: comp.skuCode,
      brand: comp.brand,
      modelName: comp.modelName,
      primaryImageUrl: comp.primaryImageUrl,
      quantity: entry.quantity,
      specs: comp.specs,
      socket: comp.socket,
      ddrGeneration: comp.ddrGeneration,
      formFactor: comp.formFactor,
      tdpWatts: comp.tdpWatts,
      wattageRating: comp.wattageRating,
      hasIgpu: comp.hasIgpu,
      lengthMm: comp.lengthMm,
      heightMm: comp.heightMm,
      availabilityStatus,
      selectable,
      masterRemoved,
      masterUpdatedSinceSnapshot,
    };

    const existingGroup = groupsMap.get(comp.category.id);
    if (existingGroup) {
      existingGroup.items.push(summaryItem);
    } else {
      groupsMap.set(comp.category.id, {
        categoryId: comp.category.id,
        categorySlug: comp.category.slug,
        categoryName: comp.category.name,
        displayOrder: cat?.display_order ?? 100,
        items: [summaryItem],
      });
    }
  }

  const categoryGroups = Array.from(groupsMap.values()).sort(
    (a, b) => a.displayOrder - b.displayOrder,
  );

  // 4. Customer Requirements & Prefilled Contact Review
  const parsedReq = customerRequirementsSchema.safeParse(build.customer_requirements ?? {});
  const requirements: BuildCustomerRequirements = parsedReq.success ? parsedReq.data : {};

  const fullName =
    requirements.contactOverride?.fullName?.trim() || profileAutofill?.fullName?.trim() || "";
  const phone = requirements.contactOverride?.phone?.trim() || profileAutofill?.phone?.trim() || "";
  const email =
    requirements.contactOverride?.email?.trim() ||
    profileAutofill?.email?.trim() ||
    context.email ||
    "";
  const city =
    requirements.contactOverride?.city !== undefined
      ? requirements.contactOverride.city
      : (profileAutofill?.city ?? null);
  const pincode =
    requirements.contactOverride?.pincode !== undefined
      ? requirements.contactOverride.pincode
      : (profileAutofill?.pincode ?? null);
  const isContactComplete = Boolean(
    fullName.length >= 2 &&
    /^\+?[1-9]\d{9,14}$/.test(phone.replace(/[\s()-]/g, "")) &&
    email.includes("@"),
  );

  // 5. Server-Side 12-Point Validation & Separation (Blocking Errors vs Warnings vs Manual Review)
  const blockingErrors: ValidationIssueItem[] = [];
  const warnings: ValidationIssueItem[] = [];
  const manualReviewItems: ValidationIssueItem[] = [];

  if (shopReview.status !== "ACTIVE") {
    blockingErrors.push({
      code: shopReview.status === "SUSPENDED" ? "SHOP_SUSPENDED" : "SHOP_UNAVAILABLE",
      title:
        shopReview.status === "NOT_SELECTED" ? "No Shop Selected" : "Selected Shop Unavailable",
      message: shopReview.reason ?? "Select an active approved shop before preparing an enquiry.",
    });
  }

  if (allBuilderItems.length === 0) {
    blockingErrors.push({
      code: "EMPTY_CONFIGURATION",
      title: "Empty Configuration",
      message: "Select at least one component before preparing this build.",
    });
  }

  if (!evaluation.progress.isCoreComplete) {
    blockingErrors.push({
      code: "MISSING_REQUIRED_CATEGORIES",
      title: "Required Core Hardware Missing",
      message: `Missing required categories: ${evaluation.progress.missingRequiredLabels.join(", ")}.`,
    });
  }

  for (const group of categoryGroups) {
    for (const item of group.items) {
      if (item.masterRemoved) {
        blockingErrors.push({
          code: "COMPONENT_DELETED_OR_UNAPPROVED",
          title: `${item.brand} ${item.modelName} Removed from Catalogue`,
          message:
            "This saved component was removed or archived from the master catalogue. Replace it cleanly in the PC Builder without losing your other parts.",
          category: item.categorySlug,
        });
      } else if (shopReview.status === "ACTIVE" && !item.selectable) {
        blockingErrors.push({
          code: "COMPONENT_UNAVAILABLE_AT_SHOP",
          title: `${item.brand} ${item.modelName} Unavailable at ${shopReview.shop?.name}`,
          message: `Current shop stock status is ${item.availabilityStatus.replace(/_/g, " ")}. Replace this item or switch shops.`,
          category: item.categorySlug,
        });
      } else if (item.masterUpdatedSinceSnapshot) {
        warnings.push({
          code: "CATALOGUE_METADATA_UPDATED",
          title: `${item.brand} ${item.modelName} Updated Since Save`,
          message:
            "Master catalogue details changed after this build was originally saved. Review updated specs above.",
          category: item.categorySlug,
        });
      }
    }
  }

  for (const finding of evaluation.incompatibleFindings) {
    blockingErrors.push({
      code: finding.ruleId,
      title: finding.ruleName,
      message: finding.explanation,
      category: finding.categoryPair,
    });
  }

  for (const finding of evaluation.needsReviewFindings) {
    const issue: ValidationIssueItem = {
      code: finding.ruleId,
      title: finding.ruleName,
      message: finding.explanation,
      category: finding.categoryPair,
    };
    if (finding.severityClass === "MISSING_DATA") {
      manualReviewItems.push(issue);
    } else {
      warnings.push(issue);
      manualReviewItems.push(issue);
    }
  }

  if (!isContactComplete) {
    blockingErrors.push({
      code: "MISSING_CUSTOMER_CONTACT",
      title: "Customer Contact Details Incomplete",
      message:
        "Provide your valid full name, mobile/WhatsApp phone number, and email address so the shop can contact you.",
    });
  }

  // 6. Authoritative Readiness Status
  let readinessStatus: BuildSubmissionReadinessStatus;
  if (allBuilderItems.length === 0) {
    readinessStatus = "DRAFT";
  } else if (!evaluation.progress.isCoreComplete) {
    readinessStatus = "INCOMPLETE_CONFIGURATION";
  } else if (blockingErrors.length > 0) {
    readinessStatus = "COMPATIBILITY_ISSUES_FOUND";
  } else if (manualReviewItems.length > 0 || evaluation.needsReviewFindings.length > 0) {
    readinessStatus = "MANUAL_REVIEW_REQUIRED";
  } else {
    readinessStatus = "READY_FOR_ENQUIRY";
  }

  const totalComponentUnits = allBuilderItems.reduce((sum, item) => sum + item.quantity, 0);
  const readinessMeta = BUILD_READINESS_META[readinessStatus];

  return assertCustomerPricePrivacy<FinalBuildSummaryDto>({
    build: {
      id: build.id,
      name: build.name,
      purpose,
      purposeLabel: purpose ? PC_BUILD_PURPOSE_LABELS[purpose] : null,
      purposeNotes: build.purpose_notes,
      buildStatus: build.build_status,
      version: build.version ?? 1,
      createdAt: build.created_at,
      updatedAt: build.updated_at,
      preparedAt: build.prepared_at ?? null,
    },
    shopReview,
    categoryGroups,
    overview: {
      totalSelectedCategories: categoryGroups.length,
      totalLineItems: allBuilderItems.length,
      totalComponentUnits,
      completedCoreSteps: evaluation.progress.completedCoreSteps,
      totalCoreSteps: evaluation.progress.totalCoreSteps,
      missingRequiredCategories: evaluation.progress.missingRequiredLabels,
      optionalCategoriesSelected: evaluation.progress.optionalCategoriesSelected,
    },
    evaluation,
    customerProfile: profileAutofill,
    effectiveContact: {
      fullName,
      phone,
      email,
      city,
      pincode,
      isContactComplete,
    },
    requirements,
    validation: {
      readinessStatus,
      readinessLabel: readinessMeta.label,
      readinessDescription: readinessMeta.description,
      canPrepareSnapshot: blockingErrors.length === 0,
      requiresManualReviewAcknowledgement:
        blockingErrors.length === 0 && manualReviewItems.length > 0,
      blockingErrors,
      warnings,
      manualReviewItems,
    },
    preparedSnapshot: build.prepared_snapshot ?? null,
    enquiryNotice:
      "Reviewing or preparing this summary does NOT send an enquiry or WhatsApp message yet. Your validated snapshot will power the Stage 5 submission & WhatsApp workflow.",
  });
}

export async function saveRequirementsAndPrepareSnapshot(
  context: AuthenticatedContext,
  buildId: string,
  input: PrepareBuildSummaryRequestInput,
  deps?: BuildSummaryServiceDeps,
): Promise<{ summary: FinalBuildSummaryDto; prepared: boolean }> {
  assertRoleAccess(context, ["CUSTOMER"]);
  assertNoCommercialFields(input);

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  const currentSummary = await getFinalBuildSummary(context, buildId, { supabase });

  if (
    input.expectedVersion !== undefined &&
    input.expectedVersion !== null &&
    currentSummary.build.version !== input.expectedVersion
  ) {
    throw new AppError(
      "CONFLICT",
      "This build was edited in another tab or session. Reload the summary to preserve your latest configuration.",
      409,
    );
  }

  // Persist customer requirements cleanly even when validation blockers remain so no work is lost
  const mergedRequirements: BuildCustomerRequirements = {
    ...currentSummary.requirements,
    ...input.requirements,
  };

  const { error: reqErr } = await supabase
    .from("pc_builds")
    .update({
      customer_requirements: mergedRequirements,
    })
    .eq("id", buildId)
    .eq("customer_id", context.userId)
    .is("deleted_at", null);

  if (reqErr) {
    throw new AppError("INTERNAL_ERROR", "Unable to save customer build requirements.", 500);
  }

  // Refresh summary against persisted requirements + updated effectiveContact
  const refreshed = await getFinalBuildSummary(context, buildId, { supabase });

  if (!input.prepareSnapshot) {
    return assertCustomerPricePrivacy({ summary: refreshed, prepared: false });
  }

  if (!refreshed.validation.canPrepareSnapshot || !refreshed.shopReview.shop) {
    throw new AppError(
      "VALIDATION_ERROR",
      refreshed.validation.blockingErrors[0]?.message ??
        "Resolve all blocking errors before preparing this build for enquiry.",
      400,
      { blockingErrors: refreshed.validation.blockingErrors },
    );
  }

  if (refreshed.validation.requiresManualReviewAcknowledgement && !input.acknowledgeManualReview) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Confirm acknowledgement of items requiring shop technician manual review before preparing the snapshot.",
      400,
      { manualReviewItems: refreshed.validation.manualReviewItems },
    );
  }

  const preparedAt = new Date().toISOString();
  const snapshot: PreparedEnquirySnapshot = {
    snapshotVersion: "22.1.0",
    preparedAt,
    buildId: refreshed.build.id,
    buildVersion: refreshed.build.version,
    customerId: context.userId,
    buildName: refreshed.build.name,
    purpose: refreshed.build.purpose,
    shop: {
      id: refreshed.shopReview.shop.id,
      slug: refreshed.shopReview.shop.slug,
      name: refreshed.shopReview.shop.name,
      city: refreshed.shopReview.shop.city,
      state: refreshed.shopReview.shop.state,
      addressLine1: refreshed.shopReview.shop.addressLine1,
      contactPhone: refreshed.shopReview.shop.contactPhone,
      whatsappNumber: refreshed.shopReview.shop.whatsappNumber,
    },
    customerContact: {
      fullName: refreshed.effectiveContact.fullName,
      phone: refreshed.effectiveContact.phone,
      email: refreshed.effectiveContact.email,
      city: refreshed.effectiveContact.city,
      pincode: refreshed.effectiveContact.pincode,
    },
    items: refreshed.categoryGroups.flatMap((group) =>
      group.items.map((item) => ({
        categoryId: item.categoryId,
        categorySlug: item.categorySlug,
        categoryName: item.categoryName,
        componentId: item.componentId,
        skuCode: item.skuCode,
        brand: item.brand,
        modelName: item.modelName,
        quantity: item.quantity,
        specs: item.specs,
        availabilityAtPreparation: item.availabilityStatus,
        primaryImageUrl: item.primaryImageUrl,
      })),
    ),
    compatibility: {
      overallOutcome: refreshed.evaluation.overallOutcome,
      engineVersion: refreshed.evaluation.engineVersion,
      findingsCount: refreshed.evaluation.findings.length,
      needsReviewCount: refreshed.evaluation.needsReviewFindings.length,
      incompatibleCount: refreshed.evaluation.incompatibleFindings.length,
      missingSpecGaps: refreshed.evaluation.missingSpecGaps,
    },
    psuRecommendation: {
      estimatedSystemLoadWatts: refreshed.evaluation.psuReport.estimatedSystemLoadWatts,
      recommendedPsuWatts: refreshed.evaluation.psuReport.recommendedPsuWatts,
      psuStatus: refreshed.evaluation.psuReport.psuStatus,
    },
    requirements: mergedRequirements,
    readinessStatus: refreshed.validation.readinessStatus,
  };

  assertNoCommercialFields(snapshot);

  const { error: prepErr } = await supabase
    .from("pc_builds")
    .update({
      prepared_snapshot: snapshot,
      prepared_at: preparedAt,
    })
    .eq("id", buildId)
    .eq("customer_id", context.userId)
    .is("deleted_at", null);

  if (prepErr) {
    throw new AppError("INTERNAL_ERROR", "Unable to store prepared build snapshot.", 500);
  }

  try {
    await supabase.from("audit_logs").insert({
      actor_user_id: context.userId,
      actor_role: context.role,
      action: "BUILD_PREPARED_FOR_ENQUIRY",
      entity_type: "pc_builds",
      entity_id: buildId,
      after_state: {
        shopId: snapshot.shop.id,
        readinessStatus: snapshot.readinessStatus,
        preparedAt,
      },
    });
  } catch {
    // Non-blocking audit log fallback when mock lacks audit_logs table
  }

  const finalSummary = await getFinalBuildSummary(context, buildId, { supabase });
  return assertCustomerPricePrivacy({ summary: finalSummary, prepared: true });
}
