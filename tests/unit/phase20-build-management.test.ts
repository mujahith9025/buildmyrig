import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { resolveBuildWorkflowStatus } from "@/lib/builder/selection-rules";
import {
  assertNoClientBuildSpoofFields,
  renameBuildRequestSchema,
  saveBuildRequestSchema,
} from "@/lib/validation/builder";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import {
  deleteCustomerBuild,
  duplicateCustomerBuild,
  getCustomerBuildDetail,
  hydrateBuilderWorkspace,
  listCustomerSavedBuilds,
  renameCustomerBuild,
  saveCustomerBuild,
} from "@/services/builder.service";
import type { Database } from "@/types/database.types";

const SHOP_A_ID = "11111111-1111-4111-8111-111111111101";
const SHOP_B_ID = "11111111-1111-4111-8111-111111111102";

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

const SHOP_OWNER_USER: AuthenticatedContext = {
  ...CUST_A,
  role: "SHOP_OWNER",
  shopId: SHOP_A_ID,
  shopApprovalStatus: "APPROVED",
  shopMemberRole: "OWNER",
};

const CAT_CPU_ID = "22222222-2222-4222-8222-222222222201";
const CAT_MOBO_ID = "22222222-2222-4222-8222-222222222202";
const CAT_RAM_ID = "22222222-2222-4222-8222-222222222203";
const CAT_SSD_ID = "22222222-2222-4222-8222-222222222204";
const CAT_PSU_ID = "22222222-2222-4222-8222-222222222205";
const CAT_CASE_ID = "22222222-2222-4222-8222-222222222206";

const COMP_CPU = "33333333-3333-4333-8333-333333333301";
const COMP_MOBO = "33333333-3333-4333-8333-333333333302";
const COMP_RAM = "33333333-3333-4333-8333-333333333303";
const COMP_SSD = "33333333-3333-4333-8333-333333333304";
const COMP_PSU = "33333333-3333-4333-8333-333333333305";
const COMP_CASE = "33333333-3333-4333-8333-333333333306";

interface MockDbState {
  shops: Array<Record<string, unknown>>;
  component_categories: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
  component_images: Array<Record<string, unknown>>;
  shop_components: Array<Record<string, unknown>>;
  pc_builds: Array<Record<string, unknown>>;
  pc_build_items: Array<Record<string, unknown>>;
  audit_logs: Array<Record<string, unknown>>;
}

function createPhase20Supabase(state: MockDbState): SupabaseClient<Database> {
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
        const items = Array.isArray(payload) ? payload : [payload];
        const created = items.map((item) => ({
          id: `99999999-9999-4999-8999-${String(++seq).padStart(12, "0")}`,
          deleted_at: null,
          created_at: now,
          updated_at: now,
          ...(item as Record<string, unknown>),
        }));
        rows.push(...created);
        return { data: created, error: null };
      }

      if (op === "update" && payload) {
        const updated: Array<Record<string, unknown>> = [];
        for (let i = 0; i < rows.length; i += 1) {
          const cur = rows[i];
          if (cur && filters.every((fn) => fn(cur))) {
            const next = { ...cur, ...(payload as Record<string, unknown>), updated_at: now };
            rows[i] = next;
            updated.push(next);
          }
        }
        return { data: updated, error: null };
      }

      if (op === "delete") {
        state[table] = rows.filter((row) => !filters.every((fn) => fn(row)));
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

function seedPhase20Db(): MockDbState {
  const allComponents = [
    {
      id: COMP_CPU,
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
      id: COMP_MOBO,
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
      id: COMP_RAM,
      category_id: CAT_RAM_ID,
      slug: "ddr5-32gb",
      sku_code: "RAM-32",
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
      slug: "sn850x-1tb",
      sku_code: "SSD-1TB",
      brand: "WD",
      model_name: "SN850X 1TB",
      short_spec_summary: "Gen4",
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
      slug: "rm750e",
      sku_code: "PSU-750",
      brand: "Corsair",
      model_name: "RM750e",
      short_spec_summary: "750W",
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
      slug: "lancool-216",
      sku_code: "CASE-216",
      brand: "Lian Li",
      model_name: "Lancool 216",
      short_spec_summary: "ATX Case",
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
        supportedMoboFormFactors: ["ATX"],
        supportedPsuFormFactors: ["ATX"],
        maxGpuLengthMm: 392,
        maxCpuCoolerHeightMm: 180,
      },
      approval_status: "APPROVED",
      is_active: true,
      deleted_at: null,
    },
  ];

  const stockRows = [
    ...allComponents.map((c) => ({
      shop_id: SHOP_A_ID,
      component_id: c.id,
      availability_status: "AVAILABLE",
      is_enabled: true,
      approval_status: "APPROVED",
    })),
    {
      shop_id: SHOP_B_ID,
      component_id: COMP_CPU,
      availability_status: "AVAILABLE",
      is_enabled: true,
      approval_status: "APPROVED",
    },
  ];

  return {
    shops: [
      {
        id: SHOP_A_ID,
        slug: "alpha-pc-bengaluru",
        name: "Alpha PC Builders",
        contact_email: "a@shop.in",
        contact_phone: "+919800011122",
        whatsapp_number: "+919800011122",
        address_line1: "SP Road",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560002",
        service_areas: ["Bengaluru"],
        fulfillment_modes: ["LOCAL_PICKUP"],
        business_hours: {},
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: SHOP_B_ID,
        slug: "zenith-rig-chennai",
        name: "Zenith Rig Studio",
        contact_email: "b@shop.in",
        contact_phone: "+919800033344",
        whatsapp_number: "+919800033344",
        address_line1: "Ritchie St",
        city: "Chennai",
        state: "Tamil Nadu",
        pincode: "600002",
        service_areas: ["Chennai"],
        fulfillment_modes: ["LOCAL_PICKUP"],
        business_hours: {},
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
    ],
    components: allComponents,
    component_images: [],
    shop_components: stockRows,
    pc_builds: [],
    pc_build_items: [],
    audit_logs: [],
  };
}

describe("Phase 20 Customer Build Saving, Versioning, Duplicate, Rename & Snapshot Security", () => {
  it("computes real workflow statuses and creates independent multi-shop builds with incrementing versions", async () => {
    const state = seedPhase20Db();
    const supabase = createPhase20Supabase(state);

    expect(
      resolveBuildWorkflowStatus({
        itemCount: 1,
        isCoreComplete: false,
        visualState: "MISSING_COMPONENTS",
      }),
    ).toBe("INCOMPLETE");

    // Incomplete build saved -> NOT marked READY_FOR_ENQUIRY
    const partial = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "zenith-rig-chennai",
        name: "Workstation",
        items: [{ componentId: COMP_CPU, quantity: 1 }],
      }),
      { supabase },
    );
    expect(partial.build.workflowStatus).toBe("INCOMPLETE");
    expect(partial.build.shop?.slug).toBe("zenith-rig-chennai");
    expect(partial.build.version).toBe(1);

    // Complete build at Shop A -> READY_FOR_ENQUIRY
    const complete = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Full AM5 Build",
        purpose: "PROGRAMMING_DEV",
        items: [
          { componentId: COMP_CPU, quantity: 1 },
          { componentId: COMP_MOBO, quantity: 1 },
          { componentId: COMP_RAM, quantity: 2 },
          { componentId: COMP_SSD, quantity: 1 },
          { componentId: COMP_PSU, quantity: 1 },
          { componentId: COMP_CASE, quantity: 1 },
        ],
      }),
      { supabase },
    );
    expect(complete.build.workflowStatus).toBe("READY_FOR_ENQUIRY");
    expect(complete.build.version).toBe(1);

    // Edit increments version cleanly
    const edited = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        buildId: complete.build.id,
        shopSlug: "alpha-pc-bengaluru",
        name: "Full AM5 Build",
        purpose: "PROGRAMMING_DEV",
        items: [
          { componentId: COMP_CPU, quantity: 1 },
          { componentId: COMP_MOBO, quantity: 1 },
          { componentId: COMP_RAM, quantity: 2 },
          { componentId: COMP_SSD, quantity: 2 },
          { componentId: COMP_PSU, quantity: 1 },
          { componentId: COMP_CASE, quantity: 1 },
        ],
      }),
      { supabase },
    );
    expect(edited.build.version).toBe(2);
    expect(edited.build.totalQuantity).toBe(8);
    expect(state.audit_logs.map((a) => a.action)).toContain("BUILD_UPDATED");
    expect(findForbiddenCommercialKeys(edited)).toEqual([]);
  });

  it("duplicates and renames builds safely while keeping originals independent and disambiguating colliding names", async () => {
    const state = seedPhase20Db();
    const supabase = createPhase20Supabase(state);

    const orig = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Creator Rig",
        items: [
          { componentId: COMP_CPU, quantity: 1 },
          { componentId: COMP_SSD, quantity: 2 },
        ],
      }),
      { supabase },
    );

    const copy1 = await duplicateCustomerBuild(CUST_A, orig.build.id, undefined, { supabase });
    expect(copy1.id).not.toBe(orig.build.id);
    expect(copy1.name).toBe("Copy of Creator Rig");
    expect(copy1.duplicatedFromBuildId).toBe(orig.build.id);
    expect(copy1.version).toBe(1);
    expect(copy1.totalQuantity).toBe(3);
    expect(copy1.shop?.id).toBe(SHOP_A_ID);

    // Second duplicate auto-suffixes without error
    const copy2 = await duplicateCustomerBuild(CUST_A, orig.build.id, undefined, { supabase });
    expect(copy2.name).toBe("Copy of Creator Rig (2)");

    // Editing / renaming copy1 leaves orig intact
    const renamedCopy = await renameCustomerBuild(
      CUST_A,
      copy1.id,
      renameBuildRequestSchema.parse({ name: "Creator Rig" }).name,
      { supabase },
    );
    expect(renamedCopy.name).toBe("Creator Rig (2)");

    await deleteCustomerBuild(CUST_A, copy1.id, { supabase });
    const origDetail = await getCustomerBuildDetail(CUST_A, orig.build.id, { supabase });
    expect(origDetail.name).toBe("Creator Rig");
    expect(origDetail.totalQuantity).toBe(3);
    expect(state.audit_logs.map((a) => a.action)).toEqual([
      "BUILD_SAVED",
      "BUILD_DUPLICATED",
      "BUILD_DUPLICATED",
      "BUILD_RENAMED",
      "BUILD_ARCHIVED",
    ]);
  });

  it("preserves original saved configuration and snapshots when stock or master catalogue changes later", async () => {
    const state = seedPhase20Db();
    const supabase = createPhase20Supabase(state);

    const saved = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Snapshot Test Rig",
        items: [
          { componentId: COMP_CPU, quantity: 1 },
          { componentId: COMP_SSD, quantity: 1 },
        ],
      }),
      { supabase },
    );

    // Simulate SSD becoming OUT_OF_STOCK and CPU master record being renamed/updated
    state.shop_components[3]!.availability_status = "OUT_OF_STOCK";
    state.components[0]!.model_name = "Ryzen 7 7800X3D Rev 2";

    // Reopening saved build preserves both items cleanly in workspace & flags unavailable SSD
    const reopened = await hydrateBuilderWorkspace(
      CUST_A,
      { buildId: saved.build.id },
      { supabase },
    );
    expect(reopened.items).toHaveLength(2);
    expect(reopened.unavailableRemoved).toHaveLength(1);
    expect(reopened.unavailableRemoved[0]?.componentId).toBe(COMP_SSD);
    expect(reopened.unavailableRemoved[0]?.reason).toBe("OUT_OF_STOCK");
    expect(reopened.workflowStatus).toBe("INCOMPATIBLE");

    // Detail page detects master update while preserving snapshot model_name
    const detail = await getCustomerBuildDetail(CUST_A, saved.build.id, { supabase });
    const cpuItem = detail.items.find((i) => i.componentId === COMP_CPU);
    expect(cpuItem?.snapshot.modelName).toBe("Ryzen 7 7800X3D");
    expect(cpuItem?.masterUpdatedSinceSnapshot).toBe(true);
  });

  it("blocks cross-customer access, non-customer roles, client ownership spoofing, and price leaks", async () => {
    const state = seedPhase20Db();
    const supabase = createPhase20Supabase(state);

    expect(() => assertNoClientBuildSpoofFields({ customerId: CUST_B.userId })).toThrow();
    expect(() => assertNoClientBuildSpoofFields({ version: 99 })).toThrow();
    expect(() => assertNoClientBuildSpoofFields({ workflowStatus: "READY_FOR_ENQUIRY" })).toThrow();

    const savedA = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Private A Rig",
        items: [{ componentId: COMP_CPU, quantity: 1 }],
      }),
      { supabase },
    );

    // Shop owner cannot read customer builds directly through customer APIs
    await expect(listCustomerSavedBuilds(SHOP_OWNER_USER, { supabase })).rejects.toMatchObject({
      status: 403,
    });

    // Customer B cannot view, rename, duplicate, edit, or delete Customer A's build
    await expect(
      getCustomerBuildDetail(CUST_B, savedA.build.id, { supabase }),
    ).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      renameCustomerBuild(CUST_B, savedA.build.id, "Stolen Name", { supabase }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      duplicateCustomerBuild(CUST_B, savedA.build.id, undefined, { supabase }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(deleteCustomerBuild(CUST_B, savedA.build.id, { supabase })).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      saveCustomerBuild(
        CUST_B,
        saveBuildRequestSchema.parse({
          buildId: savedA.build.id,
          shopSlug: "alpha-pc-bengaluru",
          name: "Overwrite Attempt",
          items: [{ componentId: COMP_CPU, quantity: 1 }],
        }),
        { supabase },
      ),
    ).rejects.toMatchObject({ status: 404 });
  });
});
