import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { AppError } from "@/lib/api/errors";
import { assertRoleAccess } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import {
  evaluateBuilderConfiguration,
  type BuilderCompatibilityEvaluation,
  type BuilderSelectedSlotItem,
} from "@/lib/builder/compatibility";
import {
  PC_BUILD_PURPOSES,
  computeBuilderProgress,
  resolveBuildWorkflowStatus,
  resolveCategoryBuilderRules,
  type PcBuildPurpose,
} from "@/lib/builder/selection-rules";
import { isSupabaseConfigured } from "@/lib/env";
import {
  SHOP_SELECTION_COOKIE,
  parseShopSelectionCookie,
  type PersistedShopSelectionCookie,
} from "@/lib/shop-selection";
import { resolvePublicBucketObjectUrl } from "@/lib/storage/image-validation";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { STORAGE_BUCKETS } from "@/lib/supabase/storage";
import { assertNoCommercialFields, assessCompatibilityReadiness } from "@/lib/validation/catalogue";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import type {
  BuilderDraftUpdateInput,
  CompatibilityCheckRequestInput,
  SaveBuildRequestInput,
} from "@/lib/validation/builder";
import type {
  PublicComponentDto,
  PublicComponentShopAvailability,
} from "@/services/catalogue.service";
import { listCategories, type CategoryDto } from "@/services/category.service";
import { getPublicShopBySlug, type PublicShopDetailDto } from "@/services/public-shop.service";
import type {
  BuildWorkflowStatus,
  ComponentImageRow,
  ComponentRow,
  Database,
  PcBuildItemRow,
  PcBuildRow,
  PcBuildStatus,
  ShopItemAvailability,
} from "@/types/database.types";

export interface BuilderServiceDeps {
  supabase?: SupabaseClient<Database> | null;
  rawCookie?: string | null;
}

export interface HydratedBuilderWorkspaceDto {
  configured: boolean;
  buildId: string | null;
  buildName: string;
  buildStatus: PcBuildStatus;
  workflowStatus?: BuildWorkflowStatus;
  version?: number;
  purpose: PcBuildPurpose | null;
  purposeNotes: string | null;
  updatedAt: string | null;
  selectedShop: PublicShopDetailDto | null;
  categories: CategoryDto[];
  items: BuilderSelectedSlotItem[];
  unavailableRemoved: Array<{
    componentId: string;
    brand: string;
    modelName: string;
    reason: string;
  }>;
  evaluation: BuilderCompatibilityEvaluation;
}

export interface SavedBuildListItemDto {
  id: string;
  name: string;
  purpose: string | null;
  purposeNotes: string | null;
  buildStatus: PcBuildStatus;
  workflowStatus: BuildWorkflowStatus;
  version: number;
  duplicatedFromBuildId: string | null;
  compatibilityStatus: PcBuildRow["compatibility_status"];
  estimatedLoadWatts: number;
  recommendedPsuWatts: number;
  shop: { id: string; slug: string; name: string } | null;
  itemCount: number;
  totalQuantity: number;
  completedCoreSteps: number;
  totalCoreSteps: number;
  updatedAt: string;
  createdAt: string;
}

export interface SavedBuildDetailDto extends SavedBuildListItemDto {
  compatibilityReport: PcBuildRow["compatibility_report"];
  items: Array<{
    id: string;
    categoryId: string;
    componentId: string | null;
    quantity: number;
    snapshot: Record<string, unknown>;
    liveAvailability?: PublicComponentShopAvailability | null;
    masterUpdatedSinceSnapshot?: boolean;
  }>;
}

async function writeBuildAuditLog(
  supabase: SupabaseClient<Database>,
  context: AuthenticatedContext,
  action: string,
  buildId: string,
  metadata?: Record<string, unknown>,
) {
  try {
    await supabase.from("audit_logs").insert({
      actor_user_id: context.userId,
      actor_role: context.role,
      action,
      entity_type: "pc_builds",
      entity_id: buildId,
      after_state: metadata ?? null,
    });
  } catch {
    // Audit logging degrades safely when table is absent in lightweight unit mocks
  }
}

function disambiguateBuildName(
  desiredName: string,
  existingNames: string[],
  excludeNormalized?: string,
): string {
  const existingSet = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  if (excludeNormalized) {
    existingSet.delete(excludeNormalized.trim().toLowerCase());
  }

  const base = desiredName.trim().slice(0, 140);
  if (!existingSet.has(base.toLowerCase())) {
    return base;
  }

  for (let counter = 2; counter <= 50; counter += 1) {
    const suffix = ` (${counter})`;
    const candidate = `${base.slice(0, 140 - suffix.length).trim()}${suffix}`;
    if (!existingSet.has(candidate.toLowerCase())) {
      return candidate;
    }
  }
  return `${base.slice(0, 128)}-${Date.now().toString().slice(-6)}`;
}

function fallbackDtoFromSnapshot(
  savedItem: PcBuildItemRow,
  categoriesById: Map<string, CategoryDto>,
  shopAvailability: PublicComponentShopAvailability | null,
): BuilderSelectedSlotItem | null {
  const snap = savedItem.component_snapshot ?? {};
  const cat = categoriesById.get(savedItem.category_id);
  const categorySlug =
    cat?.slug ?? (typeof snap.categorySlug === "string" ? snap.categorySlug : "accessories");
  const categoryName =
    cat?.name ?? (typeof snap.categoryName === "string" ? snap.categoryName : "Component");

  const componentId = savedItem.component_id ?? savedItem.id;
  const brand = typeof snap.brand === "string" ? snap.brand : "Saved Part";
  const modelName = typeof snap.modelName === "string" ? snap.modelName : "Archived Component";
  const skuCode = typeof snap.skuCode === "string" ? snap.skuCode : "ARCHIVED";

  return {
    component: {
      id: componentId,
      slug: typeof snap.slug === "string" ? snap.slug : componentId,
      skuCode,
      brand,
      modelName,
      shortSpecSummary: typeof snap.shortSpecSummary === "string" ? snap.shortSpecSummary : null,
      description: null,
      warrantyText: null,
      category: { id: savedItem.category_id, slug: categorySlug, name: categoryName },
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
        missingAttributes: ["Master record removed or modified since snapshot"],
      },
      primaryImageUrl: null,
      images: [],
      shopAvailability,
    },
    quantity: savedItem.quantity,
  };
}

function normalizePurpose(raw: string | null | undefined): PcBuildPurpose | null {
  if (!raw) return null;
  return (PC_BUILD_PURPOSES as readonly string[]).includes(raw) ? (raw as PcBuildPurpose) : null;
}

async function readCookieSafe(
  rawCookie?: string | null,
): Promise<PersistedShopSelectionCookie | null> {
  if (rawCookie !== undefined) {
    return parseShopSelectionCookie(rawCookie);
  }
  try {
    const store = await cookies();
    return parseShopSelectionCookie(store.get(SHOP_SELECTION_COOKIE)?.value);
  } catch {
    return null;
  }
}

export async function hydrateItemsWithShopCheck(
  supabase: SupabaseClient<Database>,
  requestedItems: Array<{ componentId: string; quantity: number }>,
  categoriesById: Map<string, CategoryDto>,
  shop: PublicShopDetailDto | null,
  options: { preserveUnavailable?: boolean; savedItemsByCompId?: Map<string, PcBuildItemRow> } = {},
): Promise<{
  hydratedItems: BuilderSelectedSlotItem[];
  unavailableRemoved: Array<{
    componentId: string;
    brand: string;
    modelName: string;
    reason: string;
  }>;
}> {
  if (requestedItems.length === 0) {
    return { hydratedItems: [], unavailableRemoved: [] };
  }

  // Deduplicate keeping latest quantity safely
  const qtyById = new Map<string, number>();
  for (const item of requestedItems) {
    qtyById.set(item.componentId, item.quantity);
  }
  const uniqueIds = Array.from(qtyById.keys());

  const [{ data: compRows }, { data: imgRows }, stockRes] = await Promise.all([
    supabase
      .from("components")
      .select("*")
      .in("id", uniqueIds)
      .eq("approval_status", "APPROVED")
      .eq("is_active", true)
      .is("deleted_at", null),
    supabase.from("component_images").select("*").in("component_id", uniqueIds),
    shop
      ? supabase
          .from("shop_components")
          .select("component_id, availability_status, is_enabled, approval_status")
          .eq("shop_id", shop.id)
          .in("component_id", uniqueIds)
      : Promise.resolve({ data: null }),
  ]);

  const compById = new Map<string, ComponentRow>((compRows ?? []).map((c) => [c.id, c]));
  const imgsByComp = new Map<string, ComponentImageRow[]>();
  for (const img of imgRows ?? []) {
    const arr = imgsByComp.get(img.component_id) ?? [];
    arr.push(img);
    imgsByComp.set(img.component_id, arr);
  }
  const stockByComp = new Map((stockRes.data ?? []).map((s) => [s.component_id, s]));

  const hydratedItems: BuilderSelectedSlotItem[] = [];
  const unavailableRemoved: Array<{
    componentId: string;
    brand: string;
    modelName: string;
    reason: string;
  }> = [];

  for (const componentId of uniqueIds) {
    const row = compById.get(componentId);
    const savedRow = options.savedItemsByCompId?.get(componentId);

    if (!row) {
      if (options.preserveUnavailable && savedRow) {
        const shopAvail: PublicComponentShopAvailability | null = shop
          ? {
              shopId: shop.id,
              shopSlug: shop.slug,
              shopName: shop.name,
              status: "DISCONTINUED",
              selectable: false,
            }
          : null;
        const snapDto = fallbackDtoFromSnapshot(savedRow, categoriesById, shopAvail);
        if (snapDto) {
          unavailableRemoved.push({
            componentId,
            brand: snapDto.component.brand,
            modelName: snapDto.component.modelName,
            reason: "MASTER_CATALOGUE_ARCHIVED",
          });
          hydratedItems.push(snapDto);
        }
      }
      continue;
    }

    const cat = categoriesById.get(row.category_id);
    if (!cat) continue;

    let shopAvailability: PublicComponentShopAvailability | null = null;
    if (shop) {
      const rec = stockByComp.get(componentId);
      let status: ShopItemAvailability | "NOT_STOCKED" = "NOT_STOCKED";
      let selectable = false;
      if (rec && rec.approval_status === "APPROVED") {
        if (!rec.is_enabled) {
          status =
            rec.availability_status === "DISCONTINUED" ? "DISCONTINUED" : "TEMPORARILY_UNAVAILABLE";
        } else {
          status = rec.availability_status;
          selectable = status === "AVAILABLE" || status === "LIMITED";
        }
      }
      shopAvailability = {
        shopId: shop.id,
        shopSlug: shop.slug,
        shopName: shop.name,
        status,
        selectable,
      };
      if (!selectable) {
        unavailableRemoved.push({
          componentId,
          brand: row.brand,
          modelName: row.model_name,
          reason: status,
        });
        if (!options.preserveUnavailable) {
          continue;
        }
      }
    }

    const rules = resolveCategoryBuilderRules(cat);
    const requestedQty = qtyById.get(componentId) ?? 1;
    const boundedQty = rules.allowMultiple
      ? Math.min(Math.max(requestedQty, 1), rules.maxQuantity)
      : 1;

    const images = [...(imgsByComp.get(row.id) ?? [])]
      .sort(
        (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.display_order - b.display_order,
      )
      .map((img) => ({
        id: img.id,
        url: resolvePublicBucketObjectUrl(STORAGE_BUCKETS.COMPONENT_IMAGES, img.storage_path),
        altText: img.alt_text,
        displayOrder: img.display_order,
        isPrimary: img.is_primary,
      }));

    const dto: PublicComponentDto = {
      id: row.id,
      slug: row.slug,
      skuCode: row.sku_code,
      brand: row.brand,
      modelName: row.model_name,
      shortSpecSummary: row.short_spec_summary,
      description: row.description,
      warrantyText: row.warranty_text,
      category: { id: cat.id, slug: cat.slug, name: cat.name },
      socket: row.socket,
      ddrGeneration: row.ddr_generation,
      formFactor: row.form_factor,
      tdpWatts: row.tdp_watts,
      peakWatts: row.peak_watts,
      wattageRating: row.wattage_rating,
      hasIgpu: row.has_igpu,
      lengthMm: row.length_mm,
      heightMm: row.height_mm,
      specs: row.specs ?? {},
      compatibilityReadiness: assessCompatibilityReadiness(
        cat.slug,
        {
          socket: row.socket,
          ddrGeneration: row.ddr_generation,
          formFactor: row.form_factor,
          tdpWatts: row.tdp_watts,
          peakWatts: row.peak_watts,
          wattageRating: row.wattage_rating,
          hasIgpu: row.has_igpu,
          lengthMm: row.length_mm,
          heightMm: row.height_mm,
        },
        row.specs ?? {},
      ),
      primaryImageUrl: images[0]?.url ?? null,
      images,
      shopAvailability,
    };

    hydratedItems.push({ component: dto, quantity: boundedQty });
  }

  return { hydratedItems, unavailableRemoved };
}

function validateCategoryQuantities(
  items: BuilderSelectedSlotItem[],
  categoriesById: Map<string, CategoryDto>,
) {
  const seenComponents = new Set<string>();
  const totalsByCategorySlug = new Map<string, number>();

  for (const item of items) {
    if (seenComponents.has(item.component.id)) {
      throw new AppError(
        "VALIDATION_ERROR",
        `Duplicate component '${item.component.brand} ${item.component.modelName}' is not allowed; adjust quantity instead.`,
        400,
      );
    }
    seenComponents.add(item.component.id);

    const cat = categoriesById.get(item.component.category.id);
    if (!cat) continue;
    const rules = resolveCategoryBuilderRules(cat);

    if (!rules.allowMultiple && item.quantity > 1) {
      throw new AppError(
        "VALIDATION_ERROR",
        `Category '${cat.name}' accepts at most 1 unit per build.`,
        400,
      );
    }

    const nextCatTotal = (totalsByCategorySlug.get(cat.slug) ?? 0) + item.quantity;
    if (nextCatTotal > rules.maxQuantity) {
      throw new AppError(
        "VALIDATION_ERROR",
        `Total quantity for '${cat.name}' cannot exceed ${rules.maxQuantity}.`,
        400,
      );
    }
    totalsByCategorySlug.set(cat.slug, nextCatTotal);
  }
}

export async function hydrateBuilderWorkspace(
  context: AuthenticatedContext | null,
  params: { requestedShopSlug?: string | null; buildId?: string | null } = {},
  deps?: BuilderServiceDeps,
): Promise<HydratedBuilderWorkspaceDto> {
  const cookieState = await readCookieSafe(deps?.rawCookie);
  const catRes = await listCategories({ includeInactive: false }, { supabase: deps?.supabase });

  if (!deps?.supabase && !isSupabaseConfigured()) {
    const evaluation = evaluateBuilderConfiguration([], null);
    return assertCustomerPricePrivacy({
      configured: false,
      buildId: null,
      buildName: cookieState?.buildName ?? "Untitled Custom Build",
      buildStatus: "DRAFT",
      purpose: normalizePurpose(cookieState?.purpose),
      purposeNotes: cookieState?.purposeNotes ?? null,
      updatedAt: null,
      selectedShop: null,
      categories: catRes.categories,
      items: [],
      unavailableRemoved: [],
      evaluation,
    });
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    const evaluation = evaluateBuilderConfiguration([], null);
    return assertCustomerPricePrivacy({
      configured: false,
      buildId: null,
      buildName: "Untitled Custom Build",
      buildStatus: "DRAFT",
      purpose: null,
      purposeNotes: null,
      updatedAt: null,
      selectedShop: null,
      categories: catRes.categories,
      items: [],
      unavailableRemoved: [],
      evaluation,
    });
  }

  const categoriesById = new Map(catRes.categories.map((c) => [c.id, c]));

  // If authenticated customer opens an existing saved build
  let savedBuild: PcBuildRow | null = null;
  let savedItems: PcBuildItemRow[] = [];
  if (params.buildId && context && context.role === "CUSTOMER") {
    const { data: buildRow } = await supabase
      .from("pc_builds")
      .select("*")
      .eq("id", params.buildId)
      .eq("customer_id", context.userId)
      .is("deleted_at", null)
      .maybeSingle();

    if (!buildRow) {
      throw new AppError("NOT_FOUND", "Saved build not found in your account.", 404);
    }
    savedBuild = buildRow;

    const { data: itemRows } = await supabase
      .from("pc_build_items")
      .select("*")
      .eq("build_id", buildRow.id);
    savedItems = itemRows ?? [];
  }

  let targetShopSlug = params.requestedShopSlug?.trim() || null;
  if (!targetShopSlug && savedBuild?.shop_id) {
    const { data: shopRec } = await supabase
      .from("shops")
      .select("slug")
      .eq("id", savedBuild.shop_id)
      .eq("approval_status", "APPROVED")
      .eq("is_active", true)
      .is("deleted_at", null)
      .maybeSingle();
    targetShopSlug = shopRec?.slug ?? null;
  }
  if (!targetShopSlug) {
    targetShopSlug = cookieState?.shopSlug ?? null;
  }

  const selectedShop = targetShopSlug
    ? await getPublicShopBySlug(targetShopSlug, { supabase })
    : null;

  const savedItemsByCompId = new Map(
    savedItems
      .filter((i): i is PcBuildItemRow & { component_id: string } => Boolean(i.component_id))
      .map((i) => [i.component_id, i]),
  );

  const requestedItems = savedBuild
    ? savedItems.map((i) => ({ componentId: i.component_id ?? i.id, quantity: i.quantity }))
    : cookieState?.draftItems && cookieState.draftItems.length > 0
      ? cookieState.draftItems
      : (cookieState?.draftComponentIds ?? []).map((id) => ({ componentId: id, quantity: 1 }));

  // Saved builds keep unavailable items visibly flagged instead of silently erasing customer history
  const { hydratedItems, unavailableRemoved } = await hydrateItemsWithShopCheck(
    supabase,
    requestedItems,
    categoriesById,
    selectedShop,
    savedBuild ? { preserveUnavailable: true, savedItemsByCompId } : {},
  );

  const purpose = normalizePurpose(savedBuild?.purpose ?? cookieState?.purpose);
  const purposeNotes = savedBuild?.purpose_notes ?? cookieState?.purposeNotes ?? null;
  const evaluation = evaluateBuilderConfiguration(hydratedItems, purpose);
  const workflowStatus = resolveBuildWorkflowStatus({
    itemCount: hydratedItems.length,
    isCoreComplete: evaluation.progress.isCoreComplete,
    visualState: evaluation.visualState,
    hasUnavailableItems: unavailableRemoved.length > 0,
  });

  return assertCustomerPricePrivacy({
    configured: true,
    buildId: savedBuild?.id ?? cookieState?.buildId ?? null,
    buildName: savedBuild?.name ?? cookieState?.buildName ?? "Untitled Custom Build",
    buildStatus: savedBuild?.build_status ?? "DRAFT",
    workflowStatus,
    version: savedBuild?.version ?? 1,
    purpose,
    purposeNotes,
    updatedAt: savedBuild?.updated_at ?? cookieState?.selectedAt ?? null,
    selectedShop,
    categories: catRes.categories,
    items: hydratedItems,
    unavailableRemoved,
    evaluation,
  });
}

export async function updateBuilderDraftState(
  input: BuilderDraftUpdateInput,
  deps?: BuilderServiceDeps,
): Promise<{
  workspace: HydratedBuilderWorkspaceDto;
  cookiePayload: PersistedShopSelectionCookie;
}> {
  assertNoCommercialFields(input);

  if (!deps?.supabase && !isSupabaseConfigured()) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Updating builder state requires configured Supabase environment variables.",
      503,
    );
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Updating builder state requires configured Supabase environment variables.",
      503,
    );
  }

  const shop = await getPublicShopBySlug(input.shopSlug, { supabase });
  if (!shop) {
    throw new AppError(
      "NOT_FOUND",
      "Selected shop does not exist or is not currently approved.",
      404,
    );
  }

  const catRes = await listCategories({ includeInactive: false }, { supabase });
  const categoriesById = new Map(catRes.categories.map((c) => [c.id, c]));

  // Detect duplicate component IDs cleanly before hydrating
  const seenIds = new Set<string>();
  for (const item of input.items) {
    if (seenIds.has(item.componentId)) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Duplicate component IDs are not permitted in draft items; increment quantity instead.",
        400,
      );
    }
    seenIds.add(item.componentId);
  }

  const { hydratedItems, unavailableRemoved } = await hydrateItemsWithShopCheck(
    supabase,
    input.items,
    categoriesById,
    shop,
  );

  // Enforce category quantity rules cleanly even on draft sync
  for (const requested of input.items) {
    const match = hydratedItems.find((h) => h.component.id === requested.componentId);
    if (!match) continue;
    const cat = categoriesById.get(match.component.category.id);
    if (cat) {
      const rules = resolveCategoryBuilderRules(cat);
      if (!rules.allowMultiple && requested.quantity > 1) {
        throw new AppError(
          "VALIDATION_ERROR",
          `Category '${cat.name}' supports at most 1 selected component.`,
          400,
        );
      }
      if (requested.quantity > rules.maxQuantity) {
        throw new AppError(
          "VALIDATION_ERROR",
          `Quantity for '${cat.name}' cannot exceed ${rules.maxQuantity}.`,
          400,
        );
      }
      match.quantity = requested.quantity;
    }
  }
  validateCategoryQuantities(hydratedItems, categoriesById);

  const purpose = normalizePurpose(input.purpose);
  const evaluation = evaluateBuilderConfiguration(hydratedItems, purpose);
  const nowIso = new Date().toISOString();

  const cookiePayload: PersistedShopSelectionCookie = {
    shopId: shop.id,
    shopSlug: shop.slug,
    buildId: input.buildId ?? null,
    buildName: input.name,
    purpose: purpose ?? null,
    purposeNotes: input.purposeNotes ?? null,
    draftComponentIds: hydratedItems.map((i) => i.component.id),
    draftItems: hydratedItems.map((i) => ({
      componentId: i.component.id,
      quantity: i.quantity,
    })),
    selectedAt: nowIso,
  };

  return assertCustomerPricePrivacy({
    workspace: {
      configured: true,
      buildId: input.buildId ?? null,
      buildName: input.name,
      buildStatus: "DRAFT",
      purpose,
      purposeNotes: input.purposeNotes ?? null,
      updatedAt: nowIso,
      selectedShop: shop,
      categories: catRes.categories,
      items: hydratedItems,
      unavailableRemoved,
      evaluation,
    },
    cookiePayload,
  });
}

export async function saveCustomerBuild(
  context: AuthenticatedContext,
  input: SaveBuildRequestInput,
  deps?: BuilderServiceDeps,
): Promise<{ build: SavedBuildDetailDto; cookiePayload: PersistedShopSelectionCookie }> {
  assertRoleAccess(context, ["CUSTOMER"]);
  assertNoCommercialFields(input);

  if (!deps?.supabase && !isSupabaseConfigured()) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Saving builds requires configured Supabase environment variables.",
      503,
    );
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Saving builds requires configured Supabase environment variables.",
      503,
    );
  }

  const shop = await getPublicShopBySlug(input.shopSlug, { supabase });
  if (!shop) {
    throw new AppError("NOT_FOUND", "Selected shop is not active or approved.", 404);
  }

  const catRes = await listCategories({ includeInactive: false }, { supabase });
  const categoriesById = new Map(catRes.categories.map((c) => [c.id, c]));

  const seenIds = new Set<string>();
  for (const entry of input.items) {
    if (seenIds.has(entry.componentId)) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Duplicate components in one build must be merged using quantity.",
        400,
      );
    }
    seenIds.add(entry.componentId);
  }

  const { hydratedItems, unavailableRemoved } = await hydrateItemsWithShopCheck(
    supabase,
    input.items,
    categoriesById,
    shop,
  );

  if (unavailableRemoved.length > 0 || hydratedItems.length !== input.items.length) {
    const blocked = unavailableRemoved[0];
    throw new AppError(
      "CONFLICT",
      blocked
        ? `${blocked.brand} ${blocked.modelName} is unavailable or out of stock at ${shop.name}.`
        : "One or more selected components are invalid or unpublished.",
      409,
      { unavailableComponents: unavailableRemoved },
    );
  }

  // Reapply exact requested quantities before validating category limits
  const reqQtyMap = new Map(input.items.map((i) => [i.componentId, i.quantity]));
  for (const h of hydratedItems) {
    h.quantity = reqQtyMap.get(h.component.id) ?? h.quantity;
  }
  validateCategoryQuantities(hydratedItems, categoriesById);

  const purpose = normalizePurpose(input.purpose);
  const evaluation = evaluateBuilderConfiguration(hydratedItems, purpose);
  const workflowStatus = resolveBuildWorkflowStatus({
    itemCount: hydratedItems.length,
    isCoreComplete: evaluation.progress.isCoreComplete,
    visualState: evaluation.visualState,
    hasUnavailableItems: false,
  });

  const compatReport = {
    errors: evaluation.errors,
    warnings: evaluation.warnings,
    missingCategories: evaluation.progress.missingRequiredLabels,
    engineVersion: evaluation.engineVersion,
    validatedAt: evaluation.validatedAt,
    overallOutcome: evaluation.overallOutcome,
    psuReport: evaluation.psuReport,
    findings: evaluation.findings,
    missingSpecGaps: evaluation.missingSpecGaps,
  };

  const { data: existingCustomerBuilds } = await supabase
    .from("pc_builds")
    .select("id, name, version, shop_id")
    .eq("customer_id", context.userId)
    .is("deleted_at", null);

  let existingBuildRecord: {
    id: string;
    name: string;
    version?: number;
    shop_id: string | null;
  } | null = null;
  if (input.buildId) {
    existingBuildRecord =
      (existingCustomerBuilds ?? []).find((b) => b.id === input.buildId) ?? null;

    if (!existingBuildRecord) {
      throw new AppError("NOT_FOUND", "Target build not found or not owned by your account.", 404);
    }
  }

  const finalBuildName = disambiguateBuildName(
    input.name,
    (existingCustomerBuilds ?? []).filter((b) => b.id !== input.buildId).map((b) => b.name),
  );

  const itemSnapshotsPayload = hydratedItems.map((h) => ({
    category_id: h.component.category.id,
    component_id: h.component.id,
    quantity: h.quantity,
    component_snapshot: {
      skuCode: h.component.skuCode,
      slug: h.component.slug,
      brand: h.component.brand,
      modelName: h.component.modelName,
      categorySlug: h.component.category.slug,
      categoryName: h.component.category.name,
      shortSpecSummary: h.component.shortSpecSummary,
      socket: h.component.socket,
      ddrGeneration: h.component.ddrGeneration,
      formFactor: h.component.formFactor,
      tdpWatts: h.component.tdpWatts,
      wattageRating: h.component.wattageRating,
      specs: h.component.specs,
    },
  }));

  let savedBuild: PcBuildRow | null = null;
  let insertedItems: PcBuildItemRow[] = [];

  // Use PostgreSQL atomic transaction RPC when supported, or deterministic fallback for mocks
  const canUseRpc = typeof (supabase as { rpc?: unknown }).rpc === "function";
  let handledViaRpc = false;

  if (canUseRpc) {
    const rpcRes = await supabase.rpc("save_pc_build_atomic", {
      p_customer_id: context.userId,
      p_build_id: input.buildId ?? null,
      p_shop_id: shop.id,
      p_name: finalBuildName,
      p_purpose: purpose ?? null,
      p_purpose_notes: input.purposeNotes ?? null,
      p_compatibility_status: evaluation.dbStatus,
      p_compatibility_report: compatReport,
      p_estimated_load_watts: evaluation.estimatedLoadWatts,
      p_recommended_psu_watts: evaluation.recommendedPsuWatts,
      p_build_status: input.buildStatus,
      p_workflow_status: workflowStatus,
      p_duplicated_from_build_id: null,
      p_items: itemSnapshotsPayload,
    });

    if (!rpcRes.error && rpcRes.data) {
      handledViaRpc = true;
      const [{ data: bRow }, { data: bItems }] = await Promise.all([
        supabase.from("pc_builds").select("*").eq("id", rpcRes.data).single(),
        supabase.from("pc_build_items").select("*").eq("build_id", rpcRes.data),
      ]);
      savedBuild = bRow;
      insertedItems = bItems ?? [];
    } else if (rpcRes.error) {
      throw new AppError(
        "INTERNAL_ERROR",
        rpcRes.error.message || "Unable to save build atomically.",
        500,
      );
    }
  }

  if (!handledViaRpc) {
    if (existingBuildRecord) {
      const nextVersion = (existingBuildRecord.version ?? 1) + 1;
      const { data: updated, error: updateErr } = await supabase
        .from("pc_builds")
        .update({
          shop_id: shop.id,
          name: finalBuildName,
          purpose: purpose ?? null,
          purpose_notes: input.purposeNotes ?? null,
          compatibility_status: evaluation.dbStatus,
          compatibility_report: compatReport,
          estimated_load_watts: evaluation.estimatedLoadWatts,
          recommended_psu_watts: evaluation.recommendedPsuWatts,
          build_status: input.buildStatus,
          workflow_status: workflowStatus,
          version: nextVersion,
        })
        .eq("id", existingBuildRecord.id)
        .eq("customer_id", context.userId)
        .select("*")
        .single();

      if (updateErr || !updated) {
        throw new AppError("INTERNAL_ERROR", "Unable to update saved PC build.", 500);
      }
      savedBuild = updated;
      await supabase.from("pc_build_items").delete().eq("build_id", updated.id);
    } else {
      const { data: inserted, error: insertErr } = await supabase
        .from("pc_builds")
        .insert({
          customer_id: context.userId,
          shop_id: shop.id,
          name: finalBuildName,
          purpose: purpose ?? null,
          purpose_notes: input.purposeNotes ?? null,
          compatibility_status: evaluation.dbStatus,
          compatibility_report: compatReport,
          estimated_load_watts: evaluation.estimatedLoadWatts,
          recommended_psu_watts: evaluation.recommendedPsuWatts,
          build_status: input.buildStatus,
          workflow_status: workflowStatus,
          version: 1,
        })
        .select("*")
        .single();

      if (insertErr || !inserted) {
        throw new AppError("INTERNAL_ERROR", "Unable to persist new PC build.", 500);
      }
      savedBuild = inserted;
    }

    const itemInserts = itemSnapshotsPayload.map((row) => ({
      build_id: savedBuild!.id,
      ...row,
    }));
    const { data: itemRows, error: itemsErr } = await supabase
      .from("pc_build_items")
      .insert(itemInserts)
      .select("*");

    if (itemsErr || !itemRows) {
      throw new AppError("INTERNAL_ERROR", "Unable to save build component line items.", 500);
    }
    insertedItems = itemRows;
  }

  if (!savedBuild) {
    throw new AppError("INTERNAL_ERROR", "Build persistence verification failed.", 500);
  }

  await writeBuildAuditLog(
    supabase,
    context,
    input.buildId ? "BUILD_UPDATED" : "BUILD_SAVED",
    savedBuild.id,
    {
      name: savedBuild.name,
      shopId: shop.id,
      version: savedBuild.version ?? 1,
      workflowStatus,
    },
  );

  const totalQuantity = hydratedItems.reduce((sum, i) => sum + i.quantity, 0);
  const cookiePayload: PersistedShopSelectionCookie = {
    shopId: shop.id,
    shopSlug: shop.slug,
    buildId: savedBuild.id,
    buildName: savedBuild.name,
    purpose: purpose ?? null,
    purposeNotes: input.purposeNotes ?? null,
    draftComponentIds: hydratedItems.map((i) => i.component.id),
    draftItems: hydratedItems.map((i) => ({
      componentId: i.component.id,
      quantity: i.quantity,
    })),
    selectedAt: savedBuild.updated_at,
  };

  const detail: SavedBuildDetailDto = {
    id: savedBuild.id,
    name: savedBuild.name,
    purpose: savedBuild.purpose,
    purposeNotes: savedBuild.purpose_notes,
    buildStatus: savedBuild.build_status,
    workflowStatus,
    version: savedBuild.version ?? 1,
    duplicatedFromBuildId: savedBuild.duplicated_from_build_id ?? null,
    compatibilityStatus: savedBuild.compatibility_status,
    compatibilityReport: savedBuild.compatibility_report,
    estimatedLoadWatts: savedBuild.estimated_load_watts,
    recommendedPsuWatts: savedBuild.recommended_psu_watts,
    shop: { id: shop.id, slug: shop.slug, name: shop.name },
    itemCount: insertedItems.length,
    totalQuantity,
    completedCoreSteps: evaluation.progress.completedCoreSteps,
    totalCoreSteps: evaluation.progress.totalCoreSteps,
    updatedAt: savedBuild.updated_at,
    createdAt: savedBuild.created_at,
    items: insertedItems.map((row) => ({
      id: row.id,
      categoryId: row.category_id,
      componentId: row.component_id,
      quantity: row.quantity,
      snapshot: row.component_snapshot,
    })),
  };

  return assertCustomerPricePrivacy({ build: detail, cookiePayload });
}

export async function listCustomerSavedBuilds(
  context: AuthenticatedContext,
  deps?: BuilderServiceDeps,
): Promise<SavedBuildListItemDto[]> {
  assertRoleAccess(context, ["CUSTOMER"]);

  if (!deps?.supabase && !isSupabaseConfigured()) {
    return [];
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    return [];
  }

  const { data: builds, error } = await supabase
    .from("pc_builds")
    .select("*")
    .eq("customer_id", context.userId)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });

  if (error || !builds || builds.length === 0) {
    return [];
  }

  const buildIds = builds.map((b) => b.id);
  const shopIds = Array.from(
    new Set(builds.map((b) => b.shop_id).filter((id): id is string => Boolean(id))),
  );

  const [{ data: items }, { data: shops }] = await Promise.all([
    supabase
      .from("pc_build_items")
      .select("build_id, quantity, component_snapshot")
      .in("build_id", buildIds),
    shopIds.length > 0
      ? supabase.from("shops").select("id, slug, name").in("id", shopIds)
      : Promise.resolve({ data: [] as Array<{ id: string; slug: string; name: string }> }),
  ]);

  const shopById = new Map((shops ?? []).map((s) => [s.id, s]));
  const statsByBuild = new Map<
    string,
    { itemCount: number; totalQuantity: number; catSlugs: string[] }
  >();
  for (const row of items ?? []) {
    const entry = statsByBuild.get(row.build_id) ?? {
      itemCount: 0,
      totalQuantity: 0,
      catSlugs: [],
    };
    entry.itemCount += 1;
    entry.totalQuantity += row.quantity;
    const snap = row.component_snapshot as Record<string, unknown> | null;
    if (snap && typeof snap.categorySlug === "string") {
      entry.catSlugs.push(snap.categorySlug);
    }
    statsByBuild.set(row.build_id, entry);
  }

  const mapped: SavedBuildListItemDto[] = builds.map((b) => {
    const stats = statsByBuild.get(b.id) ?? { itemCount: 0, totalQuantity: 0, catSlugs: [] };
    const shop = b.shop_id ? (shopById.get(b.shop_id) ?? null) : null;
    const progress = computeBuilderProgress(stats.catSlugs);
    const derivedWorkflow: BuildWorkflowStatus =
      b.workflow_status ??
      resolveBuildWorkflowStatus({
        itemCount: stats.itemCount,
        isCoreComplete: progress.isCoreComplete,
        visualState:
          b.compatibility_status === "INCOMPATIBLE"
            ? "INCOMPATIBLE"
            : b.compatibility_status === "COMPATIBLE_WITH_WARNINGS"
              ? "COMPATIBLE_WITH_WARNINGS"
              : progress.isCoreComplete
                ? "COMPATIBLE"
                : "MISSING_COMPONENTS",
      });

    return {
      id: b.id,
      name: b.name,
      purpose: b.purpose,
      purposeNotes: b.purpose_notes,
      buildStatus: b.build_status,
      workflowStatus: derivedWorkflow,
      version: b.version ?? 1,
      duplicatedFromBuildId: b.duplicated_from_build_id ?? null,
      compatibilityStatus: b.compatibility_status,
      estimatedLoadWatts: b.estimated_load_watts,
      recommendedPsuWatts: b.recommended_psu_watts,
      shop,
      itemCount: stats.itemCount,
      totalQuantity: stats.totalQuantity,
      completedCoreSteps: progress.completedCoreSteps,
      totalCoreSteps: progress.totalCoreSteps,
      updatedAt: b.updated_at,
      createdAt: b.created_at,
    };
  });

  return assertCustomerPricePrivacy(mapped);
}

export async function getCustomerBuildDetail(
  context: AuthenticatedContext,
  buildId: string,
  deps?: BuilderServiceDeps,
): Promise<SavedBuildDetailDto> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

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

  const [{ data: items }, shopRes] = await Promise.all([
    supabase.from("pc_build_items").select("*").eq("build_id", build.id),
    build.shop_id
      ? supabase
          .from("shops")
          .select("id, slug, name, approval_status, is_active, deleted_at")
          .eq("id", build.shop_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const itemRows = items ?? [];
  const shopActive =
    shopRes.data &&
    shopRes.data.approval_status === "APPROVED" &&
    shopRes.data.is_active &&
    shopRes.data.deleted_at === null
      ? { id: shopRes.data.id, slug: shopRes.data.slug, name: shopRes.data.name }
      : null;

  const compIds = itemRows.map((r) => r.component_id).filter((id): id is string => Boolean(id));

  const [{ data: liveComps }, { data: stockRows }] = await Promise.all([
    compIds.length > 0
      ? supabase
          .from("components")
          .select("id, brand, model_name, approval_status, is_active, deleted_at")
          .in("id", compIds)
      : Promise.resolve({
          data: [] as Array<{
            id: string;
            brand: string;
            model_name: string;
            approval_status: string;
            is_active: boolean;
            deleted_at: string | null;
          }>,
        }),
    shopActive && compIds.length > 0
      ? supabase
          .from("shop_components")
          .select("component_id, availability_status, is_enabled, approval_status")
          .eq("shop_id", shopActive.id)
          .in("component_id", compIds)
      : Promise.resolve({
          data: [] as Array<{
            component_id: string;
            availability_status: ShopItemAvailability;
            is_enabled: boolean;
            approval_status: string;
          }>,
        }),
  ]);

  const compMap = new Map((liveComps ?? []).map((c) => [c.id, c]));
  const stockMap = new Map((stockRows ?? []).map((s) => [s.component_id, s]));

  const catSlugs: string[] = [];
  let hasUnavailable = false;

  const hydratedItems = itemRows.map((row) => {
    const snap = row.component_snapshot ?? {};
    if (typeof snap.categorySlug === "string") catSlugs.push(snap.categorySlug);

    const liveComp = row.component_id ? compMap.get(row.component_id) : undefined;
    const masterActive = Boolean(
      liveComp &&
      liveComp.approval_status === "APPROVED" &&
      liveComp.is_active &&
      liveComp.deleted_at === null,
    );
    const masterUpdatedSinceSnapshot = Boolean(
      liveComp && (liveComp.brand !== snap.brand || liveComp.model_name !== snap.modelName),
    );

    let liveAvailability: PublicComponentShopAvailability | null = null;
    if (shopActive) {
      const stock = row.component_id ? stockMap.get(row.component_id) : undefined;
      let status: ShopItemAvailability | "NOT_STOCKED" = "NOT_STOCKED";
      let selectable = false;
      if (!masterActive) {
        status = "DISCONTINUED";
      } else if (stock && stock.approval_status === "APPROVED") {
        if (!stock.is_enabled) {
          status =
            stock.availability_status === "DISCONTINUED"
              ? "DISCONTINUED"
              : "TEMPORARILY_UNAVAILABLE";
        } else {
          status = stock.availability_status;
          selectable = status === "AVAILABLE" || status === "LIMITED";
        }
      }
      if (!selectable) hasUnavailable = true;
      liveAvailability = {
        shopId: shopActive.id,
        shopSlug: shopActive.slug,
        shopName: shopActive.name,
        status,
        selectable,
      };
    }

    return {
      id: row.id,
      categoryId: row.category_id,
      componentId: row.component_id,
      quantity: row.quantity,
      snapshot: snap,
      liveAvailability,
      masterUpdatedSinceSnapshot,
    };
  });

  const progress = computeBuilderProgress(catSlugs);
  const workflowStatus = resolveBuildWorkflowStatus({
    itemCount: hydratedItems.length,
    isCoreComplete: progress.isCoreComplete,
    visualState:
      build.compatibility_status === "INCOMPATIBLE"
        ? "INCOMPATIBLE"
        : build.compatibility_status === "COMPATIBLE_WITH_WARNINGS"
          ? "COMPATIBLE_WITH_WARNINGS"
          : progress.isCoreComplete
            ? "COMPATIBLE"
            : "MISSING_COMPONENTS",
    hasUnavailableItems: hasUnavailable,
  });

  const totalQuantity = itemRows.reduce((sum, i) => sum + i.quantity, 0);

  return assertCustomerPricePrivacy({
    id: build.id,
    name: build.name,
    purpose: build.purpose,
    purposeNotes: build.purpose_notes,
    buildStatus: build.build_status,
    workflowStatus,
    version: build.version ?? 1,
    duplicatedFromBuildId: build.duplicated_from_build_id ?? null,
    compatibilityStatus: build.compatibility_status,
    compatibilityReport: build.compatibility_report,
    estimatedLoadWatts: build.estimated_load_watts,
    recommendedPsuWatts: build.recommended_psu_watts,
    shop: shopActive,
    itemCount: itemRows.length,
    totalQuantity,
    completedCoreSteps: progress.completedCoreSteps,
    totalCoreSteps: progress.totalCoreSteps,
    updatedAt: build.updated_at,
    createdAt: build.created_at,
    items: hydratedItems,
  });
}

export async function renameCustomerBuild(
  context: AuthenticatedContext,
  buildId: string,
  newName: string,
  deps?: BuilderServiceDeps,
): Promise<{ id: string; name: string; version: number; updatedAt: string }> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  const { data: customerBuilds } = await supabase
    .from("pc_builds")
    .select("id, name, version")
    .eq("customer_id", context.userId)
    .is("deleted_at", null);

  const existing = (customerBuilds ?? []).find((b) => b.id === buildId);
  if (!existing) {
    throw new AppError("NOT_FOUND", "Build not found in your account.", 404);
  }

  const resolvedName = disambiguateBuildName(
    newName,
    (customerBuilds ?? []).filter((b) => b.id !== buildId).map((b) => b.name),
  );

  const { data: updated, error } = await supabase
    .from("pc_builds")
    .update({
      name: resolvedName,
      version: (existing.version ?? 1) + 1,
    })
    .eq("id", buildId)
    .eq("customer_id", context.userId)
    .select("id, name, version, updated_at")
    .single();

  if (error || !updated) {
    throw new AppError("INTERNAL_ERROR", "Unable to rename build.", 500);
  }

  await writeBuildAuditLog(supabase, context, "BUILD_RENAMED", buildId, {
    beforeName: existing.name,
    afterName: updated.name,
  });

  return assertCustomerPricePrivacy({
    id: updated.id,
    name: updated.name,
    version: updated.version ?? (existing.version ?? 1) + 1,
    updatedAt: updated.updated_at,
  });
}

export async function duplicateCustomerBuild(
  context: AuthenticatedContext,
  buildId: string,
  customName?: string,
  deps?: BuilderServiceDeps,
): Promise<SavedBuildDetailDto> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  const { data: customerBuilds } = await supabase
    .from("pc_builds")
    .select("*")
    .eq("customer_id", context.userId)
    .is("deleted_at", null);

  const source = (customerBuilds ?? []).find((b) => b.id === buildId);
  if (!source) {
    throw new AppError("NOT_FOUND", "Source build not found in your account.", 404);
  }

  const { data: sourceItems } = await supabase
    .from("pc_build_items")
    .select("*")
    .eq("build_id", source.id);

  const itemsToCopy = (sourceItems ?? []).filter((item) => Boolean(item.component_id));
  const rawCopyName = customName?.trim() || `Copy of ${source.name}`;
  const resolvedName = disambiguateBuildName(
    rawCopyName,
    (customerBuilds ?? []).map((b) => b.name),
  );

  const catSlugs = itemsToCopy
    .map((i) => {
      const snap = i.component_snapshot as Record<string, unknown> | null;
      return snap && typeof snap.categorySlug === "string" ? snap.categorySlug : null;
    })
    .filter((s): s is string => Boolean(s));
  const progress = computeBuilderProgress(catSlugs);
  const workflowStatus: BuildWorkflowStatus =
    source.workflow_status ??
    resolveBuildWorkflowStatus({
      itemCount: itemsToCopy.length,
      isCoreComplete: progress.isCoreComplete,
      visualState:
        source.compatibility_status === "INCOMPATIBLE"
          ? "INCOMPATIBLE"
          : source.compatibility_status === "COMPATIBLE_WITH_WARNINGS"
            ? "COMPATIBLE_WITH_WARNINGS"
            : progress.isCoreComplete
              ? "COMPATIBLE"
              : "MISSING_COMPONENTS",
    });

  const { data: created, error: createErr } = await supabase
    .from("pc_builds")
    .insert({
      customer_id: context.userId,
      shop_id: source.shop_id,
      name: resolvedName,
      purpose: source.purpose,
      purpose_notes: source.purpose_notes,
      compatibility_status: source.compatibility_status,
      compatibility_report: source.compatibility_report,
      estimated_load_watts: source.estimated_load_watts,
      recommended_psu_watts: source.recommended_psu_watts,
      build_status: "SAVED",
      workflow_status: workflowStatus,
      duplicated_from_build_id: source.id,
      version: 1,
    })
    .select("*")
    .single();

  if (createErr || !created) {
    throw new AppError("INTERNAL_ERROR", "Unable to duplicate build.", 500);
  }

  let copiedItems: PcBuildItemRow[] = [];
  if (itemsToCopy.length > 0) {
    const { data: insItems, error: itemErr } = await supabase
      .from("pc_build_items")
      .insert(
        itemsToCopy.map((item) => ({
          build_id: created.id,
          category_id: item.category_id,
          component_id: item.component_id,
          quantity: item.quantity,
          component_snapshot: item.component_snapshot,
        })),
      )
      .select("*");

    if (itemErr || !insItems) {
      throw new AppError("INTERNAL_ERROR", "Unable to duplicate build items.", 500);
    }
    copiedItems = insItems;
  }

  let shopSummary: { id: string; slug: string; name: string } | null = null;
  if (created.shop_id) {
    const { data: shopRow } = await supabase
      .from("shops")
      .select("id, slug, name")
      .eq("id", created.shop_id)
      .maybeSingle();
    if (shopRow) shopSummary = shopRow;
  }

  await writeBuildAuditLog(supabase, context, "BUILD_DUPLICATED", created.id, {
    sourceBuildId: source.id,
    name: created.name,
  });

  const totalQuantity = copiedItems.reduce((sum, i) => sum + i.quantity, 0);

  return assertCustomerPricePrivacy({
    id: created.id,
    name: created.name,
    purpose: created.purpose,
    purposeNotes: created.purpose_notes,
    buildStatus: created.build_status,
    workflowStatus,
    version: created.version ?? 1,
    duplicatedFromBuildId: created.duplicated_from_build_id ?? source.id,
    compatibilityStatus: created.compatibility_status,
    compatibilityReport: created.compatibility_report,
    estimatedLoadWatts: created.estimated_load_watts,
    recommendedPsuWatts: created.recommended_psu_watts,
    shop: shopSummary,
    itemCount: copiedItems.length,
    totalQuantity,
    completedCoreSteps: progress.completedCoreSteps,
    totalCoreSteps: progress.totalCoreSteps,
    updatedAt: created.updated_at,
    createdAt: created.created_at,
    items: copiedItems.map((row) => ({
      id: row.id,
      categoryId: row.category_id,
      componentId: row.component_id,
      quantity: row.quantity,
      snapshot: row.component_snapshot,
    })),
  });
}

export async function deleteCustomerBuild(
  context: AuthenticatedContext,
  buildId: string,
  deps?: BuilderServiceDeps,
): Promise<{ deleted: true; id: string }> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database unavailable.", 503);
  }

  const { data: existing } = await supabase
    .from("pc_builds")
    .select("id, name")
    .eq("id", buildId)
    .eq("customer_id", context.userId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!existing) {
    throw new AppError("NOT_FOUND", "Build not found in your account.", 404);
  }

  await supabase
    .from("pc_builds")
    .update({ deleted_at: new Date().toISOString(), build_status: "ARCHIVED" })
    .eq("id", buildId)
    .eq("customer_id", context.userId);

  await writeBuildAuditLog(supabase, context, "BUILD_ARCHIVED", buildId, {
    archivedName: existing.name,
  });

  return { deleted: true, id: buildId };
}

export async function runServerCompatibilityCheck(
  input: CompatibilityCheckRequestInput,
  deps?: BuilderServiceDeps,
): Promise<{
  evaluation: BuilderCompatibilityEvaluation;
  shop: { id: string; slug: string; name: string } | null;
  checkedComponentCount: number;
  shopAvailabilityAlerts: Array<{
    componentId: string;
    brand: string;
    modelName: string;
    reason: string;
  }>;
}> {
  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Supabase is not configured. Add credentials to run compatibility evaluation.",
      503,
    );
  }

  let shop: PublicShopDetailDto | null = null;
  if (input.shopSlug) {
    shop = await getPublicShopBySlug(input.shopSlug, { supabase });
    if (!shop) {
      throw new AppError(
        "NOT_FOUND",
        "Selected shop does not exist or is not currently approved.",
        404,
      );
    }
  }

  const seenIds = new Set<string>();
  for (const item of input.items) {
    if (seenIds.has(item.componentId)) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Duplicate component IDs are not permitted; increment quantity instead.",
        400,
      );
    }
    seenIds.add(item.componentId);
  }

  const catRes = await listCategories({ includeInactive: false }, { supabase });
  const categoriesById = new Map(catRes.categories.map((c) => [c.id, c]));

  const { hydratedItems, unavailableRemoved } = await hydrateItemsWithShopCheck(
    supabase,
    input.items,
    categoriesById,
    shop,
    { preserveUnavailable: false },
  );

  // If items without shop check were missing from approved catalogue, verify cleanly
  if (!shop && seenIds.size > hydratedItems.length) {
    throw new AppError(
      "NOT_FOUND",
      "One or more selected components do not exist or are not publicly approved.",
      404,
    );
  }

  // Reapply exact requested quantities before category limit enforcement
  const reqQtyMap = new Map(input.items.map((i) => [i.componentId, i.quantity]));
  for (const h of hydratedItems) {
    h.quantity = reqQtyMap.get(h.component.id) ?? h.quantity;
  }
  validateCategoryQuantities(hydratedItems, categoriesById);

  const purpose = normalizePurpose(input.purpose);
  const evaluation = evaluateBuilderConfiguration(hydratedItems, purpose);

  return assertCustomerPricePrivacy({
    evaluation,
    shop: shop ? { id: shop.id, slug: shop.slug, name: shop.name } : null,
    checkedComponentCount: hydratedItems.length,
    shopAvailabilityAlerts: unavailableRemoved,
  });
}
