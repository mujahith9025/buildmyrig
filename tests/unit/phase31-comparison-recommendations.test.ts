import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/api/errors";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { compareComponentsByCategory } from "@/lib/comparison/engine";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import type { PublicComponentDto } from "@/services/catalogue.service";
import {
  compareCatalogueComponents,
  compareCustomerSavedBuilds,
  deleteCustomerSavedComparison,
  getAlternativeComponentsForSlot,
  getSmartBuildRecommendations,
  listCustomerSavedComparisons,
  recordCustomerRecommendationDecision,
  saveCustomerComparison,
} from "@/services/comparison.service";
import type { Database } from "@/types/database.types";

const SHOP_A_ID = "11111111-1111-4111-8111-111111111111";
const CUST_A: AuthenticatedContext = {
  userId: "aaaa1111-1111-4111-8111-111111111111",
  email: "aarav@buildmyrig.in",
  role: "CUSTOMER",
  accountStatus: "ACTIVE",
  fullName: "Aarav Customer",
  shopId: null,
  shopApprovalStatus: null,
  shopMemberRole: null,
};

const CAT_CPU = "33330000-0000-4000-8000-000000000001";
const CAT_MOBO = "33330000-0000-4000-8000-000000000002";
const CAT_RAM = "33330000-0000-4000-8000-000000000003";
const CAT_GPU = "33330000-0000-4000-8000-000000000004";
const CAT_PSU = "33330000-0000-4000-8000-000000000005";
const CAT_CAB = "33330000-0000-4000-8000-000000000006";
const CAT_SSD = "33330000-0000-4000-8000-000000000007";

const CPU_1 = "44440000-0000-4000-8000-000000000001";
const CPU_2 = "44440000-0000-4000-8000-000000000002";
const CPU_3_INCOMPAT = "44440000-0000-4000-8000-000000000003";
const MOBO_1 = "44440000-0000-4000-8000-000000000010";
const MOBO_2 = "44440000-0000-4000-8000-000000000011";
const RAM_16 = "44440000-0000-4000-8000-000000000020";
const RAM_32 = "44440000-0000-4000-8000-000000000021";
const GPU_1 = "44440000-0000-4000-8000-000000000030";
const GPU_2_TOO_LONG = "44440000-0000-4000-8000-000000000031";
const PSU_450 = "44440000-0000-4000-8000-000000000040";
const PSU_750 = "44440000-0000-4000-8000-000000000041";
const CAB_1 = "44440000-0000-4000-8000-000000000050";
const SSD_1 = "44440000-0000-4000-8000-000000000060";

const BUILD_1 = "55550000-0000-4000-8000-000000000001";
const BUILD_2 = "55550000-0000-4000-8000-000000000002";
const BUILD_OTHER_CUST = "55550000-0000-4000-8000-000000000099";

interface MockDbState {
  shops: Array<Record<string, unknown>>;
  component_categories: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
  component_images: Array<Record<string, unknown>>;
  shop_components: Array<Record<string, unknown>>;
  pc_builds: Array<Record<string, unknown>>;
  pc_build_items: Array<Record<string, unknown>>;
  saved_comparisons: Array<Record<string, unknown>>;
  recommendation_decisions: Array<Record<string, unknown>>;
}

function createPhase31Supabase(state: MockDbState): SupabaseClient<Database> {
  let seq = 1;

  function buildTableQuery(table: keyof MockDbState) {
    let op: "select" | "insert" | "upsert" | "delete" = "select";
    let payload: unknown = null;
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let orderCol: string | null = null;
    let orderAsc = true;
    let limitNum: number | null = null;

    const execute = async () => {
      const rows = state[table];
      const now = new Date().toISOString();

      if (op === "insert" && payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const created = items.map((item) => {
          const row = {
            id: `99990000-0000-4000-8000-${String(++seq).padStart(12, "0")}`,
            created_at: now,
            updated_at: now,
            ...(item as Record<string, unknown>),
          };
          rows.push(row);
          return { ...row };
        });
        return { data: created, error: null };
      }

      if (op === "upsert" && payload) {
        const obj = payload as Record<string, unknown>;
        const idx = rows.findIndex(
          (r) =>
            r.customer_id === obj.customer_id && r.recommendation_key === obj.recommendation_key,
        );
        if (idx >= 0) {
          Object.assign(rows[idx]!, { ...obj, updated_at: now });
          return { data: [{ ...rows[idx]! }], error: null };
        }
        const row = {
          id: `99990000-0000-4000-8000-${String(++seq).padStart(12, "0")}`,
          created_at: now,
          updated_at: now,
          ...obj,
        };
        rows.push(row);
        return { data: [{ ...row }], error: null };
      }

      if (op === "delete") {
        const deleted: Array<Record<string, unknown>> = [];
        for (let i = rows.length - 1; i >= 0; i -= 1) {
          if (filters.every((fn) => fn(rows[i]!))) {
            deleted.push({ ...rows[i]! });
            rows.splice(i, 1);
          }
        }
        return { data: deleted, error: null };
      }

      let matched = rows.filter((row) => filters.every((fn) => fn(row)));
      if (orderCol) {
        matched = [...matched].sort((a, b) =>
          orderAsc
            ? String(a[orderCol!] ?? "").localeCompare(String(b[orderCol!] ?? ""))
            : String(b[orderCol!] ?? "").localeCompare(String(a[orderCol!] ?? "")),
        );
      }
      if (limitNum !== null) {
        matched = matched.slice(0, limitNum);
      }
      return { data: matched.map((r) => ({ ...r })), error: null };
    };

    const chain: Record<string, unknown> = {
      select: () => chain,
      insert: (data: unknown) => {
        op = "insert";
        payload = data;
        return chain;
      },
      upsert: (data: unknown) => {
        op = "upsert";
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
      in: (col: string, vals: unknown[]) => {
        filters.push((row) => vals.includes(row[col]));
        return chain;
      },
      is: (col: string, val: unknown) => {
        filters.push((row) =>
          val === null ? row[col] === null || row[col] === undefined : row[col] === val,
        );
        return chain;
      },
      order: (col: string, opts?: { ascending?: boolean }) => {
        orderCol = col;
        orderAsc = opts?.ascending ?? true;
        return chain;
      },
      limit: (n: number) => {
        limitNum = n;
        return chain;
      },
      maybeSingle: async () => {
        const res = await execute();
        return { data: res.data[0] ?? null, error: null };
      },
      single: async () => {
        const res = await execute();
        return { data: res.data[0] ?? null, error: res.data[0] ? null : { message: "No row" } };
      },
      then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
        execute().then(resolve, reject),
    };
    return chain;
  }

  return {
    from: (table: keyof MockDbState) => buildTableQuery(table),
  } as unknown as SupabaseClient<Database>;
}

function seedState(): MockDbState {
  const now = "2026-12-12T10:00:00.000Z";
  return {
    shops: [
      {
        id: SHOP_A_ID,
        slug: "alpha-pc",
        name: "Alpha PC Store",
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
    ],
    component_categories: [
      { id: CAT_CPU, slug: "processor", name: "Processor", is_active: true },
      { id: CAT_MOBO, slug: "motherboard", name: "Motherboard", is_active: true },
      { id: CAT_RAM, slug: "ram", name: "RAM", is_active: true },
      { id: CAT_GPU, slug: "gpu", name: "Graphics Card", is_active: true },
      { id: CAT_PSU, slug: "psu", name: "Power Supply", is_active: true },
      { id: CAT_CAB, slug: "cabinet", name: "Cabinet", is_active: true },
      { id: CAT_SSD, slug: "ssd", name: "SSD", is_active: true },
    ],
    components: [
      {
        id: CPU_1,
        slug: "ryzen-5-7600",
        sku_code: "CPU-7600",
        brand: "AMD",
        model_name: "Ryzen 5 7600",
        category_id: CAT_CPU,
        socket: "AM5",
        ddr_generation: "DDR5",
        form_factor: null,
        tdp_watts: 65,
        peak_watts: 88,
        wattage_rating: null,
        has_igpu: true,
        length_mm: null,
        height_mm: null,
        specs: { cores: 6, threads: 12, boostClockGhz: 5.1, supportedRamTypes: ["DDR5"] },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: CPU_2,
        slug: "ryzen-7-7700x",
        sku_code: "CPU-7700X",
        brand: "AMD",
        model_name: "Ryzen 7 7700X",
        category_id: CAT_CPU,
        socket: "AM5",
        ddr_generation: "DDR5",
        form_factor: null,
        tdp_watts: 105,
        peak_watts: 142,
        wattage_rating: null,
        has_igpu: true,
        length_mm: null,
        height_mm: null,
        // Intentionally omits baseClockGhz to verify missing-spec flagging
        specs: { cores: 8, threads: 16, boostClockGhz: 5.4, supportedRamTypes: ["DDR5"] },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: CPU_3_INCOMPAT,
        slug: "intel-i5-14600k",
        sku_code: "CPU-14600K",
        brand: "Intel",
        model_name: "Core i5-14600K",
        category_id: CAT_CPU,
        socket: "LGA1700",
        ddr_generation: "DDR5",
        form_factor: null,
        tdp_watts: 125,
        peak_watts: 181,
        wattage_rating: null,
        has_igpu: true,
        length_mm: null,
        height_mm: null,
        specs: { cores: 14, threads: 20, supportedRamTypes: ["DDR5", "DDR4"] },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: MOBO_1,
        slug: "msi-b650m",
        sku_code: "MB-B650M",
        brand: "MSI",
        model_name: "PRO B650M-A",
        category_id: CAT_MOBO,
        socket: "AM5",
        ddr_generation: "DDR5",
        form_factor: "Micro-ATX",
        tdp_watts: 45,
        peak_watts: null,
        wattage_rating: null,
        has_igpu: null,
        length_mm: null,
        height_mm: null,
        specs: { chipset: "B650", ramSlots: 4, maxRamGb: 192, m2SlotCount: 2, sataPorts: 4 },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: MOBO_2,
        slug: "asus-x670e",
        sku_code: "MB-X670E",
        brand: "ASUS",
        model_name: "ROG X670E-F",
        category_id: CAT_MOBO,
        socket: "AM5",
        ddr_generation: "DDR5",
        form_factor: "ATX",
        tdp_watts: 60,
        peak_watts: null,
        wattage_rating: null,
        has_igpu: null,
        length_mm: null,
        height_mm: null,
        specs: { chipset: "X670E", ramSlots: 4, maxRamGb: 192, m2SlotCount: 4, sataPorts: 4 },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: RAM_16,
        slug: "corsair-16gb-d5",
        sku_code: "RAM-16D5",
        brand: "Corsair",
        model_name: "Vengeance 16GB DDR5",
        category_id: CAT_RAM,
        socket: null,
        ddr_generation: "DDR5",
        form_factor: "DIMM",
        tdp_watts: null,
        peak_watts: null,
        wattage_rating: null,
        has_igpu: null,
        length_mm: null,
        height_mm: 35,
        specs: { totalCapacityGb: 16, capacityPerStickGb: 8, sticksInKit: 2, frequencyMhz: 5600 },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: RAM_32,
        slug: "gskill-32gb-d5",
        sku_code: "RAM-32D5",
        brand: "G.Skill",
        model_name: "Trident Z5 32GB DDR5",
        category_id: CAT_RAM,
        socket: null,
        ddr_generation: "DDR5",
        form_factor: "DIMM",
        tdp_watts: null,
        peak_watts: null,
        wattage_rating: null,
        has_igpu: null,
        length_mm: null,
        height_mm: 44,
        specs: { totalCapacityGb: 32, capacityPerStickGb: 16, sticksInKit: 2, frequencyMhz: 6000 },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: GPU_1,
        slug: "nvidia-rtx-4070",
        sku_code: "GPU-4070",
        brand: "NVIDIA",
        model_name: "GeForce RTX 4070",
        category_id: CAT_GPU,
        socket: null,
        ddr_generation: null,
        form_factor: null,
        tdp_watts: 200,
        peak_watts: 230,
        wattage_rating: null,
        has_igpu: null,
        length_mm: 244,
        height_mm: null,
        specs: {
          vramGb: 12,
          vramType: "GDDR6X",
          recommendedPsuWatts: 650,
          powerConnectors: ["1x 8-pin"],
        },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: GPU_2_TOO_LONG,
        slug: "rtx-4090-long",
        sku_code: "GPU-4090L",
        brand: "ASUS",
        model_name: "ROG Strix RTX 4090",
        category_id: CAT_GPU,
        socket: null,
        ddr_generation: null,
        form_factor: null,
        tdp_watts: 450,
        peak_watts: 520,
        wattage_rating: null,
        has_igpu: null,
        length_mm: 358,
        height_mm: null,
        specs: {
          vramGb: 24,
          vramType: "GDDR6X",
          recommendedPsuWatts: 850,
          powerConnectors: ["1x 16-pin"],
        },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: PSU_450,
        slug: "psu-450w",
        sku_code: "PSU-450",
        brand: "CoolerMaster",
        model_name: "MWE 450W",
        category_id: CAT_PSU,
        socket: null,
        ddr_generation: null,
        form_factor: "ATX",
        tdp_watts: null,
        peak_watts: null,
        wattage_rating: 450,
        has_igpu: null,
        length_mm: 140,
        height_mm: null,
        specs: {
          efficiencyRating: "80+ Bronze",
          modularity: "Non-Modular",
          connectors: { native16Pin: 0, pcie8Pin: 1, eps8Pin: 1, sata: 4 },
        },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: PSU_750,
        slug: "psu-750w",
        sku_code: "PSU-750",
        brand: "Corsair",
        model_name: "RM750e 750W",
        category_id: CAT_PSU,
        socket: null,
        ddr_generation: null,
        form_factor: "ATX",
        tdp_watts: null,
        peak_watts: null,
        wattage_rating: 750,
        has_igpu: null,
        length_mm: 140,
        height_mm: null,
        specs: {
          efficiencyRating: "80+ Gold",
          modularity: "Fully Modular",
          connectors: { native16Pin: 1, pcie8Pin: 2, eps8Pin: 2, sata: 6 },
        },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: CAB_1,
        slug: "nzxt-h5-flow",
        sku_code: "CAB-H5",
        brand: "NZXT",
        model_name: "H5 Flow",
        category_id: CAT_CAB,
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
          supportedMoboFormFactors: ["ATX", "Micro-ATX"],
          maxGpuLengthMm: 340,
          maxCpuCoolerHeightMm: 165,
        },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: SSD_1,
        slug: "wd-sn850x-1tb",
        sku_code: "SSD-SN850X",
        brand: "WD",
        model_name: "Black SN850X 1TB",
        category_id: CAT_SSD,
        socket: null,
        ddr_generation: null,
        form_factor: "M.2 2280",
        tdp_watts: 5,
        peak_watts: null,
        wattage_rating: null,
        has_igpu: null,
        length_mm: null,
        height_mm: null,
        specs: { capacityGb: 1000, interface: "NVMe PCIe 4.0", readMbps: 7300, writeMbps: 6300 },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
    ],
    component_images: [],
    shop_components: [
      {
        shop_id: SHOP_A_ID,
        component_id: CPU_1,
        availability_status: "OUT_OF_STOCK",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_A_ID,
        component_id: CPU_2,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_A_ID,
        component_id: CPU_3_INCOMPAT,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_A_ID,
        component_id: MOBO_1,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_A_ID,
        component_id: MOBO_2,
        availability_status: "LIMITED",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_A_ID,
        component_id: RAM_16,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_A_ID,
        component_id: RAM_32,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_A_ID,
        component_id: GPU_1,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_A_ID,
        component_id: GPU_2_TOO_LONG,
        availability_status: "DISCONTINUED",
        is_enabled: false,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_A_ID,
        component_id: PSU_450,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_A_ID,
        component_id: PSU_750,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_A_ID,
        component_id: CAB_1,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_A_ID,
        component_id: SSD_1,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
    ],
    pc_builds: [
      {
        id: BUILD_1,
        customer_id: CUST_A.userId,
        shop_id: SHOP_A_ID,
        name: "Creator Rig v1",
        purpose: "VIDEO_EDITING",
        build_status: "SAVED",
        workflow_status: "NEEDS_COMPATIBILITY_REVIEW",
        compatibility_status: "COMPATIBLE_WITH_WARNINGS",
        estimated_load_watts: 420,
        recommended_psu_watts: 650,
        version: 1,
        deleted_at: null,
        created_at: now,
        updated_at: now,
      },
      {
        id: BUILD_2,
        customer_id: CUST_A.userId,
        shop_id: SHOP_A_ID,
        name: "Creator Rig v2",
        purpose: "VIDEO_EDITING",
        build_status: "SAVED",
        workflow_status: "READY_FOR_ENQUIRY",
        compatibility_status: "COMPATIBLE",
        estimated_load_watts: 440,
        recommended_psu_watts: 650,
        version: 1,
        deleted_at: null,
        created_at: now,
        updated_at: now,
      },
      {
        id: BUILD_OTHER_CUST,
        customer_id: "bbbb9999-9999-4999-8999-999999999999",
        shop_id: SHOP_A_ID,
        name: "Someone Else Build",
        purpose: "GAMING",
        build_status: "SAVED",
        workflow_status: "DRAFT",
        compatibility_status: "COMPATIBLE",
        estimated_load_watts: 300,
        recommended_psu_watts: 500,
        version: 1,
        deleted_at: null,
        created_at: now,
        updated_at: now,
      },
    ],
    pc_build_items: [
      { build_id: BUILD_1, component_id: CPU_1, quantity: 1 },
      { build_id: BUILD_1, component_id: MOBO_1, quantity: 1 },
      { build_id: BUILD_1, component_id: RAM_16, quantity: 1 },
      { build_id: BUILD_1, component_id: GPU_1, quantity: 1 },
      { build_id: BUILD_1, component_id: PSU_450, quantity: 1 },
      { build_id: BUILD_1, component_id: CAB_1, quantity: 1 },

      { build_id: BUILD_2, component_id: CPU_2, quantity: 1 },
      { build_id: BUILD_2, component_id: MOBO_1, quantity: 1 },
      { build_id: BUILD_2, component_id: RAM_32, quantity: 1 },
      { build_id: BUILD_2, component_id: GPU_1, quantity: 1 },
      { build_id: BUILD_2, component_id: PSU_750, quantity: 1 },
      { build_id: BUILD_2, component_id: CAB_1, quantity: 1 },
      { build_id: BUILD_2, component_id: SSD_1, quantity: 1 },
    ],
    saved_comparisons: [],
    recommendation_decisions: [],
  };
}

describe("Phase 31 Comparison Engine, Alternative Hardware & Smart Recommendations", () => {
  it("compares CPUs, GPUs, RAM & Motherboards cleanly, handles missing specs, rejects unrelated categories, and strips prices", async () => {
    const state = seedState();
    const supabase = createPhase31Supabase(state);

    // 1. CPU comparison highlights core/thread diffs and marks omitted baseClockGhz as missing
    const cpuComp = await compareCatalogueComponents(
      { ids: [CPU_1, CPU_2], shop: "alpha-pc" },
      CUST_A,
      { supabase },
    );
    expect(cpuComp.category.slug).toBe("processor");
    expect(cpuComp.items[0]?.component.shopAvailability?.status).toBe("OUT_OF_STOCK");
    expect(cpuComp.items[1]?.component.shopAvailability?.status).toBe("AVAILABLE");
    expect(cpuComp.technicalHighlights.some((h) => h.includes("+2 cores"))).toBe(true);
    const baseClockRow = cpuComp.rows.find((r) => r.key === "baseClockGhz");
    expect(baseClockRow?.missingCount).toBe(2);
    expect(findForbiddenCommercialKeys(cpuComp)).toEqual([]);

    // 2. Motherboard, RAM, GPU comparisons also work cleanly
    const moboComp = await compareCatalogueComponents({ ids: [MOBO_1, MOBO_2] }, CUST_A, {
      supabase,
    });
    expect(moboComp.rows.find((r) => r.key === "chipset")?.hasDifference).toBe(true);

    const ramComp = await compareCatalogueComponents({ ids: [RAM_16, RAM_32] }, CUST_A, {
      supabase,
    });
    expect(ramComp.technicalHighlights.some((h) => h.includes("+16 GB"))).toBe(true);

    const gpuComp = await compareCatalogueComponents({ ids: [GPU_1, GPU_2_TOO_LONG] }, CUST_A, {
      supabase,
    });
    expect(gpuComp.technicalHighlights.some((h) => h.includes("+12 GB"))).toBe(true);

    // 3. Reject comparing unrelated categories (CPU vs GPU)
    await expect(
      compareCatalogueComponents({ ids: [CPU_1, GPU_1] }, CUST_A, { supabase }),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });

    // Pure check on count validation
    expect(() => compareComponentsByCategory([] as PublicComponentDto[])).toThrow(AppError);
  });

  it("compares complete saved builds side by side with shared/differing/missing slots and blocks cross-customer access", async () => {
    const state = seedState();
    const supabase = createPhase31Supabase(state);

    const buildDiff = await compareCustomerSavedBuilds(
      CUST_A,
      { buildIds: [BUILD_1, BUILD_2] },
      { supabase },
    );

    expect(buildDiff.builds).toHaveLength(2);
    // Shared Mobo, GPU, Cabinet
    expect(buildDiff.sharedCount).toBe(3);
    // Different CPU, RAM, PSU
    expect(buildDiff.differentCount).toBe(3);
    // Missing SSD in Build 1
    expect(buildDiff.missingCount).toBe(1);
    expect(buildDiff.builds[0]?.unavailableItems.some((u) => u.includes("Ryzen 5 7600"))).toBe(
      true,
    );
    expect(findForbiddenCommercialKeys(buildDiff)).toEqual([]);

    // Cross-customer build comparison rejected with 404
    await expect(
      compareCustomerSavedBuilds(CUST_A, { buildIds: [BUILD_1, BUILD_OTHER_CUST] }, { supabase }),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });

  it("finds compatible alternatives using socket/clearance compatibility + shop stock and excludes incompatible/discontinued SKUs", async () => {
    const state = seedState();
    const supabase = createPhase31Supabase(state);

    // CPU_1 is OUT_OF_STOCK with AM5 MOBO_1 -> must suggest AM5 CPU_2 (AVAILABLE) and exclude LGA1700 CPU_3_INCOMPAT!
    const altRes = await getAlternativeComponentsForSlot(
      {
        componentId: CPU_1,
        shopSlug: "alpha-pc",
        purpose: "VIDEO_EDITING",
        buildItems: [
          { componentId: CPU_1, quantity: 1 },
          { componentId: MOBO_1, quantity: 1 },
          { componentId: RAM_16, quantity: 1 },
        ],
        limit: 5,
      },
      { supabase },
    );

    expect(altRes.alternatives).toHaveLength(1);
    expect(altRes.alternatives[0]?.component.id).toBe(CPU_2);
    expect(altRes.alternatives[0]?.selectableAtShop).toBe(true);
    expect(
      altRes.alternatives[0]?.technicalDifferences.some((d) => d.includes("Cores: 6 -> 8")),
    ).toBe(true);

    // GPU alternatives exclude GPU_2_TOO_LONG because it is both DISCONTINUED and incompatible length/stock
    const gpuAlts = await getAlternativeComponentsForSlot(
      {
        componentId: GPU_1,
        shopSlug: "alpha-pc",
        buildItems: [
          { componentId: GPU_1, quantity: 1 },
          { componentId: CAB_1, quantity: 1 },
        ],
        limit: 5,
      },
      { supabase },
    );
    expect(gpuAlts.alternatives).toHaveLength(0);
    expect(findForbiddenCommercialKeys(altRes)).toEqual([]);
  });

  it("generates transparent rule-based smart recommendations and records accept/reject without auto-mutating saved builds", async () => {
    const state = seedState();
    const supabase = createPhase31Supabase(state);

    const recs = await getSmartBuildRecommendations(
      { buildId: BUILD_1, shopSlug: "alpha-pc", items: [] },
      CUST_A,
      { supabase },
    );

    expect(recs.purposeEvaluated).toBe("VIDEO_EDITING");
    // Build 1 has 450W PSU (needs >=650W), 16GB RAM (video editing targets 32GB), and no SSD
    const ruleCodes = recs.recommendations.map((r) => r.ruleCode);
    expect(ruleCodes).toContain("UPGRADE_PSU_HEADROOM");
    expect(ruleCodes).toContain("WORKLOAD_RAM_CAPACITY");
    expect(ruleCodes).toContain("ADD_PRIMARY_SSD");
    expect(findForbiddenCommercialKeys(recs)).toEqual([]);

    // Recording REJECTED or ACCEPTED decision does NOT mutate state.pc_build_items
    const ramRec = recs.recommendations.find((r) => r.ruleCode === "WORKLOAD_RAM_CAPACITY")!;
    const initialBuildItemCount = state.pc_build_items.length;

    await recordCustomerRecommendationDecision(
      CUST_A,
      {
        buildId: BUILD_1,
        recommendationKey: ramRec.recommendationKey,
        ruleCode: ramRec.ruleCode,
        suggestedComponentId: ramRec.suggestedComponent.id,
        decision: "REJECTED",
      },
      { supabase },
    );

    expect(state.pc_build_items).toHaveLength(initialBuildItemCount);
    const reloadedRecs = await getSmartBuildRecommendations(
      { buildId: BUILD_1, shopSlug: "alpha-pc", items: [] },
      CUST_A,
      { supabase },
    );
    const matchedAfter = reloadedRecs.recommendations.find(
      (r) => r.recommendationKey === ramRec.recommendationKey,
    );
    expect(matchedAfter?.customerDecision).toBe("REJECTED");

    // Saved comparisons CRUD
    const saved = await saveCustomerComparison(
      CUST_A,
      {
        comparisonType: "COMPONENTS",
        title: "AM5 CPU Faceoff",
        categorySlug: "processor",
        itemIds: [CPU_1, CPU_2],
        shopSlug: "alpha-pc",
      },
      { supabase },
    );
    expect(saved.title).toBe("AM5 CPU Faceoff");

    const list = await listCustomerSavedComparisons(CUST_A, { supabase });
    expect(list).toHaveLength(1);

    const del = await deleteCustomerSavedComparison(CUST_A, saved.id, { supabase });
    expect(del.deleted).toBe(true);
    expect(await listCustomerSavedComparisons(CUST_A, { supabase })).toHaveLength(0);
  });
});
