import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { evaluateBuilderConfiguration } from "@/lib/builder/compatibility";
import { computeBuilderProgress, resolveCategoryBuilderRules } from "@/lib/builder/selection-rules";
import { serializeShopSelectionCookie } from "@/lib/shop-selection";
import { builderDraftUpdateSchema, saveBuildRequestSchema } from "@/lib/validation/builder";
import { assertNoCommercialFields } from "@/lib/validation/catalogue";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import {
  deleteCustomerBuild,
  hydrateBuilderWorkspace,
  listCustomerSavedBuilds,
  saveCustomerBuild,
  updateBuilderDraftState,
} from "@/services/builder.service";
import type { PublicComponentDto } from "@/services/catalogue.service";
import type { Database } from "@/types/database.types";

const SHOP_ID = "11111111-1111-4111-8111-111111111111";
const CUST_A: AuthenticatedContext = {
  userId: "aaaa1111-1111-4111-8111-111111111111",
  email: "custA@buildmyrig.in",
  role: "CUSTOMER",
  accountStatus: "ACTIVE",
  fullName: "Customer A",
  shopId: null,
  shopApprovalStatus: null,
  shopMemberRole: null,
};

const CUST_B: AuthenticatedContext = {
  ...CUST_A,
  userId: "bbbb2222-2222-4222-8222-222222222222",
  email: "custB@buildmyrig.in",
};

const SHOP_USER: AuthenticatedContext = {
  ...CUST_A,
  role: "SHOP_OWNER",
  shopId: SHOP_ID,
  shopApprovalStatus: "APPROVED",
  shopMemberRole: "OWNER",
};

const CAT_CPU_ID = "22222222-2222-4222-8222-222222222201";
const CAT_MOBO_ID = "22222222-2222-4222-8222-222222222202";
const CAT_RAM_ID = "22222222-2222-4222-8222-222222222203";
const CAT_SSD_ID = "22222222-2222-4222-8222-222222222204";
const CAT_PSU_ID = "22222222-2222-4222-8222-222222222205";
const CAT_CASE_ID = "22222222-2222-4222-8222-222222222206";
const CAT_GPU_ID = "22222222-2222-4222-8222-222222222207";

const COMP_CPU_AM5 = "33333333-3333-4333-8333-333333333301";
const COMP_MOBO_AM5 = "33333333-3333-4333-8333-333333333302";
const COMP_MOBO_LGA = "33333333-3333-4333-8333-333333333303";
const COMP_RAM_DDR5 = "33333333-3333-4333-8333-333333333304";
const COMP_SSD = "33333333-3333-4333-8333-333333333305";
const COMP_PSU = "33333333-3333-4333-8333-333333333306";
const COMP_CASE = "33333333-3333-4333-8333-333333333307";
const COMP_GPU_OOS = "33333333-3333-4333-8333-333333333308";

interface MockDbState {
  shops: Array<Record<string, unknown>>;
  component_categories: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
  component_images: Array<Record<string, unknown>>;
  shop_components: Array<Record<string, unknown>>;
  pc_builds: Array<Record<string, unknown>>;
  pc_build_items: Array<Record<string, unknown>>;
}

function createBuilderSupabase(state: MockDbState): SupabaseClient<Database> {
  let seq = 1;

  function buildTableQuery(table: keyof MockDbState) {
    let op: "select" | "insert" | "update" | "delete" = "select";
    let payload: unknown = null;
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let orderCol: string | null = null;
    let orderAsc = true;

    const execute = async () => {
      const rows = state[table];
      const now = new Date().toISOString();

      if (op === "insert" && payload) {
        const itemsToInsert = Array.isArray(payload) ? payload : [payload];
        const createdRows = itemsToInsert.map((item) => ({
          id: `99999999-9999-4999-8999-${String(++seq).padStart(12, "0")}`,
          deleted_at: null,
          created_at: now,
          updated_at: now,
          ...(item as Record<string, unknown>),
        }));
        rows.push(...createdRows);
        return { data: createdRows, error: null };
      }

      if (op === "update" && payload) {
        const updatedRows: Array<Record<string, unknown>> = [];
        for (let i = 0; i < rows.length; i += 1) {
          const cur = rows[i];
          if (cur && filters.every((fn) => fn(cur))) {
            const next = { ...cur, ...(payload as Record<string, unknown>), updated_at: now };
            rows[i] = next;
            updatedRows.push(next);
          }
        }
        return { data: updatedRows, error: null };
      }

      if (op === "delete") {
        const kept = rows.filter((row) => !filters.every((fn) => fn(row)));
        state[table] = kept;
        return { data: [], error: null };
      }

      let matched = rows.filter((row) => filters.every((fn) => fn(row)));
      if (orderCol) {
        matched = [...matched].sort((a, b) =>
          orderAsc
            ? String(a[orderCol!] ?? "").localeCompare(String(b[orderCol!] ?? ""))
            : String(b[orderCol!] ?? "").localeCompare(String(a[orderCol!] ?? "")),
        );
      }
      return { data: matched, error: null };
    };

    const chain: Record<string, unknown> = {
      select: () => chain,
      insert: (data: unknown) => {
        op = "insert";
        payload = data;
        return chain;
      },
      update: (data: unknown) => {
        op = "update";
        payload = data;
        return chain;
      },
      delete: () => {
        op = "delete";
        return chain;
      },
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
      order: (col: string, opts?: { ascending?: boolean }) => {
        orderCol = col;
        orderAsc = opts?.ascending ?? true;
        return chain;
      },
      single: async () => {
        const res = await execute();
        const first = res.data[0] ?? null;
        return { data: first, error: first ? null : { message: "Not found" } };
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

function seedBuilderDb(): MockDbState {
  return {
    shops: [
      {
        id: SHOP_ID,
        slug: "alpha-pc-studio",
        name: "Alpha PC Studio",
        description: "Custom workstation builders",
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
      {
        id: CAT_CPU_ID,
        slug: "processor",
        name: "Processor",
        is_active: true,
        display_order: 1,
        is_required_in_build: true,
        allow_multiple: false,
        max_quantity: 1,
      },
      {
        id: CAT_MOBO_ID,
        slug: "motherboard",
        name: "Motherboard",
        is_active: true,
        display_order: 2,
        is_required_in_build: true,
        allow_multiple: false,
        max_quantity: 1,
      },
      {
        id: CAT_RAM_ID,
        slug: "ram",
        name: "RAM",
        is_active: true,
        display_order: 3,
        is_required_in_build: true,
        allow_multiple: true,
        max_quantity: 4,
      },
      {
        id: CAT_SSD_ID,
        slug: "ssd",
        name: "SSD",
        is_active: true,
        display_order: 4,
        is_required_in_build: false,
        allow_multiple: true,
        max_quantity: 4,
      },
      {
        id: CAT_PSU_ID,
        slug: "psu",
        name: "Power Supply",
        is_active: true,
        display_order: 5,
        is_required_in_build: true,
        allow_multiple: false,
        max_quantity: 1,
      },
      {
        id: CAT_CASE_ID,
        slug: "cabinet",
        name: "Cabinet",
        is_active: true,
        display_order: 6,
        is_required_in_build: true,
        allow_multiple: false,
        max_quantity: 1,
      },
      {
        id: CAT_GPU_ID,
        slug: "gpu",
        name: "Graphics Card",
        is_active: true,
        display_order: 7,
        is_required_in_build: false,
        allow_multiple: false,
        max_quantity: 1,
      },
    ],
    components: [
      {
        id: COMP_CPU_AM5,
        category_id: CAT_CPU_ID,
        slug: "ryzen-7-7800x3d",
        sku_code: "CPU-7800X3D",
        brand: "AMD",
        model_name: "Ryzen 7 7800X3D",
        short_spec_summary: "AM5",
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
          architecture: "Zen 4",
          maxMemorySpeedMhz: 6000,
          supportedRamTypes: ["DDR5"],
          includesStockCooler: true,
        },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: COMP_MOBO_AM5,
        category_id: CAT_MOBO_ID,
        slug: "b650-am5",
        sku_code: "MB-B650",
        brand: "ASUS",
        model_name: "B650-Plus",
        short_spec_summary: "AM5 ATX",
        socket: "AM5",
        ddr_generation: "DDR5",
        form_factor: "ATX",
        tdp_watts: null,
        peak_watts: null,
        wattage_rating: null,
        has_igpu: null,
        length_mm: null,
        height_mm: null,
        specs: {
          chipset: "B650",
          supportedCpuGenerations: ["Zen 4", "Zen 5"],
          ramSlots: 4,
          maxRamGb: 128,
          maxMemorySpeedMhz: 6400,
          supportsEcc: false,
          m2SlotCount: 2,
          sataPorts: 4,
          pcieX16Slots: 1,
        },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: COMP_MOBO_LGA,
        category_id: CAT_MOBO_ID,
        slug: "z790-lga1700",
        sku_code: "MB-Z790",
        brand: "MSI",
        model_name: "PRO Z790",
        short_spec_summary: "LGA1700 ATX",
        socket: "LGA1700",
        ddr_generation: "DDR5",
        form_factor: "ATX",
        tdp_watts: null,
        peak_watts: null,
        wattage_rating: null,
        has_igpu: null,
        length_mm: null,
        height_mm: null,
        specs: { chipset: "Z790", ramSlots: 4, maxRamGb: 192 },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: COMP_RAM_DDR5,
        category_id: CAT_RAM_ID,
        slug: "gskill-32gb-ddr5",
        sku_code: "RAM-32-DDR5",
        brand: "G.Skill",
        model_name: "Flare X5 32GB",
        short_spec_summary: "DDR5-6000",
        socket: null,
        ddr_generation: "DDR5",
        form_factor: "DIMM",
        tdp_watts: null,
        peak_watts: null,
        wattage_rating: null,
        has_igpu: null,
        length_mm: null,
        height_mm: null,
        specs: { capacityPerStickGb: 16, sticksInKit: 2, totalCapacityGb: 32, frequencyMhz: 6000 },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: COMP_SSD,
        category_id: CAT_SSD_ID,
        slug: "wd-sn850x-1tb",
        sku_code: "SSD-1TB",
        brand: "WD",
        model_name: "Black SN850X 1TB",
        short_spec_summary: "NVMe Gen4",
        socket: null,
        ddr_generation: null,
        form_factor: "M.2 2280",
        tdp_watts: null,
        peak_watts: null,
        wattage_rating: null,
        has_igpu: null,
        length_mm: null,
        height_mm: null,
        specs: { capacityGb: 1000, interface: "NVMe PCIe 4.0" },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: COMP_PSU,
        category_id: CAT_PSU_ID,
        slug: "corsair-rm750e",
        sku_code: "PSU-750W",
        brand: "Corsair",
        model_name: "RM750e",
        short_spec_summary: "750W 80+ Gold",
        socket: null,
        ddr_generation: null,
        form_factor: "ATX",
        tdp_watts: null,
        peak_watts: null,
        wattage_rating: 750,
        has_igpu: null,
        length_mm: null,
        height_mm: null,
        specs: {
          efficiencyRating: "80+ Gold",
          connectors: { native16Pin: 1, pcie8Pin: 4, eps8Pin: 2, sata: 6 },
        },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: COMP_CASE,
        category_id: CAT_CASE_ID,
        slug: "lian-li-216",
        sku_code: "CASE-216",
        brand: "Lian Li",
        model_name: "Lancool 216",
        short_spec_summary: "ATX Mid Tower",
        socket: null,
        ddr_generation: null,
        form_factor: "ATX",
        tdp_watts: null,
        peak_watts: null,
        wattage_rating: null,
        has_igpu: null,
        length_mm: null,
        height_mm: null,
        specs: {
          supportedMoboFormFactors: ["ATX", "mATX"],
          supportedPsuFormFactors: ["ATX"],
          maxGpuLengthMm: 392,
          maxCpuCoolerHeightMm: 180,
        },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: COMP_GPU_OOS,
        category_id: CAT_GPU_ID,
        slug: "rtx-4070-super",
        sku_code: "GPU-4070S",
        brand: "NVIDIA",
        model_name: "RTX 4070 Super",
        short_spec_summary: "12GB",
        socket: null,
        ddr_generation: null,
        form_factor: null,
        tdp_watts: 220,
        peak_watts: 250,
        wattage_rating: null,
        has_igpu: null,
        length_mm: 244,
        height_mm: null,
        specs: { chipset: "RTX 4070 Super", vramGb: 12, powerConnectors: ["16-pin"] },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
    ],
    component_images: [],
    shop_components: [
      {
        shop_id: SHOP_ID,
        component_id: COMP_CPU_AM5,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_ID,
        component_id: COMP_MOBO_AM5,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_ID,
        component_id: COMP_MOBO_LGA,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_ID,
        component_id: COMP_RAM_DDR5,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_ID,
        component_id: COMP_SSD,
        availability_status: "LIMITED",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_ID,
        component_id: COMP_PSU,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_ID,
        component_id: COMP_CASE,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      // GPU is OUT_OF_STOCK at shop
      {
        shop_id: SHOP_ID,
        component_id: COMP_GPU_OOS,
        availability_status: "OUT_OF_STOCK",
        is_enabled: true,
        approval_status: "APPROVED",
      },
    ],
    pc_builds: [],
    pc_build_items: [],
  };
}

describe("Phase 19 Interactive PC Builder, Persistence & Selection Rules", () => {
  it("computes required vs optional slots and respects storage satisfaction and multi-item limits", () => {
    const prog = computeBuilderProgress([
      "processor",
      "motherboard",
      "ram",
      "ssd",
      "psu",
      "cabinet",
    ]);
    expect(prog.isCoreComplete).toBe(true);
    expect(prog.completedCoreSteps).toBe(6);
    expect(prog.missingRequiredLabels).toEqual([]);

    const gpuRules = resolveCategoryBuilderRules({
      slug: "gpu",
      name: "Graphics Card",
      is_required_in_build: false,
      allow_multiple: false,
      max_quantity: 1,
    });
    expect(gpuRules.isRequiredSlot).toBe(false);

    const fanRules = resolveCategoryBuilderRules({
      slug: "case-fans",
      name: "Case Fans",
      is_required_in_build: false,
      allow_multiple: true,
      max_quantity: 6,
    });
    expect(fanRules.allowMultiple).toBe(true);
    expect(fanRules.maxQuantity).toBe(10);
  });

  it("evaluates socket/RAM compatibility, replacement updates, wattage headroom, and purpose advisories", async () => {
    const supabase = createBuilderSupabase(seedBuilderDb());

    // Compatible full core draft
    const validDraft = await updateBuilderDraftState(
      builderDraftUpdateSchema.parse({
        shopSlug: "alpha-pc-studio",
        name: "Creator Rig",
        purpose: "PROGRAMMING_DEV",
        items: [
          { componentId: COMP_CPU_AM5, quantity: 1 },
          { componentId: COMP_MOBO_AM5, quantity: 1 },
          { componentId: COMP_RAM_DDR5, quantity: 2 },
          { componentId: COMP_SSD, quantity: 2 },
          { componentId: COMP_PSU, quantity: 1 },
          { componentId: COMP_CASE, quantity: 1 },
        ],
      }),
      { supabase },
    );

    expect(validDraft.workspace.evaluation.visualState).toBe("COMPATIBLE");
    expect(validDraft.workspace.evaluation.errors).toEqual([]);
    expect(validDraft.workspace.evaluation.recommendedPsuWatts).toBeGreaterThanOrEqual(250);
    expect(findForbiddenCommercialKeys(validDraft)).toEqual([]);

    // Replace motherboard with LGA1700 while preserving other valid selections -> catches socket conflict!
    const replacedItems = validDraft.workspace.items.map((item) =>
      item.component.id === COMP_MOBO_AM5
        ? {
            component: {
              ...item.component,
              id: COMP_MOBO_LGA,
              socket: "LGA1700",
            } as PublicComponentDto,
            quantity: 1,
          }
        : item,
    );
    const conflictEval = evaluateBuilderConfiguration(replacedItems, "GAMING");
    expect(conflictEval.visualState).toBe("INCOMPATIBLE");
    expect(conflictEval.errors.some((e) => e.includes("socket"))).toBe(true);
    expect(conflictEval.warnings.some((w) => w.includes("Graphics Card"))).toBe(true);
  });

  it("blocks invalid multi-item quantities, duplicate component IDs, out-of-stock parts, and price fields", async () => {
    const supabase = createBuilderSupabase(seedBuilderDb());

    // Commercial price injection blocked
    expect(() => assertNoCommercialFields({ purchase_price_paise: 10000 })).toThrow();

    // Quantity > 1 on single-item category (Processor) rejected
    await expect(
      updateBuilderDraftState(
        builderDraftUpdateSchema.parse({
          shopSlug: "alpha-pc-studio",
          name: "Bad Single Qty",
          items: [{ componentId: COMP_CPU_AM5, quantity: 2 }],
        }),
        { supabase },
      ),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });

    // Quantity > category maxQuantity (RAM max 4, sticks or kits = 5) rejected
    await expect(
      updateBuilderDraftState(
        builderDraftUpdateSchema.parse({
          shopSlug: "alpha-pc-studio",
          name: "Too Much RAM",
          items: [{ componentId: COMP_RAM_DDR5, quantity: 5 }],
        }),
        { supabase },
      ),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });

    // Duplicate component IDs rejected
    await expect(
      updateBuilderDraftState(
        builderDraftUpdateSchema.parse({
          shopSlug: "alpha-pc-studio",
          name: "Duplicate IDs",
          items: [
            { componentId: COMP_SSD, quantity: 1 },
            { componentId: COMP_SSD, quantity: 1 },
          ],
        }),
        { supabase },
      ),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });

    // OUT_OF_STOCK item blocked from saveCustomerBuild
    await expect(
      saveCustomerBuild(
        CUST_A,
        saveBuildRequestSchema.parse({
          shopSlug: "alpha-pc-studio",
          name: "Build with OOS GPU",
          items: [{ componentId: COMP_GPU_OOS, quantity: 1 }],
        }),
        { supabase },
      ),
    ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });
  });

  it("persists saved builds in DB, revalidates availability across browser refresh, and isolates ownership", async () => {
    const state = seedBuilderDb();
    const supabase = createBuilderSupabase(state);

    const saved = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-studio",
        name: "My AM5 Build",
        purpose: "GAMING",
        purposeNotes: "1440p high-refresh rig",
        items: [
          { componentId: COMP_CPU_AM5, quantity: 1 },
          { componentId: COMP_SSD, quantity: 2 },
        ],
      }),
      { supabase },
    );

    expect(saved.build.name).toBe("My AM5 Build");
    expect(saved.build.totalQuantity).toBe(3);
    expect(findForbiddenCommercialKeys(saved)).toEqual([]);

    // Non-customer rejected
    await expect(
      saveCustomerBuild(
        SHOP_USER,
        saveBuildRequestSchema.parse({
          shopSlug: "alpha-pc-studio",
          name: "Shop Abuse",
          items: [{ componentId: COMP_CPU_AM5, quantity: 1 }],
        }),
        { supabase },
      ),
    ).rejects.toMatchObject({ status: 403 });

    // List saved builds scoped to CUST_A only
    const listA = await listCustomerSavedBuilds(CUST_A, { supabase });
    expect(listA).toHaveLength(1);
    const listB = await listCustomerSavedBuilds(CUST_B, { supabase });
    expect(listB).toHaveLength(0);

    // Foreign customer cannot hydrate or delete CUST_A build
    await expect(
      hydrateBuilderWorkspace(CUST_B, { buildId: saved.build.id }, { supabase }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(deleteCustomerBuild(CUST_B, saved.build.id, { supabase })).rejects.toMatchObject({
      status: 404,
    });

    // Simulate SSD going OUT_OF_STOCK later & browser refresh hydration via cookie or buildId
    state.shop_components[4]!.availability_status = "OUT_OF_STOCK";
    const serialized = serializeShopSelectionCookie(saved.cookiePayload);
    const refreshed = await hydrateBuilderWorkspace(
      CUST_A,
      {},
      { supabase, rawCookie: serialized },
    );
    expect(refreshed.items.map((i) => i.component.id)).toEqual([COMP_CPU_AM5]);
    expect(refreshed.unavailableRemoved).toHaveLength(1);
    expect(refreshed.unavailableRemoved[0]?.componentId).toBe(COMP_SSD);

    // Owner delete succeeds
    const del = await deleteCustomerBuild(CUST_A, saved.build.id, { supabase });
    expect(del).toEqual({ deleted: true, id: saved.build.id });
    expect(await listCustomerSavedBuilds(CUST_A, { supabase })).toHaveLength(0);
  });
});
