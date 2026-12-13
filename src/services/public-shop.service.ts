import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/env";
import { resolveShopAssetPublicUrl } from "@/lib/storage/shop-media";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import { getPublicShopRatingStatsMap } from "@/services/review.service";
import type { BusinessHoursMap, Database } from "@/types/database.types";

export interface PublicShopRatingBadge {
  averageRating: number | null;
  publishedReviewCount: number;
}

export interface PublicShopCardDto {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  contactPhone: string;
  city: string;
  state: string;
  serviceAreas: string[];
  fulfillmentModes: string[];
  availablePartsCount: number;
  stockedCategoriesCount: number;
  ratingSummary?: PublicShopRatingBadge;
}

export interface PublicShopCategoryAvailability {
  id: string;
  slug: string;
  name: string;
  availableCount: number;
}

export interface PublicShopDetailDto extends PublicShopCardDto {
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  whatsappLink: string;
  addressLine1: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  businessHours: BusinessHoursMap;
  whatsappGreeting: string | null;
  categoryBreakdown: PublicShopCategoryAvailability[];
}

export interface PublicShopListResult {
  configured: boolean;
  shops: PublicShopCardDto[];
  availableCities: string[];
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
}

export function buildShopWhatsAppChatUrl(whatsappNumber: string, shopName: string): string {
  const digits = whatsappNumber.replace(/[^\d]/g, "");
  const message = encodeURIComponent(
    `Hello ${shopName}, I found your store on BuildMyRig and would like to enquire about a custom PC build.`,
  );
  return `https://wa.me/${digits}?text=${message}`;
}

async function loadPublicShopStockCounts(
  supabase: SupabaseClient<Database>,
  shopIds: string[],
): Promise<Map<string, { partsCount: number; categoryIds: Set<string> }>> {
  const stats = new Map<string, { partsCount: number; categoryIds: Set<string> }>();
  if (shopIds.length === 0) {
    return stats;
  }

  try {
    const { data: stockRows, error } = await supabase
      .from("shop_components")
      .select("shop_id, component_id")
      .in("shop_id", shopIds)
      .eq("is_enabled", true)
      .eq("approval_status", "APPROVED")
      .in("availability_status", ["AVAILABLE", "LIMITED"]);

    if (error || !stockRows || stockRows.length === 0) {
      return stats;
    }

    const componentIds = Array.from(new Set(stockRows.map((r) => r.component_id)));
    const { data: compRows } = await supabase
      .from("components")
      .select("id, category_id")
      .in("id", componentIds)
      .eq("approval_status", "APPROVED")
      .eq("is_active", true)
      .is("deleted_at", null);

    const compCatMap = new Map<string, string>();
    for (const c of compRows ?? []) {
      compCatMap.set(c.id, c.category_id);
    }

    for (const row of stockRows) {
      const catId = compCatMap.get(row.component_id);
      if (!catId) continue;
      const entry = stats.get(row.shop_id) ?? { partsCount: 0, categoryIds: new Set<string>() };
      entry.partsCount += 1;
      entry.categoryIds.add(catId);
      stats.set(row.shop_id, entry);
    }
  } catch {
    // Stock aggregation degrades safely when shop_components table is unavailable
  }

  return stats;
}

export async function listPublicApprovedShops(
  filter: {
    q?: string;
    city?: string;
    fulfillment?: string;
    sort?: "name_asc" | "name_desc" | "most_stocked" | "newest";
    page?: number;
    pageSize?: number;
  } = {},
  deps?: { supabase?: SupabaseClient<Database> | null },
): Promise<PublicShopListResult> {
  const page = filter.page ?? 1;
  const pageSize = filter.pageSize ?? 12;

  if (!deps?.supabase && !isSupabaseConfigured()) {
    return {
      configured: false,
      shops: [],
      availableCities: [],
      pagination: { page, pageSize, totalCount: 0, totalPages: 1 },
    };
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    return {
      configured: false,
      shops: [],
      availableCities: [],
      pagination: { page, pageSize, totalCount: 0, totalPages: 1 },
    };
  }

  const { data, error } = await supabase
    .from("shops")
    .select(
      "id, slug, name, description, logo_path, banner_path, contact_phone, city, state, service_areas, fulfillment_modes, created_at",
    )
    .eq("approval_status", "APPROVED")
    .eq("is_active", true)
    .is("deleted_at", null)
    .order("name", { ascending: true });

  if (error || !data) {
    return {
      configured: true,
      shops: [],
      availableCities: [],
      pagination: { page, pageSize, totalCount: 0, totalPages: 1 },
    };
  }

  const availableCities = Array.from(
    new Set(data.map((row) => row.city).filter((c): c is string => Boolean(c && c.trim()))),
  ).sort((a, b) => a.localeCompare(b));

  const qLower = filter.q?.trim().toLowerCase();
  const cityLower = filter.city?.trim().toLowerCase();
  const fulfillmentFilter =
    filter.fulfillment && filter.fulfillment !== "ALL" ? filter.fulfillment : null;

  const filtered = data.filter((row) => {
    if (qLower) {
      const hay =
        `${row.name} ${row.city} ${row.state} ${row.description ?? ""} ${(row.service_areas ?? []).join(" ")}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    if (cityLower) {
      const cityMatch = row.city.toLowerCase().includes(cityLower);
      const areaMatch = (row.service_areas ?? []).some((area) =>
        area.toLowerCase().includes(cityLower),
      );
      if (!cityMatch && !areaMatch) return false;
    }
    if (fulfillmentFilter && !(row.fulfillment_modes ?? []).includes(fulfillmentFilter)) {
      return false;
    }
    return true;
  });

  const shopIds = filtered.map((row) => row.id);
  const [stockCounts, ratingStats] = await Promise.all([
    loadPublicShopStockCounts(supabase, shopIds),
    getPublicShopRatingStatsMap(supabase, shopIds),
  ]);

  const mapped: Array<PublicShopCardDto & { createdAtSort: string }> = filtered.map((row) => {
    const counts = stockCounts.get(row.id);
    const rating = ratingStats.get(row.id) ?? {
      averageRating: null,
      publishedReviewCount: 0,
    };
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      logoUrl: resolveShopAssetPublicUrl(row.logo_path),
      bannerUrl: resolveShopAssetPublicUrl(row.banner_path),
      contactPhone: row.contact_phone ?? "",
      city: row.city,
      state: row.state,
      serviceAreas: row.service_areas ?? [],
      fulfillmentModes: row.fulfillment_modes ?? [],
      availablePartsCount: counts?.partsCount ?? 0,
      stockedCategoriesCount: counts?.categoryIds.size ?? 0,
      ratingSummary: rating,
      createdAtSort: (row as { created_at?: string }).created_at ?? "",
    };
  });

  const sortMode = filter.sort ?? "name_asc";
  mapped.sort((a, b) => {
    if (sortMode === "name_desc") return b.name.localeCompare(a.name);
    if (sortMode === "most_stocked") {
      if (b.availablePartsCount !== a.availablePartsCount) {
        return b.availablePartsCount - a.availablePartsCount;
      }
      return a.name.localeCompare(b.name);
    }
    if (sortMode === "newest") {
      const cmp = b.createdAtSort.localeCompare(a.createdAtSort);
      return cmp !== 0 ? cmp : a.name.localeCompare(b.name);
    }
    return a.name.localeCompare(b.name);
  });

  const totalCount = mapped.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;

  const pageItems: PublicShopCardDto[] = mapped.slice(start, start + pageSize).map((entry) => ({
    id: entry.id,
    slug: entry.slug,
    name: entry.name,
    description: entry.description,
    logoUrl: entry.logoUrl,
    bannerUrl: entry.bannerUrl,
    contactPhone: entry.contactPhone,
    city: entry.city,
    state: entry.state,
    serviceAreas: entry.serviceAreas,
    fulfillmentModes: entry.fulfillmentModes,
    availablePartsCount: entry.availablePartsCount,
    stockedCategoriesCount: entry.stockedCategoriesCount,
    ratingSummary: entry.ratingSummary,
  }));

  return {
    configured: true,
    shops: assertCustomerPricePrivacy(pageItems),
    availableCities,
    pagination: {
      page: safePage,
      pageSize,
      totalCount,
      totalPages,
    },
  };
}

export async function getPublicShopBySlug(
  slug: string,
  deps?: { supabase?: SupabaseClient<Database> | null },
): Promise<PublicShopDetailDto | null> {
  if (!deps?.supabase && !isSupabaseConfigured()) {
    return null;
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from("shops")
    .select(
      "id, slug, name, description, logo_path, banner_path, contact_email, contact_phone, whatsapp_number, address_line1, city, state, pincode, latitude, longitude, service_areas, fulfillment_modes, business_hours, whatsapp_greeting",
    )
    .eq("slug", slug)
    .eq("approval_status", "APPROVED")
    .eq("is_active", true)
    .is("deleted_at", null)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  let availablePartsCount = 0;
  const categoryBreakdown: PublicShopCategoryAvailability[] = [];

  try {
    const { data: scRows } = await supabase
      .from("shop_components")
      .select("component_id")
      .eq("shop_id", data.id)
      .eq("is_enabled", true)
      .eq("approval_status", "APPROVED")
      .in("availability_status", ["AVAILABLE", "LIMITED"]);

    const compIds = Array.from(new Set((scRows ?? []).map((r) => r.component_id)));
    if (compIds.length > 0) {
      const [{ data: compRows }, { data: catRows }] = await Promise.all([
        supabase
          .from("components")
          .select("id, category_id")
          .in("id", compIds)
          .eq("approval_status", "APPROVED")
          .eq("is_active", true)
          .is("deleted_at", null),
        supabase.from("component_categories").select("id, slug, name").eq("is_active", true),
      ]);

      const catById = new Map((catRows ?? []).map((c) => [c.id, c]));
      const validCompToCat = new Map<string, string>();
      for (const comp of compRows ?? []) {
        validCompToCat.set(comp.id, comp.category_id);
      }

      const countsByCat = new Map<string, number>();
      for (const sc of scRows ?? []) {
        const catId = validCompToCat.get(sc.component_id);
        if (!catId) continue;
        availablePartsCount += 1;
        countsByCat.set(catId, (countsByCat.get(catId) ?? 0) + 1);
      }

      for (const [catId, count] of countsByCat.entries()) {
        const cat = catById.get(catId);
        if (cat) {
          categoryBreakdown.push({
            id: cat.id,
            slug: cat.slug,
            name: cat.name,
            availableCount: count,
          });
        }
      }
      categoryBreakdown.sort((a, b) => b.availableCount - a.availableCount);
    }
  } catch {
    // Gracefully fallback to empty category summary when inventory module is absent
  }

  const ratingMap = await getPublicShopRatingStatsMap(supabase, [data.id]);
  const ratingSummary = ratingMap.get(data.id) ?? {
    averageRating: null,
    publishedReviewCount: 0,
  };

  return assertCustomerPricePrivacy<PublicShopDetailDto>({
    id: data.id,
    slug: data.slug,
    name: data.name,
    description: data.description,
    logoUrl: resolveShopAssetPublicUrl(data.logo_path),
    bannerUrl: resolveShopAssetPublicUrl(data.banner_path),
    contactEmail: data.contact_email,
    contactPhone: data.contact_phone,
    whatsappNumber: data.whatsapp_number,
    whatsappLink: buildShopWhatsAppChatUrl(data.whatsapp_number, data.name),
    addressLine1: data.address_line1,
    city: data.city,
    state: data.state,
    pincode: data.pincode,
    latitude: data.latitude,
    longitude: data.longitude,
    serviceAreas: data.service_areas ?? [],
    fulfillmentModes: data.fulfillment_modes ?? [],
    businessHours: data.business_hours ?? {},
    whatsappGreeting: data.whatsapp_greeting,
    availablePartsCount,
    stockedCategoriesCount: categoryBreakdown.length,
    categoryBreakdown,
    ratingSummary,
  });
}
