import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { buildComponentSpecSections, formatCompactCardSpecs } from "@/lib/catalogue/spec-sections";
import {
  SEEDED_CATEGORY_SLUGS,
  assertNoPriceSearchParams,
  publicCatalogueQuerySchema,
} from "@/lib/validation/catalogue";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import {
  getPublicComponentBySlug,
  listPublicCatalogueComponents,
} from "@/services/catalogue.service";
import { validateAndAttachComponentToBuild } from "@/services/shop-selection.service";
import type { Database } from "@/types/database.types";

const SHOP_ID = "11111111-1111-4111-8111-111111111111";
const CAT_CPU_ID = "22222222-2222-4222-8222-222222222221";
const CAT_MOBO_ID = "22222222-2222-4222-8222-222222222222";
const CAT_GPU_ID = "22222222-2222-4222-8222-222222222223";
const CAT_PSU_ID = "22222222-2222-4222-8222-222222222224";

const COMP_CPU_ID = "33333333-3333-4333-8333-333333333331";
const COMP_MOBO_ID = "33333333-3333-4333-8333-333333333332";
const COMP_GPU_ID = "33333333-3333-4333-8333-333333333333";
const COMP_PSU_ID = "33333333-3333-4333-8333-333333333334";

interface MockDbState {
  shops: Array<Record<string, unknown>>;
  component_categories: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
  component_images: Array<Record<string, unknown>>;
  shop_components: Array<Record<string, unknown>>;
}

function createCatalogueSupabase(state: MockDbState): SupabaseClient<Database> {
  function buildTableQuery(table: keyof MockDbState) {
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let orderCol: string | null = null;
    let orderAsc = true;
    let rangeStart = 0;
    let rangeEnd = Number.POSITIVE_INFINITY;

    const execute = async () => {
      let matched = state[table].filter((row) => filters.every((fn) => fn(row)));
      if (orderCol) {
        matched = [...matched].sort((a, b) => {
          const av = a[orderCol!];
          const bv = b[orderCol!];
          if (typeof av === "number" || typeof bv === "number") {
            const an = typeof av === "number" ? av : -1;
            const bn = typeof bv === "number" ? bv : -1;
            return orderAsc ? an - bn : bn - an;
          }
          return orderAsc
            ? String(av ?? "").localeCompare(String(bv ?? ""))
            : String(bv ?? "").localeCompare(String(av ?? ""));
        });
      }
      const total = matched.length;
      const sliced = matched.slice(rangeStart, rangeEnd + 1);
      return { data: sliced, count: total, error: null };
    };

    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: (col: string, val: unknown) => {
        filters.push((row) => row[col] === val);
        return chain;
      },
      is: (col: string, val: unknown) => {
        filters.push((row) => row[col] === val);
        return chain;
      },
      in: (col: string, vals: unknown[]) => {
        filters.push((row) => vals.includes(row[col]));
        return chain;
      },
      ilike: (col: string, pattern: string) => {
        const needle = pattern.replace(/%/g, "").toLowerCase();
        filters.push((row) =>
          String(row[col] ?? "")
            .toLowerCase()
            .includes(needle),
        );
        return chain;
      },
      order: (col: string, opts?: { ascending?: boolean }) => {
        orderCol = col;
        orderAsc = opts?.ascending ?? true;
        return chain;
      },
      range: (from: number, to: number) => {
        rangeStart = from;
        rangeEnd = to;
        return chain;
      },
      maybeSingle: async () => {
        const res = await execute();
        return { data: res.data[0] ?? null, error: null };
      },
      then: (resolve: (v: unknown) => void, reject?: (err: unknown) => void) =>
        execute().then(resolve, reject),
    };

    return chain;
  }

  return {
    from: (table: keyof MockDbState) => buildTableQuery(table),
  } as unknown as SupabaseClient<Database>;
}

function seedCatalogueState(): MockDbState {
  const now = "2026-12-12T08:00:00Z";
  return {
    shops: [
      {
        id: SHOP_ID,
        slug: "alpha-pc-studio",
        name: "Alpha PC Studio",
        description: "Verified builder",
        logo_path: null,
        banner_path: null,
        contact_email: "hello@alpha.in",
        contact_phone: "+919800011122",
        whatsapp_number: "+919800011122",
        address_line1: "SP Road",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560002",
        latitude: null,
        longitude: null,
        service_areas: ["Bengaluru"],
        fulfillment_modes: ["LOCAL_PICKUP"],
        business_hours: {},
        whatsapp_greeting: null,
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
    ],
    component_categories: [
      { id: CAT_CPU_ID, slug: "processor", name: "Processor", is_active: true },
      { id: CAT_MOBO_ID, slug: "motherboard", name: "Motherboard", is_active: true },
      { id: CAT_GPU_ID, slug: "gpu", name: "Graphics Card", is_active: true },
      { id: CAT_PSU_ID, slug: "psu", name: "Power Supply", is_active: true },
    ],
    components: [
      {
        id: COMP_CPU_ID,
        category_id: CAT_CPU_ID,
        slug: "amd-ryzen-7-7800x3d",
        sku_code: "CPU-7800X3D",
        brand: "AMD",
        model_name: "Ryzen 7 7800X3D",
        short_spec_summary: "8 Cores / 16 Threads AM5",
        description: "Gaming desktop processor",
        warranty_text: "3 Years",
        socket: "AM5",
        ddr_generation: "DDR5",
        form_factor: null,
        tdp_watts: 120,
        peak_watts: 162,
        wattage_rating: null,
        has_igpu: true,
        length_mm: null,
        height_mm: null,
        specs: {
          cores: 8,
          threads: 16,
          baseClockGhz: 4.2,
          boostClockGhz: 5.0,
          supportedRamTypes: ["DDR5"],
        },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
        created_at: now,
      },
      {
        id: COMP_MOBO_ID,
        category_id: CAT_MOBO_ID,
        slug: "asus-tuf-b650-plus",
        sku_code: "MB-B650-TUF",
        brand: "ASUS",
        model_name: "TUF Gaming B650-Plus",
        short_spec_summary: "AM5 ATX DDR5",
        description: null,
        warranty_text: "3 Years",
        socket: "AM5",
        ddr_generation: "DDR5",
        form_factor: "ATX",
        tdp_watts: null,
        peak_watts: null,
        wattage_rating: null,
        has_igpu: null,
        length_mm: null,
        height_mm: null,
        specs: { chipset: "B650", ramSlots: 4, maxRamGb: 128, m2SlotCount: 3, sataPorts: 4 },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
        created_at: now,
      },
      {
        id: COMP_GPU_ID,
        category_id: CAT_GPU_ID,
        slug: "msi-rtx-4070-super",
        sku_code: "GPU-4070S-MSI",
        brand: "MSI",
        model_name: "RTX 4070 Super Gaming",
        short_spec_summary: "12GB GDDR6X",
        description: null,
        warranty_text: "3 Years",
        socket: null,
        ddr_generation: null,
        form_factor: null,
        tdp_watts: 220,
        peak_watts: 250,
        wattage_rating: null,
        has_igpu: null,
        length_mm: null, // Intentionally missing clearance metadata for readiness warning check
        height_mm: null,
        specs: { chipset: "RTX 4070 Super", vramGb: 12, powerConnectors: ["16-pin"] },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
        created_at: now,
      },
      {
        id: COMP_PSU_ID,
        category_id: CAT_PSU_ID,
        slug: "corsair-rm850x",
        sku_code: "PSU-RM850X",
        brand: "Corsair",
        model_name: "RM850x 850W",
        short_spec_summary: "80+ Gold Fully Modular",
        description: null,
        warranty_text: "10 Years",
        socket: null,
        ddr_generation: null,
        form_factor: "ATX",
        tdp_watts: null,
        peak_watts: null,
        wattage_rating: 850,
        has_igpu: null,
        length_mm: 160,
        height_mm: null,
        specs: { efficiencyRating: "80+ Gold", modularity: "Fully Modular" },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
        created_at: now,
      },
    ],
    component_images: [
      {
        id: "img-cpu-1",
        component_id: COMP_CPU_ID,
        storage_path: "components/cpu/main.png",
        alt_text: "Ryzen box front",
        display_order: 0,
        is_primary: true,
      },
    ],
    shop_components: [
      // CPU is AVAILABLE at Alpha PC Studio
      {
        shop_id: SHOP_ID,
        component_id: COMP_CPU_ID,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
        purchase_price_paise: 3200000,
      },
      // Motherboard is OUT_OF_STOCK at Alpha PC Studio
      {
        shop_id: SHOP_ID,
        component_id: COMP_MOBO_ID,
        availability_status: "OUT_OF_STOCK",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      // GPU is DISCONTINUED (disabled) at Alpha PC Studio
      {
        shop_id: SHOP_ID,
        component_id: COMP_GPU_ID,
        availability_status: "DISCONTINUED",
        is_enabled: false,
        approval_status: "APPROVED",
      },
      // PSU has NO row in shop_components -> NOT_STOCKED!
    ],
  };
}

describe("Phase 18 Component Browsing, Category Specs, Search Filters & Shop Availability", () => {
  it("supports all 19 hardware categories and builds structured category spec sections without fabricating missing fields", async () => {
    expect(SEEDED_CATEGORY_SLUGS).toContain("processor");
    expect(SEEDED_CATEGORY_SLUGS).toContain("motherboard");
    expect(SEEDED_CATEGORY_SLUGS).toContain("ram");
    expect(SEEDED_CATEGORY_SLUGS).toContain("gpu");
    expect(SEEDED_CATEGORY_SLUGS).toContain("psu");

    const supabase = createCatalogueSupabase(seedCatalogueState());
    const cpu = await getPublicComponentBySlug("amd-ryzen-7-7800x3d", {
      supabase,
      shopSlug: "alpha-pc-studio",
    });

    expect(cpu).not.toBeNull();
    expect(cpu?.shopAvailability).toEqual({
      shopId: SHOP_ID,
      shopSlug: "alpha-pc-studio",
      shopName: "Alpha PC Studio",
      status: "AVAILABLE",
      selectable: true,
    });

    const cpuSections = buildComponentSpecSections(cpu!);
    expect(cpuSections.some((s) => s.title.includes("Processor"))).toBe(true);
    expect(
      cpuSections.flatMap((s) => s.rows).some((r) => r.label === "CPU Cores" && r.value === "8"),
    ).toBe(true);
    expect(formatCompactCardSpecs(cpu!)).toEqual(["Socket AM5", "DDR5", "120W TDP"]);

    const gpu = await getPublicComponentBySlug("msi-rtx-4070-super", {
      supabase,
      shopSlug: "alpha-pc-studio",
    });
    expect(gpu?.compatibilityReadiness.ready).toBe(false);
    expect(gpu?.compatibilityReadiness.missingAttributes).toContain("lengthMm");
    expect(gpu?.shopAvailability?.status).toBe("DISCONTINUED");
    expect(gpu?.shopAvailability?.selectable).toBe(false);
  });

  it("filters by chipset, minWattage, minVramGb, technical sort, and selected shop availability without price leakage", async () => {
    const supabase = createCatalogueSupabase(seedCatalogueState());

    // Technical sort allowed while price sort/filters rejected cleanly
    expect(() => assertNoPriceSearchParams(new URLSearchParams("sort=wattage_desc"))).not.toThrow();
    expect(() => assertNoPriceSearchParams(new URLSearchParams("sort=price_asc"))).toThrow();
    expect(() => assertNoPriceSearchParams(new URLSearchParams("minPrice=5000"))).toThrow();

    const byChipset = await listPublicCatalogueComponents(
      publicCatalogueQuerySchema.parse({ chipset: "B650", shop: "alpha-pc-studio" }),
      { supabase },
    );
    expect(byChipset.items).toHaveLength(1);
    expect(byChipset.items[0]?.slug).toBe("asus-tuf-b650-plus");
    expect(byChipset.items[0]?.shopAvailability?.status).toBe("OUT_OF_STOCK");
    expect(byChipset.items[0]?.shopAvailability?.selectable).toBe(false);

    const byWattage = await listPublicCatalogueComponents(
      publicCatalogueQuerySchema.parse({
        minWattage: "750",
        sort: "wattage_desc",
        shop: "alpha-pc-studio",
      }),
      { supabase },
    );
    expect(byWattage.items).toHaveLength(1);
    expect(byWattage.items[0]?.slug).toBe("corsair-rm850x");
    // PSU is not in shop_components -> must show NOT_STOCKED and NEVER selectable!
    expect(byWattage.items[0]?.shopAvailability?.status).toBe("NOT_STOCKED");
    expect(byWattage.items[0]?.shopAvailability?.selectable).toBe(false);

    const availableOnly = await listPublicCatalogueComponents(
      publicCatalogueQuerySchema.parse({ shop: "alpha-pc-studio", availability: "AVAILABLE_ONLY" }),
      { supabase },
    );
    expect(availableOnly.items).toHaveLength(1);
    expect(availableOnly.items[0]?.slug).toBe("amd-ryzen-7-7800x3d");

    expect(findForbiddenCommercialKeys(byChipset)).toEqual([]);
    expect(findForbiddenCommercialKeys(availableOnly)).toEqual([]);
  });

  it("validates component selection strictly against selected shop inventory and rejects unavailable/unstocked parts", async () => {
    const supabase = createCatalogueSupabase(seedCatalogueState());

    const valid = await validateAndAttachComponentToBuild(
      { componentId: COMP_CPU_ID, shopSlug: "alpha-pc-studio" },
      { supabase },
    );
    expect(valid.valid).toBe(true);
    expect(valid.draftComponentIds).toEqual([COMP_CPU_ID]);

    // Rejects OUT_OF_STOCK item
    await expect(
      validateAndAttachComponentToBuild(
        { componentId: COMP_MOBO_ID, shopSlug: "alpha-pc-studio" },
        { supabase },
      ),
    ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });

    // Rejects DISCONTINUED item
    await expect(
      validateAndAttachComponentToBuild(
        { componentId: COMP_GPU_ID, shopSlug: "alpha-pc-studio" },
        { supabase },
      ),
    ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });

    // Rejects NOT_STOCKED master item (never treats master part as shop-available)
    await expect(
      validateAndAttachComponentToBuild(
        { componentId: COMP_PSU_ID, shopSlug: "alpha-pc-studio" },
        { supabase },
      ),
    ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });

    // Rejects selecting without an active shop
    await expect(
      validateAndAttachComponentToBuild({ componentId: COMP_CPU_ID }, { supabase }),
    ).rejects.toMatchObject({ status: 400, code: "BAD_REQUEST" });
  });

  it("finds matching components beyond page-1 bounds without slicing SQL results prematurely", async () => {
    const state = seedCatalogueState();
    const supabase = createCatalogueSupabase(state);

    // pageSize=1 normally returns only 1st sorted brand ("AMD"); query for "Corsair" (3rd/4th row) must still hit on page 1
    const res = await listPublicCatalogueComponents(
      publicCatalogueQuerySchema.parse({ q: "Corsair 850W", page: 1, pageSize: 1 }),
      { supabase },
    );
    expect(res.items).toHaveLength(1);
    expect(res.items[0]?.slug).toBe("corsair-rm850x");
    expect(res.pagination.total).toBe(1);
    expect(res.pagination.totalPages).toBe(1);
  });
});
