import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { assertRoleAccess } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import type { BuilderSelectedSlotItem } from "@/lib/compatibility";
import {
  compareCompleteBuilds,
  compareComponentsByCategory,
  type BuildComparisonInputBuild,
  type BuildComparisonReport,
  type ComponentComparisonResult,
} from "@/lib/comparison/engine";
import {
  evaluateSmartRecommendations,
  findCompatibleAlternatives,
  type AlternativeComponentSuggestion,
  type SmartRecommendationEvaluation,
} from "@/lib/recommendations/engine";
import {
  PC_BUILD_PURPOSES,
  computeBuilderProgress,
  resolveBuildWorkflowStatus,
  type PcBuildPurpose,
} from "@/lib/builder/selection-rules";
import { isSupabaseConfigured } from "@/lib/env";
import { resolvePublicBucketObjectUrl } from "@/lib/storage/image-validation";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { STORAGE_BUCKETS } from "@/lib/supabase/storage";
import { assessCompatibilityReadiness } from "@/lib/validation/catalogue";
import type {
  AlternativesRequestInput,
  CompareBuildsRequest,
  CompareComponentsQuery,
  RecommendationDecisionInput,
  RecommendationsRequestInput,
  SaveComparisonInput,
} from "@/lib/validation/comparison";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import type {
  PublicComponentDto,
  PublicComponentShopAvailability,
} from "@/services/catalogue.service";
import type {
  ComponentCategoryRow,
  ComponentImageRow,
  ComponentRow,
  Database,
  RecommendationDecisionRow,
  SavedComparisonRow,
  ShopItemAvailability,
} from "@/types/database.types";

export interface ComparisonServiceDeps {
  supabase?: SupabaseClient<Database> | null;
}

export interface SavedComparisonDto {
  id: string;
  comparisonType: "COMPONENTS" | "BUILDS";
  title: string;
  categorySlug: string | null;
  itemIds: string[];
  shopSlug: string | null;
  createdAt: string;
  updatedAt: string;
}

function getSupabaseOrThrow(deps?: ComparisonServiceDeps): Promise<SupabaseClient<Database>> {
  return (async () => {
    if (deps?.supabase) return deps.supabase;
    if (!isSupabaseConfigured()) {
      throw new AppError("SUPABASE_NOT_CONFIGURED", "Database connection unavailable.", 503);
    }
    const client = await getSupabaseServerClient();
    if (!client) {
      throw new AppError("SUPABASE_NOT_CONFIGURED", "Database session unavailable.", 503);
    }
    return client;
  })();
}

function normalizePurpose(raw: string | null | undefined): PcBuildPurpose | null {
  if (!raw) return null;
  return (PC_BUILD_PURPOSES as readonly string[]).includes(raw) ? (raw as PcBuildPurpose) : null;
}

async function resolveApprovedShop(
  supabase: SupabaseClient<Database>,
  shopSlug?: string | null,
): Promise<{ id: string; slug: string; name: string } | null> {
  if (!shopSlug?.trim()) return null;
  const { data: shop } = await supabase
    .from("shops")
    .select("id, slug, name")
    .eq("slug", shopSlug.trim())
    .eq("approval_status", "APPROVED")
    .eq("is_active", true)
    .is("deleted_at", null)
    .maybeSingle();

  return shop ?? null;
}

async function hydratePublicComponents(
  supabase: SupabaseClient<Database>,
  componentRows: ComponentRow[],
  shop: { id: string; slug: string; name: string } | null,
): Promise<PublicComponentDto[]> {
  if (componentRows.length === 0) return [];

  const compIds = componentRows.map((c) => c.id);
  const [catRes, imgRes, stockRes] = await Promise.all([
    supabase.from("component_categories").select("id, slug, name").eq("is_active", true),
    supabase.from("component_images").select("*").in("component_id", compIds),
    shop
      ? supabase
          .from("shop_components")
          .select("component_id, availability_status, is_enabled, approval_status")
          .eq("shop_id", shop.id)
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

  const catMap = new Map<string, Pick<ComponentCategoryRow, "id" | "slug" | "name">>(
    (catRes.data ?? []).map((c) => [c.id, c]),
  );

  const imgMap = new Map<string, ComponentImageRow[]>();
  for (const img of imgRes.data ?? []) {
    const arr = imgMap.get(img.component_id) ?? [];
    arr.push(img);
    imgMap.set(img.component_id, arr);
  }

  const stockMap = new Map((stockRes.data ?? []).map((s) => [s.component_id, s]));

  return componentRows
    .map((comp): PublicComponentDto | null => {
      const category = catMap.get(comp.category_id);
      if (!category) return null;

      const imgs = [...(imgMap.get(comp.id) ?? [])]
        .sort(
          (a, b) =>
            Number(b.is_primary) - Number(a.is_primary) || a.display_order - b.display_order,
        )
        .map((img) => ({
          id: img.id,
          url: resolvePublicBucketObjectUrl(STORAGE_BUCKETS.COMPONENT_IMAGES, img.storage_path),
          altText: img.alt_text,
          displayOrder: img.display_order,
          isPrimary: img.is_primary,
        }));

      const readiness = assessCompatibilityReadiness(
        category.slug,
        {
          socket: comp.socket,
          ddrGeneration: comp.ddr_generation,
          formFactor: comp.form_factor,
          tdpWatts: comp.tdp_watts,
          peakWatts: comp.peak_watts,
          wattageRating: comp.wattage_rating,
          hasIgpu: comp.has_igpu,
          lengthMm: comp.length_mm,
          heightMm: comp.height_mm,
        },
        comp.specs ?? {},
      );

      let shopAvailability: PublicComponentShopAvailability | null = null;
      if (shop) {
        const sc = stockMap.get(comp.id);
        let status: ShopItemAvailability | "NOT_STOCKED" = "NOT_STOCKED";
        let selectable = false;
        if (sc && sc.approval_status === "APPROVED") {
          if (!sc.is_enabled) {
            status =
              sc.availability_status === "DISCONTINUED"
                ? "DISCONTINUED"
                : "TEMPORARILY_UNAVAILABLE";
          } else {
            status = sc.availability_status;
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
      }

      return {
        id: comp.id,
        slug: comp.slug,
        skuCode: comp.sku_code,
        brand: comp.brand,
        modelName: comp.model_name,
        shortSpecSummary: comp.short_spec_summary,
        description: comp.description,
        warrantyText: comp.warranty_text,
        category,
        socket: comp.socket,
        ddrGeneration: comp.ddr_generation,
        formFactor: comp.form_factor,
        tdpWatts: comp.tdp_watts,
        peakWatts: comp.peak_watts,
        wattageRating: comp.wattage_rating,
        hasIgpu: comp.has_igpu,
        lengthMm: comp.length_mm,
        heightMm: comp.height_mm,
        specs: comp.specs ?? {},
        compatibilityReadiness: readiness,
        primaryImageUrl: imgs[0]?.url ?? null,
        images: imgs,
        shopAvailability,
      };
    })
    .filter((item): item is PublicComponentDto => item !== null);
}

/**
 * Compares 2 to 4 approved master components of the same category, enriched with
 * live selected-shop availability and optional build compatibility context.
 */
export async function compareCatalogueComponents(
  input: CompareComponentsQuery,
  context?: AuthenticatedContext | null,
  deps?: ComparisonServiceDeps,
): Promise<ComponentComparisonResult> {
  const supabase = await getSupabaseOrThrow(deps);
  const uniqueIds = Array.from(new Set(input.ids));
  if (uniqueIds.length < 2) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Select at least 2 distinct components to compare.",
      400,
    );
  }

  const [shop, compRes] = await Promise.all([
    resolveApprovedShop(supabase, input.shop),
    supabase
      .from("components")
      .select("*")
      .in("id", uniqueIds)
      .eq("approval_status", "APPROVED")
      .eq("is_active", true)
      .is("deleted_at", null),
  ]);

  const rawMap = new Map((compRes.data ?? []).map((c) => [c.id, c]));
  const orderedRows = uniqueIds
    .map((id) => rawMap.get(id))
    .filter((c): c is ComponentRow => Boolean(c));

  if (orderedRows.length < 2) {
    throw new AppError(
      "NOT_FOUND",
      "At least 2 selected active master components are required for comparison.",
      404,
    );
  }

  const hydrated = await hydratePublicComponents(supabase, orderedRows, shop);

  let currentBuildItems: BuilderSelectedSlotItem[] = [];
  let purpose: PcBuildPurpose | null = null;
  if (input.buildId && context?.role === "CUSTOMER") {
    const { data: build } = await supabase
      .from("pc_builds")
      .select("id, purpose")
      .eq("id", input.buildId)
      .eq("customer_id", context.userId)
      .is("deleted_at", null)
      .maybeSingle();

    if (build) {
      purpose = normalizePurpose(build.purpose);
      const { data: bItems } = await supabase
        .from("pc_build_items")
        .select("component_id, quantity")
        .eq("build_id", build.id);
      const bCompIds = (bItems ?? [])
        .map((r) => r.component_id)
        .filter((id): id is string => Boolean(id));
      if (bCompIds.length > 0) {
        const { data: bComps } = await supabase
          .from("components")
          .select("*")
          .in("id", bCompIds)
          .eq("approval_status", "APPROVED")
          .eq("is_active", true)
          .is("deleted_at", null);
        const hBuild = await hydratePublicComponents(supabase, bComps ?? [], shop);
        const hMap = new Map(hBuild.map((c) => [c.id, c]));
        currentBuildItems = (bItems ?? [])
          .filter((bi) => bi.component_id && hMap.has(bi.component_id))
          .map((bi) => ({
            component: hMap.get(bi.component_id!)!,
            quantity: bi.quantity,
          }));
      }
    }
  }

  return compareComponentsByCategory(hydrated, { currentBuildItems, purpose });
}

/**
 * Compares 2 to 4 saved PC builds strictly owned by the authenticated customer.
 */
export async function compareCustomerSavedBuilds(
  context: AuthenticatedContext,
  input: CompareBuildsRequest,
  deps?: ComparisonServiceDeps,
): Promise<BuildComparisonReport> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const supabase = await getSupabaseOrThrow(deps);
  const uniqueIds = Array.from(new Set(input.buildIds));

  const { data: builds } = await supabase
    .from("pc_builds")
    .select("*")
    .in("id", uniqueIds)
    .eq("customer_id", context.userId)
    .is("deleted_at", null);

  if (!builds || builds.length < 2 || builds.length !== uniqueIds.length) {
    throw new AppError(
      "NOT_FOUND",
      "One or more selected builds do not exist or belong to another customer.",
      404,
    );
  }

  const buildIds = builds.map((b) => b.id);
  const shopIds = Array.from(
    new Set(builds.map((b) => b.shop_id).filter((id): id is string => Boolean(id))),
  );

  const [{ data: itemRows }, shopsRes] = await Promise.all([
    supabase.from("pc_build_items").select("*").in("build_id", buildIds),
    shopIds.length > 0
      ? supabase
          .from("shops")
          .select("id, slug, name, approval_status, is_active, deleted_at")
          .in("id", shopIds)
      : Promise.resolve({
          data: [] as Array<{
            id: string;
            slug: string;
            name: string;
            approval_status: string;
            is_active: boolean;
            deleted_at: string | null;
          }>,
        }),
  ]);

  const activeShopMap = new Map(
    (shopsRes.data ?? [])
      .filter((s) => s.approval_status === "APPROVED" && s.is_active && s.deleted_at === null)
      .map((s) => [s.id, { id: s.id, slug: s.slug, name: s.name }]),
  );

  const compIds = Array.from(
    new Set((itemRows ?? []).map((r) => r.component_id).filter((id): id is string => Boolean(id))),
  );
  const { data: compRows } =
    compIds.length > 0
      ? await supabase
          .from("components")
          .select("*")
          .in("id", compIds)
          .eq("approval_status", "APPROVED")
          .eq("is_active", true)
          .is("deleted_at", null)
      : { data: [] as ComponentRow[] };

  const compRowsList = compRows ?? [];
  const itemsByBuild = new Map<string, Array<{ component_id: string | null; quantity: number }>>();
  for (const row of itemRows ?? []) {
    const arr = itemsByBuild.get(row.build_id) ?? [];
    arr.push(row);
    itemsByBuild.set(row.build_id, arr);
  }

  const comparisonInputs: BuildComparisonInputBuild[] = [];
  for (const b of builds) {
    const bShop = b.shop_id ? (activeShopMap.get(b.shop_id) ?? null) : null;
    const bRows = itemsByBuild.get(b.id) ?? [];
    const hydratedComps = await hydratePublicComponents(supabase, compRowsList, bShop);
    const compMap = new Map(hydratedComps.map((c) => [c.id, c]));

    const slotItems: BuilderSelectedSlotItem[] = bRows
      .filter((r) => r.component_id && compMap.has(r.component_id))
      .map((r) => ({
        component: compMap.get(r.component_id!)!,
        quantity: r.quantity,
      }));

    const progress = computeBuilderProgress(slotItems.map((s) => s.component.category.slug));
    const workflowStatus = resolveBuildWorkflowStatus({
      itemCount: slotItems.length,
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

    comparisonInputs.push({
      id: b.id,
      name: b.name,
      purpose: normalizePurpose(b.purpose),
      shopName: bShop?.name ?? null,
      workflowStatus,
      compatibilityStatus: b.compatibility_status,
      items: slotItems,
    });
  }

  return compareCompleteBuilds(comparisonInputs);
}

/**
 * Finds ranked, compatibility-verified alternatives for a component inside an active build
 * and selected shop, excluding DISCONTINUED items and blocking hard conflicts.
 */
export async function getAlternativeComponentsForSlot(
  input: AlternativesRequestInput,
  deps?: ComparisonServiceDeps,
): Promise<{
  target: PublicComponentDto;
  shopContext: { id: string; slug: string; name: string } | null;
  alternatives: AlternativeComponentSuggestion[];
}> {
  const supabase = await getSupabaseOrThrow(deps);
  const [shop, targetRes] = await Promise.all([
    resolveApprovedShop(supabase, input.shopSlug),
    supabase
      .from("components")
      .select("*")
      .eq("id", input.componentId)
      .eq("approval_status", "APPROVED")
      .eq("is_active", true)
      .is("deleted_at", null)
      .maybeSingle(),
  ]);

  if (!targetRes.data) {
    throw new AppError("NOT_FOUND", "Target component not found.", 404);
  }

  const targetRow = targetRes.data;
  const buildCompIds = input.buildItems.map((i) => i.componentId);

  const [candidatesRes, buildCompsRes] = await Promise.all([
    supabase
      .from("components")
      .select("*")
      .eq("category_id", targetRow.category_id)
      .eq("approval_status", "APPROVED")
      .eq("is_active", true)
      .is("deleted_at", null)
      .limit(60),
    buildCompIds.length > 0
      ? supabase
          .from("components")
          .select("*")
          .in("id", buildCompIds)
          .eq("approval_status", "APPROVED")
          .eq("is_active", true)
          .is("deleted_at", null)
      : Promise.resolve({ data: [] as ComponentRow[] }),
  ]);

  const allNeededRows = new Map<string, ComponentRow>();
  allNeededRows.set(targetRow.id, targetRow);
  for (const r of candidatesRes.data ?? []) allNeededRows.set(r.id, r);
  for (const r of buildCompsRes.data ?? []) allNeededRows.set(r.id, r);

  const hydratedAll = await hydratePublicComponents(
    supabase,
    Array.from(allNeededRows.values()),
    shop,
  );
  const hydratedMap = new Map(hydratedAll.map((c) => [c.id, c]));
  const targetDto = hydratedMap.get(targetRow.id)!;

  const candidates = (candidatesRes.data ?? [])
    .map((r) => hydratedMap.get(r.id))
    .filter((c): c is PublicComponentDto => Boolean(c));

  const buildItems: BuilderSelectedSlotItem[] = input.buildItems
    .filter((bi) => hydratedMap.has(bi.componentId))
    .map((bi) => ({
      component: hydratedMap.get(bi.componentId)!,
      quantity: bi.quantity,
    }));

  const alternatives = findCompatibleAlternatives({
    target: targetDto,
    candidates,
    buildItems,
    purpose: input.purpose ?? null,
    limit: input.limit,
  });

  return assertCustomerPricePrivacy({
    target: targetDto,
    shopContext: shop,
    alternatives,
  });
}

/**
 * Generates deterministic smart build recommendations grounded in PC purpose,
 * current compatibility findings, PSU load calculation, and selected-shop inventory.
 */
export async function getSmartBuildRecommendations(
  input: RecommendationsRequestInput,
  context?: AuthenticatedContext | null,
  deps?: ComparisonServiceDeps,
): Promise<SmartRecommendationEvaluation> {
  const supabase = await getSupabaseOrThrow(deps);
  const shop = await resolveApprovedShop(supabase, input.shopSlug);

  let effectivePurpose = input.purpose ?? null;
  let itemInputList = input.items;

  if (input.buildId && context?.role === "CUSTOMER") {
    const { data: build } = await supabase
      .from("pc_builds")
      .select("id, purpose")
      .eq("id", input.buildId)
      .eq("customer_id", context.userId)
      .is("deleted_at", null)
      .maybeSingle();

    if (build) {
      effectivePurpose = effectivePurpose ?? normalizePurpose(build.purpose);
      if (itemInputList.length === 0) {
        const { data: savedItems } = await supabase
          .from("pc_build_items")
          .select("component_id, quantity")
          .eq("build_id", build.id);
        itemInputList = (savedItems ?? [])
          .filter((r): r is { component_id: string; quantity: number } => Boolean(r.component_id))
          .map((r) => ({ componentId: r.component_id, quantity: r.quantity }));
      }
    }
  }

  const targetCatSlugs = [
    "motherboard",
    "ram",
    "gpu",
    "ssd",
    "psu",
    "cabinet",
    "cpu-cooler",
    "monitor",
  ];

  const [catRes, buildCompsRes, allCandidateRes, decisionsRes] = await Promise.all([
    supabase.from("component_categories").select("id, slug, name").in("slug", targetCatSlugs),
    itemInputList.length > 0
      ? supabase
          .from("components")
          .select("*")
          .in(
            "id",
            itemInputList.map((i) => i.componentId),
          )
          .eq("approval_status", "APPROVED")
          .eq("is_active", true)
          .is("deleted_at", null)
      : Promise.resolve({ data: [] as ComponentRow[] }),
    supabase
      .from("components")
      .select("*")
      .eq("approval_status", "APPROVED")
      .eq("is_active", true)
      .is("deleted_at", null)
      .limit(120),
    context?.role === "CUSTOMER"
      ? supabase
          .from("recommendation_decisions")
          .select("recommendation_key, decision")
          .eq("customer_id", context.userId)
      : Promise.resolve({
          data: [] as Array<Pick<RecommendationDecisionRow, "recommendation_key" | "decision">>,
        }),
  ]);

  const catSlugById = new Map((catRes.data ?? []).map((c) => [c.id, c.slug]));
  const combinedMap = new Map<string, ComponentRow>();
  for (const r of buildCompsRes.data ?? []) combinedMap.set(r.id, r);
  for (const r of allCandidateRes.data ?? []) combinedMap.set(r.id, r);

  const hydratedAll = await hydratePublicComponents(
    supabase,
    Array.from(combinedMap.values()),
    shop,
  );
  const hydratedById = new Map(hydratedAll.map((c) => [c.id, c]));

  const buildItems: BuilderSelectedSlotItem[] = itemInputList
    .filter((i) => hydratedById.has(i.componentId))
    .map((i) => ({
      component: hydratedById.get(i.componentId)!,
      quantity: i.quantity,
    }));

  const candidatesByCategory: Record<string, PublicComponentDto[]> = {};
  for (const comp of hydratedAll) {
    const slug = comp.category.slug || catSlugById.get(comp.category.id);
    if (!slug) continue;
    const arr = candidatesByCategory[slug] ?? [];
    arr.push(comp);
    candidatesByCategory[slug] = arr;
  }

  const decisionMap = new Map<string, "ACCEPTED" | "REJECTED">(
    (decisionsRes.data ?? []).map((d) => [d.recommendation_key, d.decision]),
  );

  return evaluateSmartRecommendations({
    items: buildItems,
    purpose: effectivePurpose,
    candidatesByCategory,
    decisionMap,
  });
}

export async function recordCustomerRecommendationDecision(
  context: AuthenticatedContext,
  input: RecommendationDecisionInput,
  deps?: ComparisonServiceDeps,
): Promise<{ recommendationKey: string; decision: "ACCEPTED" | "REJECTED" }> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const supabase = await getSupabaseOrThrow(deps);

  if (input.buildId) {
    const { data: build } = await supabase
      .from("pc_builds")
      .select("id")
      .eq("id", input.buildId)
      .eq("customer_id", context.userId)
      .is("deleted_at", null)
      .maybeSingle();

    if (!build) {
      throw new AppError("NOT_FOUND", "Referenced saved build does not belong to you.", 404);
    }
  }

  const { error } = await supabase.from("recommendation_decisions").upsert(
    {
      customer_id: context.userId,
      build_id: input.buildId ?? null,
      recommendation_key: input.recommendationKey,
      rule_code: input.ruleCode,
      suggested_component_id: input.suggestedComponentId ?? null,
      decision: input.decision,
    },
    { onConflict: "customer_id,recommendation_key" },
  );

  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to save recommendation preference.", 500);
  }

  return assertCustomerPricePrivacy({
    recommendationKey: input.recommendationKey,
    decision: input.decision,
  });
}

export async function saveCustomerComparison(
  context: AuthenticatedContext,
  input: SaveComparisonInput,
  deps?: ComparisonServiceDeps,
): Promise<SavedComparisonDto> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const supabase = await getSupabaseOrThrow(deps);

  const { data: inserted, error } = await supabase
    .from("saved_comparisons")
    .insert({
      customer_id: context.userId,
      comparison_type: input.comparisonType,
      title: input.title,
      category_slug: input.categorySlug ?? null,
      item_ids: Array.from(new Set(input.itemIds)),
      shop_slug: input.shopSlug ?? null,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    throw new AppError("INTERNAL_ERROR", "Unable to save comparison.", 500);
  }

  const row = inserted as SavedComparisonRow;
  return assertCustomerPricePrivacy({
    id: row.id,
    comparisonType: row.comparison_type,
    title: row.title,
    categorySlug: row.category_slug,
    itemIds: row.item_ids,
    shopSlug: row.shop_slug,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

export async function listCustomerSavedComparisons(
  context: AuthenticatedContext,
  deps?: ComparisonServiceDeps,
): Promise<SavedComparisonDto[]> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const supabase = await getSupabaseOrThrow(deps);

  const { data: rows, error } = await supabase
    .from("saved_comparisons")
    .select("*")
    .eq("customer_id", context.userId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to list saved comparisons.", 500);
  }

  return assertCustomerPricePrivacy(
    (rows ?? []).map((row) => ({
      id: row.id,
      comparisonType: row.comparison_type,
      title: row.title,
      categorySlug: row.category_slug,
      itemIds: row.item_ids,
      shopSlug: row.shop_slug,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
  );
}

export async function deleteCustomerSavedComparison(
  context: AuthenticatedContext,
  comparisonId: string,
  deps?: ComparisonServiceDeps,
): Promise<{ deleted: true; id: string }> {
  assertRoleAccess(context, ["CUSTOMER"]);
  const supabase = await getSupabaseOrThrow(deps);

  const { data: deleted, error } = await supabase
    .from("saved_comparisons")
    .delete()
    .eq("id", comparisonId)
    .eq("customer_id", context.userId)
    .select("id")
    .maybeSingle();

  if (error || !deleted) {
    throw new AppError("NOT_FOUND", "Saved comparison not found in your account.", 404);
  }

  return { deleted: true, id: comparisonId };
}
