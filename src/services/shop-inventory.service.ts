import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { assertShopPermission, hasShopPermission } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { resolvePublicBucketObjectUrl } from "@/lib/storage/image-validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { STORAGE_BUCKETS } from "@/lib/supabase/storage";
import {
  deriveAvailabilityFromStock,
  validateInventoryStateConsistency,
  type AddShopComponentInput,
  type UpdateShopComponentInput,
} from "@/lib/validation/inventory";
import type {
  ComponentCategoryRow,
  ComponentImageRow,
  ComponentRow,
  Database,
  ShopComponentCommercialRow,
  ShopComponentRow,
  ShopItemAvailability,
  ShopStockStatus,
} from "@/types/database.types";

export interface ShopInventoryDeps {
  adminClient?: SupabaseClient<Database>;
}

export interface ShopInventoryItemView extends ShopComponentRow {
  stockQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  minStockThreshold: number;
  maxStockThreshold: number | null;
  isLowStock: boolean;
  version: number;
  lastStockUpdateAt: string | null;
  component: Pick<
    ComponentRow,
    | "id"
    | "slug"
    | "sku_code"
    | "brand"
    | "model_name"
    | "short_spec_summary"
    | "socket"
    | "ddr_generation"
    | "form_factor"
    | "tdp_watts"
    | "wattage_rating"
    | "approval_status"
    | "is_active"
  >;
  category: Pick<ComponentCategoryRow, "id" | "slug" | "name"> | null;
  primaryImageUrl: string | null;
  commercial: Pick<
    ShopComponentCommercialRow,
    | "currency"
    | "purchase_price_paise"
    | "internal_selling_price_paise"
    | "target_margin_bps"
    | "supplier_note"
  > | null;
}

export interface ShopInventoryDashboardSummary {
  totalListed: number;
  availableCount: number;
  limitedCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  temporarilyUnavailableCount: number;
  discontinuedCount: number;
  unavailableCount: number;
  totalPhysicalUnits: number;
  totalReservedUnits: number;
  totalAvailableUnits: number;
  categoryBreakdown: Array<{ categoryName: string; categorySlug: string; count: number }>;
  recentlyUpdated: ShopInventoryItemView[];
}

export interface MasterComponentForShopItem {
  id: string;
  slug: string;
  skuCode: string;
  brand: string;
  modelName: string;
  shortSpecSummary: string | null;
  category: Pick<ComponentCategoryRow, "id" | "slug" | "name"> | null;
  socket: string | null;
  ddrGeneration: string | null;
  formFactor: string | null;
  alreadyInShop: boolean;
  shopComponentId: string | null;
}

function getAdmin(deps?: ShopInventoryDeps) {
  return deps?.adminClient ?? getSupabaseAdminClient();
}

export async function hydrateShopInventoryRows(
  admin: SupabaseClient<Database>,
  rows: ShopComponentRow[],
  includeCommercials: boolean,
): Promise<ShopInventoryItemView[]> {
  if (rows.length === 0) {
    return [];
  }

  const componentIds = Array.from(new Set(rows.map((r) => r.component_id)));
  const shopComponentIds = rows.map((r) => r.id);

  const [compRes, catRes, imgRes, commRes] = await Promise.all([
    admin.from("components").select("*").in("id", componentIds),
    admin.from("component_categories").select("id, slug, name"),
    admin.from("component_images").select("*").in("component_id", componentIds),
    includeCommercials
      ? admin
          .from("shop_component_commercials")
          .select("*")
          .in("shop_component_id", shopComponentIds)
      : Promise.resolve({ data: [] as ShopComponentCommercialRow[], error: null }),
  ]);

  const compMap = new Map((compRes.data ?? []).map((c) => [c.id, c]));
  const catMap = new Map((catRes.data ?? []).map((c) => [c.id, c]));
  const commMap = new Map((commRes.data ?? []).map((c) => [c.shop_component_id, c]));

  const primaryImgMap = new Map<string, string | null>();
  const groupedImgs = new Map<string, ComponentImageRow[]>();
  for (const img of imgRes.data ?? []) {
    const arr = groupedImgs.get(img.component_id) ?? [];
    arr.push(img);
    groupedImgs.set(img.component_id, arr);
  }
  for (const [compId, list] of groupedImgs.entries()) {
    const primary = [...list].sort(
      (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.display_order - b.display_order,
    )[0];
    primaryImgMap.set(
      compId,
      resolvePublicBucketObjectUrl(STORAGE_BUCKETS.COMPONENT_IMAGES, primary?.storage_path),
    );
  }

  return rows
    .filter((row) => compMap.has(row.component_id))
    .map((row) => {
      const comp = compMap.get(row.component_id)!;
      const comm = commMap.get(row.id) ?? null;
      const stockQuantity =
        typeof row.stock_quantity === "number"
          ? row.stock_quantity
          : row.availability_status === "OUT_OF_STOCK" || row.availability_status === "DISCONTINUED"
            ? 0
            : row.availability_status === "LIMITED"
              ? 2
              : 5;
      const reservedQuantity =
        typeof row.reserved_quantity === "number" ? row.reserved_quantity : 0;
      const availableQuantity =
        typeof row.available_quantity === "number"
          ? row.available_quantity
          : Math.max(0, stockQuantity - reservedQuantity);
      const minStockThreshold =
        typeof row.min_stock_threshold === "number" ? row.min_stock_threshold : 2;
      const maxStockThreshold =
        typeof row.max_stock_threshold === "number" ? row.max_stock_threshold : null;
      const isLowStock =
        row.availability_status !== "DISCONTINUED" &&
        availableQuantity > 0 &&
        availableQuantity <= minStockThreshold;
      return {
        ...row,
        stockQuantity,
        reservedQuantity,
        availableQuantity,
        minStockThreshold,
        maxStockThreshold,
        isLowStock,
        version: typeof row.version === "number" ? row.version : 1,
        lastStockUpdateAt: row.last_stock_update_at ?? row.updated_at,
        component: {
          id: comp.id,
          slug: comp.slug,
          sku_code: comp.sku_code,
          brand: comp.brand,
          model_name: comp.model_name,
          short_spec_summary: comp.short_spec_summary,
          socket: comp.socket,
          ddr_generation: comp.ddr_generation,
          form_factor: comp.form_factor,
          tdp_watts: comp.tdp_watts,
          wattage_rating: comp.wattage_rating,
          approval_status: comp.approval_status,
          is_active: comp.is_active,
        },
        category: catMap.get(comp.category_id) ?? null,
        primaryImageUrl: primaryImgMap.get(comp.id) ?? null,
        commercial: comm
          ? {
              currency: comm.currency,
              purchase_price_paise: comm.purchase_price_paise,
              internal_selling_price_paise: comm.internal_selling_price_paise,
              target_margin_bps: comm.target_margin_bps,
              supplier_note: comm.supplier_note,
            }
          : null,
      };
    });
}

export async function getShopInventoryDashboard(
  context: AuthenticatedContext,
  deps?: ShopInventoryDeps,
): Promise<ShopInventoryDashboardSummary> {
  const scoped = assertShopPermission(context, "SHOP_DASHBOARD_VIEW");
  const admin = getAdmin(deps);

  const { data: rows, error } = await admin
    .from("shop_components")
    .select("*")
    .eq("shop_id", scoped.shopId)
    .order("updated_at", { ascending: false });

  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to query shop inventory overview.", 500);
  }

  const all = rows ?? [];
  const hydrated = await hydrateShopInventoryRows(
    admin,
    all,
    hasShopPermission(scoped.shopMemberRole, "SHOP_PROFILE_EDIT"),
  );

  let availableCount = 0;
  let limitedCount = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let temporarilyUnavailableCount = 0;
  let discontinuedCount = 0;
  let unavailableCount = 0;
  let totalPhysicalUnits = 0;
  let totalReservedUnits = 0;
  let totalAvailableUnits = 0;
  const catCounts = new Map<
    string,
    { categoryName: string; categorySlug: string; count: number }
  >();

  for (const item of hydrated) {
    totalPhysicalUnits += item.stockQuantity;
    totalReservedUnits += item.reservedQuantity;
    totalAvailableUnits += item.availableQuantity;
    if (item.isLowStock) {
      lowStockCount += 1;
    }

    if (item.is_enabled && item.availability_status === "AVAILABLE") {
      availableCount += 1;
    } else if (item.is_enabled && item.availability_status === "LIMITED") {
      availableCount += 1;
      limitedCount += 1;
    } else if (item.availability_status === "OUT_OF_STOCK") {
      outOfStockCount += 1;
    } else if (item.availability_status === "TEMPORARILY_UNAVAILABLE") {
      temporarilyUnavailableCount += 1;
      unavailableCount += 1;
    } else {
      discontinuedCount += 1;
      unavailableCount += 1;
    }

    const catSlug = item.category?.slug ?? "uncategorized";
    const catName = item.category?.name ?? "Uncategorized";
    const entry = catCounts.get(catSlug) ?? {
      categoryName: catName,
      categorySlug: catSlug,
      count: 0,
    };
    entry.count += 1;
    catCounts.set(catSlug, entry);
  }

  return {
    totalListed: hydrated.length,
    availableCount,
    limitedCount,
    lowStockCount,
    outOfStockCount,
    temporarilyUnavailableCount,
    discontinuedCount,
    unavailableCount,
    totalPhysicalUnits,
    totalReservedUnits,
    totalAvailableUnits,
    categoryBreakdown: Array.from(catCounts.values()).sort((a, b) => b.count - a.count),
    recentlyUpdated: hydrated.slice(0, 5),
  };
}

export async function listShopInventory(
  context: AuthenticatedContext,
  filter: {
    categoryId?: string;
    brand?: string;
    availabilityStatus?: ShopItemAvailability | "ALL";
    stockStatus?: ShopStockStatus | "ALL";
    lowStockOnly?: boolean;
    enabledOnly?: boolean;
    q?: string;
    sort?: "updated_desc" | "brand_asc" | "availability" | "stock_asc";
    page?: number;
    pageSize?: number;
  },
  deps?: ShopInventoryDeps,
) {
  const scoped = assertShopPermission(context, "SHOP_DASHBOARD_VIEW");
  const admin = getAdmin(deps);
  const page = filter.page ?? 1;
  const pageSize = filter.pageSize ?? 20;

  let query = admin
    .from("shop_components")
    .select("*", { count: "exact" })
    .eq("shop_id", scoped.shopId);

  if (filter.availabilityStatus && filter.availabilityStatus !== "ALL") {
    query = query.eq("availability_status", filter.availabilityStatus);
  }
  if (filter.stockStatus && filter.stockStatus !== "ALL") {
    query = query.eq("stock_status", filter.stockStatus);
  }
  if (filter.enabledOnly) {
    query = query.eq("is_enabled", true);
  }

  if (filter.sort === "availability") {
    query = query.order("availability_status", { ascending: true });
  } else {
    query = query.order("updated_at", { ascending: false });
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const { data: rows, count, error } = await query.range(from, to);

  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to load shop inventory.", 500);
  }

  const canSeeCommercials = hasShopPermission(scoped.shopMemberRole, "SHOP_PROFILE_EDIT");
  let hydrated = await hydrateShopInventoryRows(admin, rows ?? [], canSeeCommercials);

  if (filter.categoryId) {
    hydrated = hydrated.filter((item) => item.category?.id === filter.categoryId);
  }
  if (filter.brand?.trim()) {
    const bLower = filter.brand.trim().toLowerCase();
    hydrated = hydrated.filter((item) => item.component.brand.toLowerCase().includes(bLower));
  }
  if (filter.q?.trim()) {
    const qLower = filter.q.trim().toLowerCase();
    hydrated = hydrated.filter((item) =>
      `${item.component.brand} ${item.component.model_name} ${item.component.sku_code} ${item.shop_sku ?? ""}`
        .toLowerCase()
        .includes(qLower),
    );
  }
  if (filter.lowStockOnly) {
    hydrated = hydrated.filter((item) => item.isLowStock || item.availableQuantity === 0);
  }
  if (filter.sort === "brand_asc") {
    hydrated = [...hydrated].sort((a, b) => a.component.brand.localeCompare(b.component.brand));
  } else if (filter.sort === "stock_asc") {
    hydrated = [...hydrated].sort((a, b) => a.availableQuantity - b.availableQuantity);
  }

  const total = count ?? hydrated.length;
  return {
    items: hydrated,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function listMasterCatalogueForShop(
  context: AuthenticatedContext,
  filter: { categoryId?: string; q?: string; page?: number; pageSize?: number },
  deps?: ShopInventoryDeps,
) {
  const scoped = assertShopPermission(context, "SHOP_INVENTORY_MANAGE");
  const admin = getAdmin(deps);
  const page = filter.page ?? 1;
  const pageSize = filter.pageSize ?? 20;

  let query = admin
    .from("components")
    .select("*", { count: "exact" })
    .eq("approval_status", "APPROVED")
    .eq("is_active", true)
    .is("deleted_at", null)
    .order("brand", { ascending: true });

  if (filter.categoryId) {
    query = query.eq("category_id", filter.categoryId);
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const [compRes, catRes, existingRes] = await Promise.all([
    query.range(from, to),
    admin.from("component_categories").select("id, slug, name").eq("is_active", true),
    admin.from("shop_components").select("id, component_id").eq("shop_id", scoped.shopId),
  ]);

  if (compRes.error) {
    throw new AppError("INTERNAL_ERROR", "Unable to browse master components.", 500);
  }

  const catMap = new Map((catRes.data ?? []).map((c) => [c.id, c]));
  const existingMap = new Map((existingRes.data ?? []).map((sc) => [sc.component_id, sc.id]));

  const qLower = filter.q?.trim().toLowerCase();
  let items: MasterComponentForShopItem[] = (compRes.data ?? []).map((c) => ({
    id: c.id,
    slug: c.slug,
    skuCode: c.sku_code,
    brand: c.brand,
    modelName: c.model_name,
    shortSpecSummary: c.short_spec_summary,
    category: catMap.get(c.category_id) ?? null,
    socket: c.socket,
    ddrGeneration: c.ddr_generation,
    formFactor: c.form_factor,
    alreadyInShop: existingMap.has(c.id),
    shopComponentId: existingMap.get(c.id) ?? null,
  }));

  if (qLower) {
    items = items.filter((item) =>
      `${item.brand} ${item.modelName} ${item.skuCode}`.toLowerCase().includes(qLower),
    );
  }

  const total = compRes.count ?? items.length;
  return {
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function addMasterComponentToShop(
  context: AuthenticatedContext,
  input: AddShopComponentInput,
  deps?: ShopInventoryDeps,
): Promise<ShopInventoryItemView> {
  const scoped = assertShopPermission(context, "SHOP_INVENTORY_MANAGE");
  const admin = getAdmin(deps);

  const { data: masterComp } = await admin
    .from("components")
    .select("id, approval_status, is_active, deleted_at")
    .eq("id", input.componentId)
    .maybeSingle();

  if (
    !masterComp ||
    masterComp.approval_status !== "APPROVED" ||
    !masterComp.is_active ||
    masterComp.deleted_at !== null
  ) {
    throw new AppError(
      "BAD_REQUEST",
      "Only active, approved master catalogue components can be added to shop inventory.",
      400,
    );
  }

  const normalized = validateInventoryStateConsistency({
    availabilityStatus: input.availabilityStatus,
    stockStatus: input.stockStatus,
    isEnabled: true,
  });

  const { data: existing } = await admin
    .from("shop_components")
    .select("id")
    .eq("shop_id", scoped.shopId)
    .eq("component_id", input.componentId)
    .maybeSingle();

  if (existing) {
    throw new AppError(
      "CONFLICT",
      "This component is already registered in your shop inventory.",
      409,
    );
  }

  const initialQty =
    input.stockQuantity ??
    (normalized.availabilityStatus === "OUT_OF_STOCK" ||
    normalized.availabilityStatus === "DISCONTINUED"
      ? 0
      : normalized.availabilityStatus === "LIMITED"
        ? 2
        : 5);
  const initialThreshold = input.minStockThreshold ?? 2;

  const { data: inserted, error } = await admin
    .from("shop_components")
    .insert({
      shop_id: scoped.shopId,
      component_id: input.componentId,
      availability_status: normalized.availabilityStatus,
      stock_status: normalized.stockStatus,
      is_enabled: normalized.isEnabled,
      approval_status: "APPROVED",
      shop_sku: input.shopSku ?? null,
      lead_time_note: input.leadTimeNote ?? null,
      internal_notes: input.internalNotes ?? null,
      stock_quantity: initialQty,
      reserved_quantity: 0,
      min_stock_threshold: initialThreshold,
      max_stock_threshold: input.maxStockThreshold ?? null,
      version: 1,
      last_stock_update_at: new Date().toISOString(),
    })
    .select("*")
    .single();

  if (error || !inserted) {
    throw new AppError("INTERNAL_ERROR", "Unable to add component to shop inventory.", 500);
  }

  if (initialQty > 0) {
    try {
      await admin.from("stock_movements").insert({
        shop_id: scoped.shopId,
        inventory_id: inserted.id,
        component_id: input.componentId,
        movement_type: "INITIAL_STOCK",
        quantity: initialQty,
        previous_stock: 0,
        new_stock: initialQty,
        previous_reserved: 0,
        new_reserved: 0,
        reason: "Initial stock upon adding component from master catalogue",
        reference_type: "CATALOGUE_ADD",
        reference_id: inserted.id,
        performed_by: context.userId,
      });
    } catch {
      // Optional in legacy unit-test doubles that omit stock_movements
    }
  }

  if (input.commercial && hasShopPermission(scoped.shopMemberRole, "SHOP_PROFILE_EDIT")) {
    await admin.from("shop_component_commercials").upsert({
      shop_component_id: inserted.id,
      shop_id: scoped.shopId,
      purchase_price_paise: input.commercial.purchasePricePaise ?? null,
      internal_selling_price_paise: input.commercial.internalSellingPricePaise ?? null,
      target_margin_bps: input.commercial.targetMarginBps ?? null,
      supplier_note: input.commercial.supplierNote ?? null,
    });
  }

  await admin.from("audit_logs").insert({
    actor_user_id: context.userId,
    actor_role: context.role,
    action: "SHOP_INVENTORY_ADDED",
    entity_type: "shop_components",
    entity_id: inserted.id,
    after_state: {
      shopId: scoped.shopId,
      componentId: input.componentId,
      availabilityStatus: normalized.availabilityStatus,
    },
  });

  const [view] = await hydrateShopInventoryRows(
    admin,
    [inserted],
    hasShopPermission(scoped.shopMemberRole, "SHOP_PROFILE_EDIT"),
  );
  return view!;
}

export async function updateShopInventoryItem(
  context: AuthenticatedContext,
  shopComponentId: string,
  input: UpdateShopComponentInput,
  deps?: ShopInventoryDeps,
): Promise<ShopInventoryItemView> {
  const scoped = assertShopPermission(context, "SHOP_INVENTORY_MANAGE");
  const admin = getAdmin(deps);

  const { data: existing } = await admin
    .from("shop_components")
    .select("*")
    .eq("id", shopComponentId)
    .eq("shop_id", scoped.shopId)
    .maybeSingle();

  // Returns 404 to prevent enumerating inventory IDs across competing shops
  if (!existing) {
    throw new AppError("NOT_FOUND", "Inventory item not found in your shop.", 404);
  }

  if (typeof existing.stock_quantity === "number" && input.availabilityStatus !== undefined) {
    deriveAvailabilityFromStock({
      stockQuantity: existing.stock_quantity,
      reservedQuantity: existing.reserved_quantity ?? 0,
      minStockThreshold: input.minStockThreshold ?? existing.min_stock_threshold ?? 2,
      requestedAvailability: input.availabilityStatus,
      currentIsEnabled: input.isEnabled ?? existing.is_enabled,
    });
  }

  const nextState = validateInventoryStateConsistency({
    availabilityStatus: input.availabilityStatus ?? existing.availability_status,
    stockStatus: input.stockStatus ?? existing.stock_status,
    isEnabled: input.isEnabled ?? existing.is_enabled,
  });

  const { data: updated, error } = await admin
    .from("shop_components")
    .update({
      availability_status: nextState.availabilityStatus,
      stock_status: nextState.stockStatus,
      is_enabled: nextState.isEnabled,
      ...(input.shopSku !== undefined ? { shop_sku: input.shopSku } : {}),
      ...(input.leadTimeNote !== undefined ? { lead_time_note: input.leadTimeNote } : {}),
      ...(input.internalNotes !== undefined ? { internal_notes: input.internalNotes } : {}),
      ...(input.minStockThreshold !== undefined
        ? { min_stock_threshold: input.minStockThreshold }
        : {}),
      ...(input.maxStockThreshold !== undefined
        ? { max_stock_threshold: input.maxStockThreshold }
        : {}),
    })
    .eq("id", shopComponentId)
    .eq("shop_id", scoped.shopId)
    .select("*")
    .single();

  if (error || !updated) {
    throw new AppError("INTERNAL_ERROR", "Unable to update inventory item.", 500);
  }

  if (input.commercial && hasShopPermission(scoped.shopMemberRole, "SHOP_PROFILE_EDIT")) {
    await admin.from("shop_component_commercials").upsert({
      shop_component_id: shopComponentId,
      shop_id: scoped.shopId,
      purchase_price_paise: input.commercial.purchasePricePaise ?? null,
      internal_selling_price_paise: input.commercial.internalSellingPricePaise ?? null,
      target_margin_bps: input.commercial.targetMarginBps ?? null,
      supplier_note: input.commercial.supplierNote ?? null,
    });
  }

  await admin.from("audit_logs").insert({
    actor_user_id: context.userId,
    actor_role: context.role,
    action: "SHOP_INVENTORY_UPDATED",
    entity_type: "shop_components",
    entity_id: shopComponentId,
    before_state: {
      availability_status: existing.availability_status,
      stock_status: existing.stock_status,
      is_enabled: existing.is_enabled,
    },
    after_state: nextState,
  });

  const [view] = await hydrateShopInventoryRows(
    admin,
    [updated],
    hasShopPermission(scoped.shopMemberRole, "SHOP_PROFILE_EDIT"),
  );
  return view!;
}

export async function removeShopInventoryItem(
  context: AuthenticatedContext,
  shopComponentId: string,
  deps?: ShopInventoryDeps,
): Promise<{ deactivated: true; id: string }> {
  const scoped = assertShopPermission(context, "SHOP_INVENTORY_MANAGE");
  const admin = getAdmin(deps);

  const { data: existing } = await admin
    .from("shop_components")
    .select("id")
    .eq("id", shopComponentId)
    .eq("shop_id", scoped.shopId)
    .maybeSingle();

  if (!existing) {
    throw new AppError("NOT_FOUND", "Inventory item not found in your shop.", 404);
  }

  await admin
    .from("shop_components")
    .update({ is_enabled: false, availability_status: "TEMPORARILY_UNAVAILABLE" })
    .eq("id", shopComponentId)
    .eq("shop_id", scoped.shopId);

  await admin.from("audit_logs").insert({
    actor_user_id: context.userId,
    actor_role: context.role,
    action: "SHOP_INVENTORY_DEACTIVATED",
    entity_type: "shop_components",
    entity_id: shopComponentId,
  });

  return { deactivated: true, id: shopComponentId };
}
