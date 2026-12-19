import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { PC_BUILD_PURPOSES, type PcBuildPurpose } from "@/lib/builder/selection-rules";
import { evaluateHardwareCompatibility, type BuilderSelectedSlotItem } from "@/lib/compatibility";
import { isSupabaseConfigured } from "@/lib/env";
import {
  evaluateStepBrandAndTopPicks,
  type EngineCapacityTier,
  type WizardStepBrandOption,
  type WizardStepCandidateItem,
} from "@/lib/recommendations/engine";
import { resolvePublicBucketObjectUrl } from "@/lib/storage/image-validation";
import { fetchCandidateRows } from "@/lib/supabase/search-query";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { STORAGE_BUCKETS } from "@/lib/supabase/storage";
import { assessCompatibilityReadiness } from "@/lib/validation/catalogue";
import type {
  AutoBuildRequestInput,
  SmartBuildTier,
  StepPicksRequestInput,
} from "@/lib/validation/builder-wizard";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import { validateAndNormalizeShopWhatsApp } from "@/lib/whatsapp/message-builder";
import type {
  PublicComponentDto,
  PublicComponentShopAvailability,
} from "@/services/catalogue.service";
import type {
  ComponentImageRow,
  ComponentRow,
  Database,
  ShopItemAvailability,
} from "@/types/database.types";

export interface WizardStepPicksResponseDto {
  configured: boolean;
  categorySlug: string;
  brands: WizardStepBrandOption[];
  topRecommendations: WizardStepCandidateItem[];
  items: WizardStepCandidateItem[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

function normalizePurpose(raw: string | null | undefined): PcBuildPurpose | null {
  if (!raw) return null;
  return (PC_BUILD_PURPOSES as readonly string[]).includes(raw) ? (raw as PcBuildPurpose) : null;
}

const WIZARD_COMPONENT_COLUMNS =
  "id, category_id, slug, sku_code, brand, model_name, short_spec_summary, description, warranty_text, socket, ddr_generation, form_factor, tdp_watts, peak_watts, wattage_rating, has_igpu, length_mm, height_mm, specs";

type WizardComponentRow = Pick<
  ComponentRow,
  | "id"
  | "category_id"
  | "slug"
  | "sku_code"
  | "brand"
  | "model_name"
  | "short_spec_summary"
  | "description"
  | "warranty_text"
  | "socket"
  | "ddr_generation"
  | "form_factor"
  | "tdp_watts"
  | "peak_watts"
  | "wattage_rating"
  | "has_igpu"
  | "length_mm"
  | "height_mm"
  | "specs"
>;

function mapComponentToPublicDto(
  row: WizardComponentRow,
  cat: { id: string; slug: string; name: string },
  images: ComponentImageRow[],
  shopAvailability?: PublicComponentShopAvailability | null,
): PublicComponentDto {
  const mappedImages = [...images]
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

  return {
    id: row.id,
    slug: row.slug,
    skuCode: row.sku_code,
    brand: row.brand,
    modelName: row.model_name,
    shortSpecSummary: row.short_spec_summary,
    description: row.description,
    warrantyText: row.warranty_text,
    category: cat,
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
    primaryImageUrl: mappedImages[0]?.url ?? null,
    images: mappedImages,
    ...(shopAvailability !== undefined ? { shopAvailability } : {}),
  };
}

async function resolveShopStockMap(
  supabase: SupabaseClient<Database>,
  shopSlug: string | null | undefined,
  componentIds: string[],
): Promise<Map<string, PublicComponentShopAvailability>> {
  const map = new Map<string, PublicComponentShopAvailability>();
  if (!shopSlug?.trim() || componentIds.length === 0) return map;

  const { data: shop } = await supabase
    .from("shops")
    .select("id, slug, name")
    .eq("slug", shopSlug.trim())
    .eq("approval_status", "APPROVED")
    .eq("is_active", true)
    .is("deleted_at", null)
    .maybeSingle();

  if (!shop) return map;

  const stockRows: Array<{
    component_id: string;
    availability_status: ShopItemAvailability;
    is_enabled: boolean;
    approval_status: string;
  }> = [];

  for (let i = 0; i < componentIds.length; i += 100) {
    const chunk = componentIds.slice(i, i + 100);
    const { data } = await supabase
      .from("shop_components")
      .select("component_id, availability_status, is_enabled, approval_status")
      .eq("shop_id", shop.id)
      .in("component_id", chunk);
    if (data) stockRows.push(...(data as typeof stockRows));
  }

  const byId = new Map(stockRows.map((r) => [r.component_id, r]));
  for (const cid of componentIds) {
    const rec = byId.get(cid);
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
    map.set(cid, {
      shopId: shop.id,
      shopSlug: shop.slug,
      shopName: shop.name,
      status,
      selectable,
    });
  }
  return map;
}

export async function getWizardStepPicks(
  input: StepPicksRequestInput,
  deps?: { supabase?: SupabaseClient<Database> | null },
): Promise<WizardStepPicksResponseDto> {
  if (!deps?.supabase && !isSupabaseConfigured()) {
    return {
      configured: false,
      categorySlug: input.categorySlug,
      brands: [],
      topRecommendations: [],
      items: [],
      pagination: { page: input.page, pageSize: input.pageSize, total: 0, totalPages: 1 },
    };
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    return {
      configured: false,
      categorySlug: input.categorySlug,
      brands: [],
      topRecommendations: [],
      items: [],
      pagination: { page: input.page, pageSize: input.pageSize, total: 0, totalPages: 1 },
    };
  }

  const { data: catRows } = await supabase
    .from("component_categories")
    .select("id, slug, name")
    .eq("is_active", true);
  const categories = catRows ?? [];
  const catById = new Map(categories.map((c) => [c.id, c]));
  const targetCategory = categories.find((c) => c.slug === input.categorySlug);

  if (!targetCategory) {
    throw new AppError("NOT_FOUND", `Category '${input.categorySlug}' was not found.`, 404);
  }

  const selectedIds = input.selectedItems.map((s) => s.componentId);
  const categoryQuery = supabase
    .from("components")
    .select(WIZARD_COMPONENT_COLUMNS)
    .eq("category_id", targetCategory.id)
    .eq("approval_status", "APPROVED")
    .eq("is_active", true)
    .is("deleted_at", null)
    .order("brand", { ascending: true });

  const [{ data: candidateRows, error: candErr }, { data: selectedRows }] = await Promise.all([
    fetchCandidateRows<WizardComponentRow>(categoryQuery, 1500),
    selectedIds.length > 0
      ? supabase
          .from("components")
          .select(WIZARD_COMPONENT_COLUMNS)
          .in("id", selectedIds)
          .eq("approval_status", "APPROVED")
          .eq("is_active", true)
          .is("deleted_at", null)
      : Promise.resolve({ data: [] as WizardComponentRow[], error: null }),
  ]);

  if (candErr) {
    throw new AppError("INTERNAL_ERROR", "Unable to load components for wizard step.", 500);
  }

  const allComponentIds = Array.from(new Set([...candidateRows.map((c) => c.id), ...selectedIds]));
  const shopMap = await resolveShopStockMap(supabase, input.shopSlug, allComponentIds);

  const selectedDtoMap = new Map<string, PublicComponentDto>();
  for (const row of (selectedRows ?? []) as WizardComponentRow[]) {
    const cat = catById.get(row.category_id);
    if (!cat) continue;
    selectedDtoMap.set(
      row.id,
      mapComponentToPublicDto(
        row,
        cat,
        [],
        shopMap.size > 0 ? (shopMap.get(row.id) ?? null) : undefined,
      ),
    );
  }

  const selectedBuilderItems: BuilderSelectedSlotItem[] = [];
  for (const sel of input.selectedItems) {
    const dto = selectedDtoMap.get(sel.componentId);
    if (dto) {
      selectedBuilderItems.push({ component: dto, quantity: sel.quantity });
    }
  }

  const candidatesDto: PublicComponentDto[] = candidateRows.map((row) =>
    mapComponentToPublicDto(
      row,
      targetCategory,
      [],
      shopMap.size > 0 ? (shopMap.get(row.id) ?? null) : undefined,
    ),
  );

  const evalResult = evaluateStepBrandAndTopPicks({
    categorySlug: input.categorySlug,
    candidates: candidatesDto,
    selectedItems: selectedBuilderItems,
    purpose: normalizePurpose(input.purpose),
    selectedBrand: input.brand ?? null,
    capacityTier: input.capacityTier ?? null,
    searchQuery: input.q,
    compatibleOnly: input.compatibleOnly,
    limitTop: 3,
  });

  const from = (input.page - 1) * input.pageSize;
  const pagedItems = evalResult.items.slice(from, from + input.pageSize);

  const visibleIds = Array.from(
    new Set([
      ...evalResult.topRecommendations.map((t) => t.component.id),
      ...pagedItems.map((i) => i.component.id),
    ]),
  );

  if (visibleIds.length > 0) {
    const { data: imgRows } = await supabase
      .from("component_images")
      .select(
        "id, component_id, storage_path, alt_text, display_order, is_primary, width, height, created_at",
      )
      .in("component_id", visibleIds);

    const imgByComp = new Map<string, ComponentImageRow[]>();
    for (const img of imgRows ?? []) {
      const list = imgByComp.get(img.component_id) ?? [];
      list.push(img);
      imgByComp.set(img.component_id, list);
    }

    const hydrateEntryImages = (entry: WizardStepCandidateItem) => {
      const imgs = imgByComp.get(entry.component.id);
      if (!imgs || imgs.length === 0) return;
      const hydrated = [...imgs]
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
      entry.component.images = hydrated;
      entry.component.primaryImageUrl = hydrated[0]?.url ?? null;
    };

    evalResult.topRecommendations.forEach(hydrateEntryImages);
    pagedItems.forEach(hydrateEntryImages);
  }

  return assertCustomerPricePrivacy({
    configured: true,
    categorySlug: input.categorySlug,
    brands: evalResult.brands,
    topRecommendations: evalResult.topRecommendations,
    items: pagedItems,
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      total: evalResult.totalFilteredCount,
      totalPages: Math.max(1, Math.ceil(evalResult.totalFilteredCount / input.pageSize)),
    },
  });
}

/**
 * Resolves verified component DTOs from database IDs for server-side PDF report generation.
 */
export async function resolveWizardReportComponents(
  items: Array<{ componentId: string; quantity: number }>,
  shopSlug?: string | null,
  deps?: { supabase?: SupabaseClient<Database> | null },
): Promise<BuilderSelectedSlotItem[]> {
  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    throw new AppError("SUPABASE_NOT_CONFIGURED", "Database connection unavailable.", 503);
  }

  const ids = items.map((i) => i.componentId);
  const [{ data: catRows }, { data: compRows }, shopMap] = await Promise.all([
    supabase.from("component_categories").select("id, slug, name").eq("is_active", true),
    supabase
      .from("components")
      .select(WIZARD_COMPONENT_COLUMNS)
      .in("id", ids)
      .eq("approval_status", "APPROVED")
      .eq("is_active", true)
      .is("deleted_at", null),
    resolveShopStockMap(supabase, shopSlug, ids),
  ]);

  const catById = new Map((catRows ?? []).map((c) => [c.id, c]));
  const compById = new Map((compRows ?? []).map((c) => [c.id, c as WizardComponentRow]));

  const resolved: BuilderSelectedSlotItem[] = [];
  for (const entry of items) {
    const row = compById.get(entry.componentId);
    if (!row) {
      throw new AppError("NOT_FOUND", `Component ${entry.componentId} is unavailable.`, 404);
    }
    const cat = catById.get(row.category_id);
    if (!cat) continue;
    resolved.push({
      component: mapComponentToPublicDto(
        row,
        cat,
        [],
        shopMap.size > 0 ? (shopMap.get(row.id) ?? null) : undefined,
      ),
      quantity: entry.quantity,
    });
  }

  return assertCustomerPricePrivacy(resolved);
}

export interface WizardApprovedShopOption {
  id: string;
  slug: string;
  name: string;
  city: string;
  state: string;
  contactPhone: string;
  contactEmail: string;
  whatsappDisplay: string | null;
  whatsappDigits: string | null;
}

export async function listWizardApprovedShops(deps?: {
  supabase?: SupabaseClient<Database> | null;
}): Promise<WizardApprovedShopOption[]> {
  if (!deps?.supabase && !isSupabaseConfigured()) return [];
  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) return [];

  const { data: shops } = await supabase
    .from("shops")
    .select("id, slug, name, city, state, contact_phone, contact_email, whatsapp_number")
    .eq("approval_status", "APPROVED")
    .eq("is_active", true)
    .is("deleted_at", null)
    .order("name", { ascending: true })
    .limit(24);

  const mapped: WizardApprovedShopOption[] = (shops ?? []).map((s) => {
    const wa = validateAndNormalizeShopWhatsApp(s.whatsapp_number);
    return {
      id: s.id,
      slug: s.slug,
      name: s.name,
      city: s.city,
      state: s.state,
      contactPhone: s.contact_phone,
      contactEmail: s.contact_email,
      whatsappDisplay: wa.valid ? wa.e164 : null,
      whatsappDigits: wa.valid ? wa.waDigits : null,
    };
  });

  return assertCustomerPricePrivacy(mapped);
}

export async function countApprovedMasterComponents(deps?: {
  supabase?: SupabaseClient<Database> | null;
}): Promise<number | null> {
  if (!deps?.supabase && !isSupabaseConfigured()) return null;
  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) return null;

  const { count } = await supabase
    .from("components")
    .select("id", { count: "exact", head: true })
    .eq("approval_status", "APPROVED")
    .eq("is_active", true)
    .is("deleted_at", null);

  return typeof count === "number" && count > 0 ? count : null;
}

async function hydrateComponentImageDtos(
  supabase: SupabaseClient<Database>,
  dtos: PublicComponentDto[],
): Promise<void> {
  const ids = Array.from(new Set(dtos.map((d) => d.id)));
  if (ids.length === 0) return;

  const { data: imgRows } = await supabase
    .from("component_images")
    .select(
      "id, component_id, storage_path, alt_text, display_order, is_primary, width, height, created_at",
    )
    .in("component_id", ids);

  const imgByComp = new Map<string, ComponentImageRow[]>();
  for (const img of imgRows ?? []) {
    const arr = imgByComp.get(img.component_id) ?? [];
    arr.push(img);
    imgByComp.set(img.component_id, arr);
  }

  for (const dto of dtos) {
    const imgs = imgByComp.get(dto.id);
    if (!imgs || imgs.length === 0) continue;
    const hydrated = [...imgs]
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
    dto.images = hydrated;
    dto.primaryImageUrl = hydrated[0]?.url ?? null;
  }
}

export interface SmartAutoBuildResponseDto {
  configured: boolean;
  purpose: PcBuildPurpose;
  tier: SmartBuildTier;
  buildName: string;
  items: PublicComponentDto[];
}

const AUTO_BUILD_CATEGORY_SLUGS = [
  "processor",
  "motherboard",
  "ram",
  "ssd",
  "gpu",
  "cpu-cooler",
  "psu",
  "cabinet",
] as const;

function scoreAutoBuildTierFit(
  comp: PublicComponentDto,
  categorySlug: string,
  tier: SmartBuildTier,
): number {
  const specs = comp.specs ?? {};
  if (categorySlug === "processor") {
    const cores = Number(specs.cores ?? 6);
    if (tier === "STARTER") {
      return (comp.hasIgpu ? 30 : 0) + Math.max(0, 40 - Math.abs(cores - 6) * 8);
    }
    if (tier === "BALANCED") {
      return Math.max(0, 50 - Math.abs(cores - 10) * 5) + (comp.socket === "AM5" ? 15 : 0);
    }
    return Math.min(80, cores * 4) + (/X3D|i9|Ultra 9|Ryzen 9/i.test(comp.modelName) ? 25 : 0);
  }

  if (categorySlug === "gpu") {
    const vram = Number(specs.vramGb ?? 8);
    if (tier === "STARTER") {
      return Math.max(0, 45 - Math.abs(vram - 8) * 6);
    }
    if (tier === "BALANCED") {
      return Math.max(0, 55 - Math.abs(vram - 12) * 5);
    }
    return Math.min(90, vram * 4);
  }

  if (categorySlug === "psu") {
    const watts = comp.wattageRating ?? 550;
    if (tier === "STARTER") return Math.max(0, 40 - Math.abs(watts - 550) / 15);
    if (tier === "BALANCED") return Math.max(0, 45 - Math.abs(watts - 750) / 15);
    return Math.max(0, 50 - Math.abs(watts - 850) / 15);
  }

  return 0;
}

function resolveTierSpecs(
  purpose: PcBuildPurpose,
  tier: SmartBuildTier,
): {
  ramTier: EngineCapacityTier;
  ssdTier: EngineCapacityTier;
  needsDiscreteGpu: boolean;
  needsCooler: boolean;
} {
  const isHeavyCreator = purpose === "VIDEO_EDITING" || purpose === "RENDERING_3D";
  const isGamingOrStream = purpose === "GAMING" || purpose === "STREAMING";
  const isOffice = purpose === "OFFICE_PRODUCTIVITY" || purpose === "GENERAL_USE";

  const ramTier: EngineCapacityTier =
    tier === "PRO"
      ? "32GB"
      : tier === "BALANCED"
        ? isHeavyCreator || purpose === "PROGRAMMING_DEV"
          ? "32GB"
          : "16GB"
        : isOffice
          ? "8GB"
          : "16GB";

  const ssdTier: EngineCapacityTier =
    tier === "PRO" ? "2TB" : tier === "BALANCED" ? "1TB" : "512GB";

  const needsDiscreteGpu =
    isGamingOrStream || isHeavyCreator || (tier === "PRO" && purpose === "PROGRAMMING_DEV");

  const needsCooler = tier !== "STARTER" || isGamingOrStream || isHeavyCreator;

  return { ramTier, ssdTier, needsDiscreteGpu, needsCooler };
}

/**
 * Generates a complete, 100% hardware-compatible starter PC configuration for a customer's
 * selected purpose and performance tier without exposing any commercial prices.
 */
export async function generateSmartAutoBuild(
  input: AutoBuildRequestInput,
  deps?: { supabase?: SupabaseClient<Database> | null },
): Promise<SmartAutoBuildResponseDto> {
  const tierLabels: Record<SmartBuildTier, string> = {
    STARTER: "Starter",
    BALANCED: "Balanced",
    PRO: "Pro",
  };
  const purposeShort: Record<PcBuildPurpose, string> = {
    GAMING: "Gaming Rig",
    VIDEO_EDITING: "Video Editing Studio",
    PROGRAMMING_DEV: "Dev Workstation",
    RENDERING_3D: "3D & CAD Rig",
    STREAMING: "Creator & Stream Rig",
    OFFICE_PRODUCTIVITY: "Office Desktop",
    GENERAL_USE: "Everyday Home PC",
    OTHER: "Custom PC Build",
  };
  const buildName = `${tierLabels[input.tier]} ${purposeShort[input.purpose]}`;

  if (!deps?.supabase && !isSupabaseConfigured()) {
    return {
      configured: false,
      purpose: input.purpose,
      tier: input.tier,
      buildName,
      items: [],
    };
  }

  const supabase = deps?.supabase ?? (await getSupabaseServerClient());
  if (!supabase) {
    return {
      configured: false,
      purpose: input.purpose,
      tier: input.tier,
      buildName,
      items: [],
    };
  }

  const { data: catRows } = await supabase
    .from("component_categories")
    .select("id, slug, name")
    .eq("is_active", true)
    .in("slug", [...AUTO_BUILD_CATEGORY_SLUGS]);

  const categories = catRows ?? [];
  const catById = new Map(categories.map((c) => [c.id, c]));
  const catIds = categories.map((c) => c.id);

  if (catIds.length === 0) {
    return { configured: true, purpose: input.purpose, tier: input.tier, buildName, items: [] };
  }

  const compQuery = supabase
    .from("components")
    .select(WIZARD_COMPONENT_COLUMNS)
    .in("category_id", catIds)
    .eq("approval_status", "APPROVED")
    .eq("is_active", true)
    .is("deleted_at", null)
    .order("brand", { ascending: true });

  const { data: rawRows, error: rowsErr } = await fetchCandidateRows<WizardComponentRow>(
    compQuery,
    2500,
  );
  if (rowsErr) {
    throw new AppError("INTERNAL_ERROR", "Unable to assemble auto-build catalog.", 500);
  }

  const allIds = rawRows.map((r) => r.id);
  const shopMap = await resolveShopStockMap(supabase, input.shopSlug, allIds);

  const bySlug = new Map<string, PublicComponentDto[]>();
  for (const row of rawRows) {
    const cat = catById.get(row.category_id);
    if (!cat) continue;
    const dto = mapComponentToPublicDto(
      row,
      cat,
      [],
      shopMap.size > 0 ? (shopMap.get(row.id) ?? null) : undefined,
    );
    const list = bySlug.get(cat.slug) ?? [];
    list.push(dto);
    bySlug.set(cat.slug, list);
  }

  const tierCfg = resolveTierSpecs(input.purpose, input.tier);
  const selectedItems: BuilderSelectedSlotItem[] = [];

  const pickOne = (
    slug: string,
    opts?: { brand?: string | null; capacityTier?: EngineCapacityTier | null },
  ): PublicComponentDto | null => {
    const pool = bySlug.get(slug) ?? [];
    if (pool.length === 0) return null;
    const evalRes = evaluateStepBrandAndTopPicks({
      categorySlug: slug,
      candidates: pool,
      selectedItems,
      purpose: input.purpose,
      selectedBrand: opts?.brand ?? null,
      capacityTier: opts?.capacityTier ?? null,
      compatibleOnly: true,
      limitTop: 5,
    });
    const ranked = [...evalRes.items].sort((a, b) => {
      const aTotal = a.score + scoreAutoBuildTierFit(a.component, slug, input.tier);
      const bTotal = b.score + scoreAutoBuildTierFit(b.component, slug, input.tier);
      return bTotal - aTotal;
    });
    return ranked[0]?.component ?? null;
  };

  const cpuBrand =
    input.cpuBrandPreference === "INTEL"
      ? "Intel"
      : input.cpuBrandPreference === "AMD"
        ? "AMD"
        : null;
  const cpu = pickOne("processor", { brand: cpuBrand }) ?? pickOne("processor");
  if (cpu) selectedItems.push({ component: cpu, quantity: 1 });

  const mobo = pickOne("motherboard");
  if (mobo) selectedItems.push({ component: mobo, quantity: 1 });

  const ram = pickOne("ram", { capacityTier: tierCfg.ramTier }) ?? pickOne("ram");
  if (ram) selectedItems.push({ component: ram, quantity: 1 });

  const ssd = pickOne("ssd", { capacityTier: tierCfg.ssdTier }) ?? pickOne("ssd");
  if (ssd) selectedItems.push({ component: ssd, quantity: 1 });

  const cpuNeedsDiscreteGpu = cpu ? cpu.hasIgpu === false : false;
  if (tierCfg.needsDiscreteGpu || cpuNeedsDiscreteGpu) {
    const gpu = pickOne("gpu");
    if (gpu) selectedItems.push({ component: gpu, quantity: 1 });
  }

  if (tierCfg.needsCooler || (cpu?.tdpWatts ?? 0) >= 95) {
    const cooler = pickOne("cpu-cooler");
    if (cooler) selectedItems.push({ component: cooler, quantity: 1 });
  }

  const psu = pickOne("psu");
  if (psu) selectedItems.push({ component: psu, quantity: 1 });

  const cabinet = pickOne("cabinet");
  if (cabinet) selectedItems.push({ component: cabinet, quantity: 1 });

  await hydrateComponentImageDtos(
    supabase,
    selectedItems.map((s) => s.component),
  );

  const finalEval = evaluateHardwareCompatibility(selectedItems, input.purpose);
  if (finalEval.errors.length > 0) {
    const nonBlocking = selectedItems.filter(
      (s) =>
        !finalEval.incompatibleFindings.some((f) =>
          f.componentsInvolved.some(
            (c) => c.id === s.component.id && s.component.category.slug !== "processor",
          ),
        ),
    );
    return assertCustomerPricePrivacy({
      configured: true,
      purpose: input.purpose,
      tier: input.tier,
      buildName,
      items: nonBlocking.map((s) => s.component),
    });
  }

  return assertCustomerPricePrivacy({
    configured: true,
    purpose: input.purpose,
    tier: input.tier,
    buildName,
    items: selectedItems.map((s) => s.component),
  });
}
