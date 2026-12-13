import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { AppError } from "@/lib/api/errors";
import { isSupabaseConfigured } from "@/lib/env";
import {
  SHOP_SELECTION_COOKIE,
  parseShopSelectionCookie,
  type PersistedShopSelectionCookie,
} from "@/lib/shop-selection";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import { getPublicShopBySlug, type PublicShopDetailDto } from "@/services/public-shop.service";
import type { Database } from "@/types/database.types";

export interface DroppedBuildComponentInfo {
  componentId: string;
  brand: string;
  modelName: string;
  skuCode: string;
  reason: "UNAVAILABLE_AT_SHOP" | "OUT_OF_STOCK" | "INACTIVE_MASTER_PART";
}

export interface ShopInventoryRevalidationResult {
  checkedCount: number;
  retainedComponentIds: string[];
  droppedComponents: DroppedBuildComponentInfo[];
}

export interface ShopSelectionResponseDto {
  configured: boolean;
  selectedShop: PublicShopDetailDto | null;
  clearedReason: "SHOP_UNAVAILABLE" | null;
  switchedFromSlug: string | null;
  revalidation: ShopInventoryRevalidationResult | null;
  cookiePayload: PersistedShopSelectionCookie | null;
}

/**
 * Revalidates carried-over customer component selections against the newly chosen shop's
 * live availability. Incompatible / unstocked items are explicitly surfaced and dropped so
 * components from a previous shop are never silently retained.
 */
export async function revalidateBuildComponentsAtShop(
  supabase: SupabaseClient<Database>,
  shopId: string,
  componentIds: string[],
): Promise<ShopInventoryRevalidationResult> {
  const uniqueIds = Array.from(new Set(componentIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    return { checkedCount: 0, retainedComponentIds: [], droppedComponents: [] };
  }

  const [{ data: stockRows }, { data: compRows }] = await Promise.all([
    supabase
      .from("shop_components")
      .select("component_id, availability_status, is_enabled, approval_status")
      .eq("shop_id", shopId)
      .in("component_id", uniqueIds),
    supabase
      .from("components")
      .select("id, brand, model_name, sku_code, approval_status, is_active, deleted_at")
      .in("id", uniqueIds),
  ]);

  const stockByComp = new Map((stockRows ?? []).map((r) => [r.component_id, r]));
  const compById = new Map((compRows ?? []).map((c) => [c.id, c]));

  const retainedComponentIds: string[] = [];
  const droppedComponents: DroppedBuildComponentInfo[] = [];

  for (const componentId of uniqueIds) {
    const master = compById.get(componentId);
    const stock = stockByComp.get(componentId);

    if (
      !master ||
      master.approval_status !== "APPROVED" ||
      !master.is_active ||
      master.deleted_at !== null
    ) {
      droppedComponents.push({
        componentId,
        brand: master?.brand ?? "Unknown",
        modelName: master?.model_name ?? "Archived Component",
        skuCode: master?.sku_code ?? componentId.slice(0, 8),
        reason: "INACTIVE_MASTER_PART",
      });
      continue;
    }

    const isStockAvailable =
      Boolean(stock) &&
      stock!.is_enabled &&
      stock!.approval_status === "APPROVED" &&
      (stock!.availability_status === "AVAILABLE" || stock!.availability_status === "LIMITED");

    if (!isStockAvailable) {
      droppedComponents.push({
        componentId,
        brand: master.brand,
        modelName: master.model_name,
        skuCode: master.sku_code,
        reason:
          stock?.availability_status === "OUT_OF_STOCK" ? "OUT_OF_STOCK" : "UNAVAILABLE_AT_SHOP",
      });
      continue;
    }

    retainedComponentIds.push(componentId);
  }

  return assertCustomerPricePrivacy({
    checkedCount: uniqueIds.length,
    retainedComponentIds,
    droppedComponents,
  });
}

async function readSelectionCookieFromNext(): Promise<PersistedShopSelectionCookie | null> {
  try {
    const store = await cookies();
    return parseShopSelectionCookie(store.get(SHOP_SELECTION_COOKIE)?.value);
  } catch {
    return null;
  }
}

export async function selectShopForBuild(
  input: { shopSlug: string; currentComponentIds?: string[] },
  deps?: {
    supabase?: SupabaseClient<Database> | null;
    rawCookie?: string | null;
  },
): Promise<ShopSelectionResponseDto> {
  if (!deps?.supabase && !isSupabaseConfigured()) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Selecting a shop requires active Supabase database configuration.",
      503,
    );
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Selecting a shop requires active Supabase database configuration.",
      503,
    );
  }

  const shop = await getPublicShopBySlug(input.shopSlug, { supabase });
  if (!shop) {
    throw new AppError(
      "NOT_FOUND",
      "Selected shop does not exist or is not currently approved for PC building.",
      404,
    );
  }

  const existingCookie =
    deps?.rawCookie !== undefined
      ? parseShopSelectionCookie(deps.rawCookie)
      : await readSelectionCookieFromNext();

  const componentsToValidate =
    input.currentComponentIds && input.currentComponentIds.length > 0
      ? input.currentComponentIds
      : (existingCookie?.draftComponentIds ?? []);

  const revalidation = await revalidateBuildComponentsAtShop(
    supabase,
    shop.id,
    componentsToValidate,
  );

  const switchedFromSlug =
    existingCookie && existingCookie.shopSlug !== shop.slug ? existingCookie.shopSlug : null;

  const cookiePayload: PersistedShopSelectionCookie = {
    shopId: shop.id,
    shopSlug: shop.slug,
    draftComponentIds: revalidation.retainedComponentIds,
    selectedAt: new Date().toISOString(),
  };

  return assertCustomerPricePrivacy({
    configured: true,
    selectedShop: shop,
    clearedReason: null,
    switchedFromSlug,
    revalidation,
    cookiePayload,
  });
}

export async function getPersistedShopSelection(deps?: {
  supabase?: SupabaseClient<Database> | null;
  rawCookie?: string | null;
  requestedShopSlug?: string | null;
}): Promise<ShopSelectionResponseDto> {
  const existingCookie =
    deps?.rawCookie !== undefined
      ? parseShopSelectionCookie(deps.rawCookie)
      : await readSelectionCookieFromNext();

  const targetSlug = deps?.requestedShopSlug?.trim() || existingCookie?.shopSlug || null;

  if (!deps?.supabase && !isSupabaseConfigured()) {
    return {
      configured: false,
      selectedShop: null,
      clearedReason: null,
      switchedFromSlug: null,
      revalidation: null,
      cookiePayload: existingCookie,
    };
  }

  if (!targetSlug) {
    return {
      configured: true,
      selectedShop: null,
      clearedReason: null,
      switchedFromSlug: null,
      revalidation: null,
      cookiePayload: null,
    };
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    return {
      configured: false,
      selectedShop: null,
      clearedReason: null,
      switchedFromSlug: null,
      revalidation: null,
      cookiePayload: existingCookie,
    };
  }

  const shop = await getPublicShopBySlug(targetSlug, { supabase });
  if (!shop) {
    return {
      configured: true,
      selectedShop: null,
      clearedReason: "SHOP_UNAVAILABLE",
      switchedFromSlug: null,
      revalidation: null,
      cookiePayload: null,
    };
  }

  const draftIds = existingCookie?.draftComponentIds ?? [];
  const revalidation = await revalidateBuildComponentsAtShop(supabase, shop.id, draftIds);
  const switchedFromSlug =
    existingCookie && existingCookie.shopSlug !== shop.slug ? existingCookie.shopSlug : null;

  const cookiePayload: PersistedShopSelectionCookie = {
    shopId: shop.id,
    shopSlug: shop.slug,
    draftComponentIds: revalidation.retainedComponentIds,
    selectedAt: existingCookie?.selectedAt ?? new Date().toISOString(),
  };

  return assertCustomerPricePrivacy({
    configured: true,
    selectedShop: shop,
    clearedReason: null,
    switchedFromSlug,
    revalidation,
    cookiePayload,
  });
}

export interface ValidateComponentSelectionResult {
  valid: boolean;
  componentId: string;
  shopSlug: string | null;
  availabilityStatus: string;
  draftComponentIds: string[];
  cookiePayload: PersistedShopSelectionCookie | null;
}

/**
 * Validates that a master component is published/approved and, when a shop is active,
 * is explicitly stocked (`AVAILABLE` or `LIMITED`) before allowing addition to a customer's build.
 */
export async function validateAndAttachComponentToBuild(
  input: { componentId: string; shopSlug?: string },
  deps?: {
    supabase?: SupabaseClient<Database> | null;
    rawCookie?: string | null;
  },
): Promise<ValidateComponentSelectionResult> {
  if (!deps?.supabase && !isSupabaseConfigured()) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Component selection validation requires active Supabase configuration.",
      503,
    );
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Component selection validation requires active Supabase configuration.",
      503,
    );
  }

  const existingCookie =
    deps?.rawCookie !== undefined
      ? parseShopSelectionCookie(deps.rawCookie)
      : await readSelectionCookieFromNext();

  const { data: comp } = await supabase
    .from("components")
    .select("id, brand, model_name, approval_status, is_active, deleted_at")
    .eq("id", input.componentId)
    .maybeSingle();

  if (!comp || comp.approval_status !== "APPROVED" || !comp.is_active || comp.deleted_at !== null) {
    throw new AppError(
      "NOT_FOUND",
      "Requested component is not published in the approved catalogue.",
      404,
    );
  }

  const targetShopSlug = input.shopSlug?.trim() || existingCookie?.shopSlug || null;
  if (!targetShopSlug) {
    throw new AppError(
      "BAD_REQUEST",
      "Please select an approved computer shop before adding components to your build.",
      400,
      { reason: "SHOP_REQUIRED" },
    );
  }

  const shop = await getPublicShopBySlug(targetShopSlug, { supabase });
  if (!shop) {
    throw new AppError("NOT_FOUND", "Selected shop is not active or approved on BuildMyRig.", 404);
  }

  const revalidation = await revalidateBuildComponentsAtShop(supabase, shop.id, [
    ...(existingCookie?.shopId === shop.id ? (existingCookie.draftComponentIds ?? []) : []),
    comp.id,
  ]);

  if (!revalidation.retainedComponentIds.includes(comp.id)) {
    const dropped = revalidation.droppedComponents.find((d) => d.componentId === comp.id);
    const reason = dropped?.reason ?? "UNAVAILABLE_AT_SHOP";
    const message =
      reason === "OUT_OF_STOCK"
        ? `${comp.brand} ${comp.model_name} is currently out of stock at ${shop.name}.`
        : `${comp.brand} ${comp.model_name} is not stocked or available at ${shop.name}.`;
    throw new AppError("CONFLICT", message, 409, { reason });
  }

  const cookiePayload: PersistedShopSelectionCookie = {
    shopId: shop.id,
    shopSlug: shop.slug,
    draftComponentIds: revalidation.retainedComponentIds,
    selectedAt: existingCookie?.selectedAt ?? new Date().toISOString(),
  };

  return assertCustomerPricePrivacy({
    valid: true,
    componentId: comp.id,
    shopSlug: shop.slug,
    availabilityStatus: "AVAILABLE",
    draftComponentIds: cookiePayload.draftComponentIds,
    cookiePayload,
  });
}
