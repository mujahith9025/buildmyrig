import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { isSupabaseConfigured } from "@/lib/env";
import { resolvePublicBucketObjectUrl } from "@/lib/storage/image-validation";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { STORAGE_BUCKETS } from "@/lib/supabase/storage";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import type {
  ComponentCategoryRow,
  ComponentImageRow,
  ComponentRow,
  Database,
  ShopItemAvailability,
  ShopStockStatus,
} from "@/types/database.types";

export interface CustomerShopComponentDto {
  componentId: string;
  slug: string;
  skuCode: string;
  brand: string;
  modelName: string;
  shortSpecSummary: string | null;
  category: { id: string; slug: string; name: string };
  socket: string | null;
  ddrGeneration: string | null;
  formFactor: string | null;
  tdpWatts: number | null;
  wattageRating: number | null;
  lengthMm: number | null;
  heightMm: number | null;
  specs: Record<string, unknown>;
  primaryImageUrl: string | null;
  availabilityStatus: ShopItemAvailability;
  stockStatus: ShopStockStatus;
  updatedAt: string;
}

export interface CustomerShopAvailabilityResponse {
  configured: boolean;
  shop: { id: string; slug: string; name: string };
  items: CustomerShopComponentDto[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

/**
 * Customer-facing shop inventory query.
 * Strictly strips all commercial fields, internal notes, and shop SKUs, and never returns
 * unavailable items labeled as available.
 */
export async function listShopAvailableComponents(
  shopSlug: string,
  filter: {
    category?: string;
    brand?: string;
    socket?: string;
    ddr?: string;
    formFactor?: string;
    q?: string;
    includeOutOfStock?: boolean;
    page?: number;
    pageSize?: number;
  } = {},
  deps?: { supabase?: SupabaseClient<Database> | null },
): Promise<CustomerShopAvailabilityResponse | null> {
  const page = filter.page ?? 1;
  const pageSize = filter.pageSize ?? 18;

  if (!deps?.supabase && !isSupabaseConfigured()) {
    return null;
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    return null;
  }

  const { data: shop } = await supabase
    .from("shops")
    .select("id, slug, name")
    .eq("slug", shopSlug)
    .eq("approval_status", "APPROVED")
    .eq("is_active", true)
    .is("deleted_at", null)
    .maybeSingle();

  if (!shop) {
    throw new AppError("NOT_FOUND", "Shop not found or currently unavailable.", 404);
  }

  const allowedStates: ShopItemAvailability[] = filter.includeOutOfStock
    ? ["AVAILABLE", "LIMITED", "OUT_OF_STOCK"]
    : ["AVAILABLE", "LIMITED"];

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const [scRes, catRes] = await Promise.all([
    supabase
      .from("shop_components")
      .select("component_id, availability_status, stock_status, updated_at", { count: "exact" })
      .eq("shop_id", shop.id)
      .eq("is_enabled", true)
      .eq("approval_status", "APPROVED")
      .in("availability_status", allowedStates)
      .order("updated_at", { ascending: false })
      .range(from, to),
    supabase.from("component_categories").select("id, slug, name").eq("is_active", true),
  ]);

  if (scRes.error || !scRes.data) {
    return assertCustomerPricePrivacy({
      configured: true,
      shop,
      items: [],
      pagination: { page, pageSize, total: 0, totalPages: 1 },
    });
  }

  const scRows = scRes.data;
  const compIds = scRows.map((r) => r.component_id);

  const [compRes, imgRes] = await Promise.all([
    compIds.length > 0
      ? supabase
          .from("components")
          .select("*")
          .in("id", compIds)
          .eq("approval_status", "APPROVED")
          .eq("is_active", true)
          .is("deleted_at", null)
      : Promise.resolve({ data: [] as ComponentRow[], error: null }),
    compIds.length > 0
      ? supabase.from("component_images").select("*").in("component_id", compIds)
      : Promise.resolve({ data: [] as ComponentImageRow[], error: null }),
  ]);

  const catMap = new Map<string, Pick<ComponentCategoryRow, "id" | "slug" | "name">>(
    (catRes.data ?? []).map((c) => [c.id, c]),
  );
  const compMap = new Map((compRes.data ?? []).map((c) => [c.id, c]));

  const primaryImages = new Map<string, string | null>();
  const groupedImgs = new Map<string, ComponentImageRow[]>();
  for (const img of imgRes.data ?? []) {
    const arr = groupedImgs.get(img.component_id) ?? [];
    arr.push(img);
    groupedImgs.set(img.component_id, arr);
  }
  for (const [cid, list] of groupedImgs.entries()) {
    const primary = [...list].sort(
      (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.display_order - b.display_order,
    )[0];
    primaryImages.set(
      cid,
      resolvePublicBucketObjectUrl(STORAGE_BUCKETS.COMPONENT_IMAGES, primary?.storage_path),
    );
  }

  const qLower = filter.q?.trim().toLowerCase();
  const brandLower = filter.brand?.trim().toLowerCase();

  const items: CustomerShopComponentDto[] = [];
  for (const sc of scRows) {
    const comp = compMap.get(sc.component_id);
    if (!comp) continue;
    const cat = catMap.get(comp.category_id);
    if (!cat) continue;

    if (filter.category && cat.slug !== filter.category) continue;
    if (brandLower && !comp.brand.toLowerCase().includes(brandLower)) continue;
    if (filter.socket && comp.socket !== filter.socket) continue;
    if (filter.ddr && comp.ddr_generation !== filter.ddr) continue;
    if (filter.formFactor && comp.form_factor !== filter.formFactor) continue;
    if (qLower) {
      const hay =
        `${comp.brand} ${comp.model_name} ${comp.sku_code} ${comp.short_spec_summary ?? ""}`.toLowerCase();
      if (!hay.includes(qLower)) continue;
    }

    items.push({
      componentId: comp.id,
      slug: comp.slug,
      skuCode: comp.sku_code,
      brand: comp.brand,
      modelName: comp.model_name,
      shortSpecSummary: comp.short_spec_summary,
      category: cat,
      socket: comp.socket,
      ddrGeneration: comp.ddr_generation,
      formFactor: comp.form_factor,
      tdpWatts: comp.tdp_watts,
      wattageRating: comp.wattage_rating,
      lengthMm: comp.length_mm,
      heightMm: comp.height_mm,
      specs: comp.specs ?? {},
      primaryImageUrl: primaryImages.get(comp.id) ?? null,
      availabilityStatus: sc.availability_status,
      stockStatus: sc.stock_status,
      updatedAt: sc.updated_at,
    });
  }

  const total = scRes.count ?? items.length;
  return assertCustomerPricePrivacy({
    configured: true,
    shop,
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
}
