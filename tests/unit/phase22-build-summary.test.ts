import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { prepareBuildSummaryRequestSchema } from "@/lib/validation/build-summary";
import { saveBuildRequestSchema } from "@/lib/validation/builder";
import { assertNoCommercialFields } from "@/lib/validation/catalogue";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import { saveCustomerBuild } from "@/services/builder.service";
import {
  getFinalBuildSummary,
  saveRequirementsAndPrepareSnapshot,
} from "@/services/build-summary.service";
import type { Database } from "@/types/database.types";

const SHOP_ACTIVE_ID = "11111111-1111-4111-8111-111111111101";
const CUST_A_ID = "aaaa1111-1111-4111-8111-111111111111";
const CUST_B_ID = "bbbb2222-2222-4222-8222-222222222222";

const CUST_A: AuthenticatedContext = {
  userId: CUST_A_ID,
  email: "aarav@buildmyrig.in",
  role: "CUSTOMER",
  accountStatus: "ACTIVE",
  fullName: "Aarav Verma",
  shopId: null,
  shopApprovalStatus: null,
  shopMemberRole: null,
};

const CUST_B: AuthenticatedContext = {
  ...CUST_A,
  userId: CUST_B_ID,
  email: "other@buildmyrig.in",
  fullName: "Other User",
};

const SHOP_OWNER_USER: AuthenticatedContext = {
  ...CUST_A,
  role: "SHOP_OWNER",
  shopId: SHOP_ACTIVE_ID,
  shopApprovalStatus: "APPROVED",
  shopMemberRole: "OWNER",
};

const CAT_CPU = "22222222-2222-4222-8222-222222222201";
const CAT_MOBO = "22222222-2222-4222-8222-222222222202";
const CAT_RAM = "22222222-2222-4222-8222-222222222203";
const CAT_SSD = "22222222-2222-4222-8222-222222222204";
const CAT_PSU = "22222222-2222-4222-8222-222222222205";
const CAT_CASE = "22222222-2222-4222-8222-222222222206";
const CAT_GPU = "22222222-2222-4222-8222-222222222207";

const COMP_CPU = "33333333-3333-4333-8333-333333333301";
const COMP_MOBO = "33333333-3333-4333-8333-333333333302";
const COMP_RAM = "33333333-3333-4333-8333-333333333303";
const COMP_SSD = "33333333-3333-4333-8333-333333333304";
const COMP_PSU = "33333333-3333-4333-8333-333333333305";
const COMP_CASE = "33333333-3333-4333-8333-333333333306";
const COMP_GPU_INCOMPATIBLE = "33333333-3333-4333-8333-333333333307";

interface MockDbState {
  profiles: Array<Record<string, unknown>>;
  customer_addresses: Array<Record<string, unknown>>;
  shops: Array<Record<string, unknown>>;
  component_categories: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
  component_images: Array<Record<string, unknown>>;
  shop_components: Array<Record<string, unknown>>;
  pc_builds: Array<Record<string, unknown>>;
  pc_build_items: Array<Record<string, unknown>>;
  audit_logs: Array<Record<string, unknown>>;
  enquiries: Array<Record<string, unknown>>;
}

function createPhase22Supabase(state: MockDbState): SupabaseClient<Database> {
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
        return {
          data: res.data[0] ?? null,
          error: res.data.length === 0 ? { message: "Not found" } : null,
        };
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

function seedPhase22Db(): MockDbState {
  const allComponents = [
    {
      id: COMP_CPU,
      category_id: CAT_CPU,
      slug: "ryzen-7-7800x3d",
      sku_code: "CPU-7800X3D",
      brand: "AMD",
      model_name: "Ryzen 7 7800X3D",
      short_spec_summary: "8C/16T AM5",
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
      category_id: CAT_MOBO,
      slug: "asus-b650-plus",
      sku_code: "MB-B650",
      brand: "ASUS",
      model_name: "TUF B650-Plus",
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
        m2SlotCount: 3,
        sataPorts: 4,
        pcieX16Slots: 1,
      },
      approval_status: "APPROVED",
      is_active: true,
      deleted_at: null,
    },
    {
      id: COMP_RAM,
      category_id: CAT_RAM,
      slug: "gskill-ddr5-32gb",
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
      category_id: CAT_SSD,
      slug: "wd-sn850x-1tb",
      sku_code: "SSD-1TB",
      brand: "WD",
      model_name: "SN850X 1TB",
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
      category_id: CAT_PSU,
      slug: "corsair-rm750e",
      sku_code: "PSU-750",
      brand: "Corsair",
      model_name: "RM750e",
      short_spec_summary: "750W Gold",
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
      category_id: CAT_CASE,
      slug: "lian-li-lancool-216",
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
        supportedMoboFormFactors: ["ATX", "Micro-ATX"],
        supportedPsuFormFactors: ["ATX"],
        maxGpuLengthMm: 350,
        maxCpuCoolerHeightMm: 180,
      },
      approval_status: "APPROVED",
      is_active: true,
      deleted_at: null,
    },
    {
      id: COMP_GPU_INCOMPATIBLE,
      category_id: CAT_GPU,
      slug: "giant-rtx-4090",
      sku_code: "GPU-4090-LG",
      brand: "Zotac",
      model_name: "AMP Extreme 4090",
      short_spec_summary: "365mm GPU",
      socket: null,
      ddr_generation: null,
      form_factor: null,
      tdp_watts: 450,
      peak_watts: 480,
      wattage_rating: null,
      has_igpu: null,
      length_mm: 365,
      height_mm: null,
      specs: { powerConnectors: ["1x 16-pin"], vramGb: 24 },
      approval_status: "APPROVED",
      is_active: true,
      deleted_at: null,
    },
  ];

  return {
    profiles: [
      {
        id: CUST_A_ID,
        role: "CUSTOMER",
        account_status: "ACTIVE",
        full_name: "Aarav Verma",
        email: "aarav@buildmyrig.in",
        phone: "+919876543210",
        email_verified_at: "2026-12-01T00:00:00Z",
        default_city: "Bengaluru",
        default_state: "Karnataka",
        default_pincode: "560002",
        deleted_at: null,
      },
      {
        id: CUST_B_ID,
        role: "CUSTOMER",
        account_status: "ACTIVE",
        full_name: "Other User",
        email: "other@buildmyrig.in",
        phone: null,
        email_verified_at: null,
        default_city: null,
        default_state: null,
        default_pincode: null,
        deleted_at: null,
      },
    ],
    customer_addresses: [],
    shops: [
      {
        id: SHOP_ACTIVE_ID,
        owner_user_id: "55555555-5555-4555-8555-555555555501",
        slug: "alpha-pc-bengaluru",
        name: "Alpha PC Builders",
        description: "Custom workstation shop",
        logo_path: null,
        banner_path: null,
        contact_email: "sales@alphapc.in",
        contact_phone: "+919800011122",
        whatsapp_number: "+919800011122",
        address_line1: "SP Road 42",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560002",
        service_areas: ["Bengaluru"],
        fulfillment_modes: ["LOCAL_PICKUP"],
        business_hours: {},
        latitude: null,
        longitude: null,
        whatsapp_greeting: null,
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
    ],
    component_categories: [
      {
        id: CAT_CPU,
        slug: "processor",
        name: "Processor",
        display_order: 1,
        is_active: true,
        is_required_in_build: true,
        allow_multiple: false,
        max_quantity: 1,
      },
      {
        id: CAT_MOBO,
        slug: "motherboard",
        name: "Motherboard",
        display_order: 2,
        is_active: true,
        is_required_in_build: true,
        allow_multiple: false,
        max_quantity: 1,
      },
      {
        id: CAT_RAM,
        slug: "ram",
        name: "RAM",
        display_order: 3,
        is_active: true,
        is_required_in_build: true,
        allow_multiple: true,
        max_quantity: 4,
      },
      {
        id: CAT_SSD,
        slug: "ssd",
        name: "SSD",
        display_order: 4,
        is_active: true,
        is_required_in_build: false,
        allow_multiple: true,
        max_quantity: 4,
      },
      {
        id: CAT_PSU,
        slug: "psu",
        name: "Power Supply",
        display_order: 5,
        is_active: true,
        is_required_in_build: true,
        allow_multiple: false,
        max_quantity: 1,
      },
      {
        id: CAT_CASE,
        slug: "cabinet",
        name: "Cabinet",
        display_order: 6,
        is_active: true,
        is_required_in_build: true,
        allow_multiple: false,
        max_quantity: 1,
      },
      {
        id: CAT_GPU,
        slug: "gpu",
        name: "Graphics Card",
        display_order: 7,
        is_active: true,
        is_required_in_build: false,
        allow_multiple: false,
        max_quantity: 1,
      },
    ],
    components: allComponents,
    component_images: [],
    shop_components: allComponents.map((c) => ({
      shop_id: SHOP_ACTIVE_ID,
      component_id: c.id,
      availability_status: "AVAILABLE",
      is_enabled: true,
      approval_status: "APPROVED",
    })),
    pc_builds: [],
    pc_build_items: [],
    audit_logs: [],
    enquiries: [],
  };
}

describe("Phase 22 Final PC Build Summary & Enquiry Preparation", () => {
  it("loads complete final summary with prefilled contact, saves requirements cleanly, and prepares Stage 5 snapshot without creating enquiries", async () => {
    const state = seedPhase22Db();
    const supabase = createPhase22Supabase(state);

    const saved = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Dev Workstation Rig",
        purpose: "PROGRAMMING_DEV",
        items: [
          { componentId: COMP_CPU, quantity: 1 },
          { componentId: COMP_MOBO, quantity: 1 },
          { componentId: COMP_RAM, quantity: 1 },
          { componentId: COMP_SSD, quantity: 1 },
          { componentId: COMP_PSU, quantity: 1 },
          { componentId: COMP_CASE, quantity: 1 },
        ],
      }),
      { supabase },
    );

    const summary = await getFinalBuildSummary(CUST_A, saved.build.id, { supabase });
    expect(summary.validation.readinessStatus).toBe("READY_FOR_ENQUIRY");
    expect(summary.validation.canPrepareSnapshot).toBe(true);
    expect(summary.validation.blockingErrors).toEqual([]);
    // Only selected categories are displayed (GPU excluded since not chosen)
    expect(summary.categoryGroups.map((g) => g.categorySlug)).toEqual([
      "processor",
      "motherboard",
      "ram",
      "ssd",
      "psu",
      "cabinet",
    ]);
    // Autofill prefilled cleanly
    expect(summary.effectiveContact.fullName).toBe("Aarav Verma");
    expect(summary.effectiveContact.phone).toBe("+919876543210");
    expect(summary.effectiveContact.email).toBe("aarav@buildmyrig.in");
    expect(summary.effectiveContact.city).toBe("Bengaluru");
    expect(findForbiddenCommercialKeys(summary)).toEqual([]);

    // Step 1: Save requirements draft first
    const draftReq = await saveRequirementsAndPrepareSnapshot(
      CUST_A,
      saved.build.id,
      prepareBuildSummaryRequestSchema.parse({
        prepareSnapshot: false,
        expectedVersion: 1,
        requirements: {
          intendedUsage: "Docker builds and TypeScript mono-repos",
          preferredSoftware: "VS Code, Docker Desktop, PostgreSQL",
          expectedPurchaseTimeframe: "WITHIN_2_WEEKS",
        },
      }),
      { supabase },
    );
    expect(draftReq.prepared).toBe(false);
    expect(draftReq.summary.requirements.intendedUsage).toBe(
      "Docker builds and TypeScript mono-repos",
    );
    expect(draftReq.summary.preparedSnapshot).toBeNull();
    expect(state.enquiries).toHaveLength(0);

    // Step 2: Prepare final snapshot cleanly
    const preparedRes = await saveRequirementsAndPrepareSnapshot(
      CUST_A,
      saved.build.id,
      prepareBuildSummaryRequestSchema.parse({
        prepareSnapshot: true,
        expectedVersion: 1,
        requirements: {
          additionalNotes: "Prefer neat rear cable management",
        },
      }),
      { supabase },
    );
    expect(preparedRes.prepared).toBe(true);
    expect(preparedRes.summary.preparedSnapshot?.snapshotVersion).toBe("22.1.0");
    expect(preparedRes.summary.preparedSnapshot?.items).toHaveLength(6);
    expect(preparedRes.summary.preparedSnapshot?.requirements.intendedUsage).toBe(
      "Docker builds and TypeScript mono-repos",
    );
    expect(preparedRes.summary.preparedSnapshot?.requirements.additionalNotes).toBe(
      "Prefer neat rear cable management",
    );
    expect(findForbiddenCommercialKeys(preparedRes.summary.preparedSnapshot)).toEqual([]);
    expect(state.enquiries).toHaveLength(0);
    expect(state.audit_logs.map((a) => a.action)).toContain("BUILD_PREPARED_FOR_ENQUIRY");
  });

  it("blocks snapshot preparation on suspended shops, unavailable/deleted parts, incomplete configs, and hardware conflicts while preserving requirements", async () => {
    const state = seedPhase22Db();
    const supabase = createPhase22Supabase(state);

    // Create build WITH giant GPU that exceeds cabinet clearance
    const saved = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Heavy 4090 Build",
        purpose: "GAMING",
        items: [
          { componentId: COMP_CPU, quantity: 1 },
          { componentId: COMP_MOBO, quantity: 1 },
          { componentId: COMP_RAM, quantity: 1 },
          { componentId: COMP_SSD, quantity: 1 },
          { componentId: COMP_PSU, quantity: 1 },
          { componentId: COMP_CASE, quantity: 1 },
          { componentId: COMP_GPU_INCOMPATIBLE, quantity: 1 },
        ],
      }),
      { supabase },
    );

    // Clear GPU conflict by removing GPU? No, check blockers first!
    const conflictSummary = await getFinalBuildSummary(CUST_A, saved.build.id, { supabase });
    expect(conflictSummary.validation.readinessStatus).toBe("COMPATIBILITY_ISSUES_FOUND");
    expect(conflictSummary.validation.canPrepareSnapshot).toBe(false);
    expect(
      conflictSummary.validation.blockingErrors.some((e) => e.code === "GPU_CABINET_CLEARANCE"),
    ).toBe(true);

    // Requirements draft still saves even with blockers, while prepareSnapshot is rejected!
    const draftSaved = await saveRequirementsAndPrepareSnapshot(
      CUST_A,
      saved.build.id,
      prepareBuildSummaryRequestSchema.parse({
        prepareSnapshot: false,
        requirements: { gamingRequirements: "4K 120fps Cyberpunk" },
      }),
      { supabase },
    );
    expect(draftSaved.summary.requirements.gamingRequirements).toBe("4K 120fps Cyberpunk");

    await expect(
      saveRequirementsAndPrepareSnapshot(
        CUST_A,
        saved.build.id,
        prepareBuildSummaryRequestSchema.parse({ prepareSnapshot: true }),
        { supabase },
      ),
    ).rejects.toThrow();

    // Mark shop suspended and SSD out of stock + soft-delete CPU -> all blockers surfaced without silently deleting parts
    state.shops[0]!.approval_status = "SUSPENDED";
    state.shop_components.find((s) => s.component_id === COMP_SSD)!.availability_status =
      "OUT_OF_STOCK";
    state.components.find((c) => c.id === COMP_CPU)!.deleted_at = "2026-12-12T00:00:00Z";

    const degraded = await getFinalBuildSummary(CUST_A, saved.build.id, { supabase });
    expect(degraded.shopReview.status).toBe("SUSPENDED");
    expect(degraded.categoryGroups.flatMap((g) => g.items).some((i) => i.masterRemoved)).toBe(true);
    expect(degraded.validation.blockingErrors.some((e) => e.code === "SHOP_SUSPENDED")).toBe(true);
    expect(
      degraded.validation.blockingErrors.some((e) => e.code === "COMPONENT_DELETED_OR_UNAPPROVED"),
    ).toBe(true);
  });

  it("enforces manual-review acknowledgement, optimistic concurrency control, customer ownership isolation, and commercial key rejection", async () => {
    const state = seedPhase22Db();
    const supabase = createPhase22Supabase(state);

    // Create build that requires manual review (GAMING without GPU triggers PURPOSE_GPU_ADVISORY)
    const saved = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Gaming IGPU Starter",
        purpose: "GAMING",
        items: [
          { componentId: COMP_CPU, quantity: 1 },
          { componentId: COMP_MOBO, quantity: 1 },
          { componentId: COMP_RAM, quantity: 1 },
          { componentId: COMP_SSD, quantity: 1 },
          { componentId: COMP_PSU, quantity: 1 },
          { componentId: COMP_CASE, quantity: 1 },
        ],
      }),
      { supabase },
    );

    const summary = await getFinalBuildSummary(CUST_A, saved.build.id, { supabase });
    expect(summary.validation.readinessStatus).toBe("MANUAL_REVIEW_REQUIRED");
    expect(summary.validation.requiresManualReviewAcknowledgement).toBe(true);

    // Without acknowledgement -> blocked
    await expect(
      saveRequirementsAndPrepareSnapshot(
        CUST_A,
        saved.build.id,
        prepareBuildSummaryRequestSchema.parse({
          prepareSnapshot: true,
          acknowledgeManualReview: false,
        }),
        { supabase },
      ),
    ).rejects.toThrow();

    // Concurrent edit version mismatch -> blocked cleanly (409)
    await expect(
      saveRequirementsAndPrepareSnapshot(
        CUST_A,
        saved.build.id,
        prepareBuildSummaryRequestSchema.parse({
          prepareSnapshot: true,
          acknowledgeManualReview: true,
          expectedVersion: 99,
        }),
        { supabase },
      ),
    ).rejects.toThrow(/another tab or session/i);

    // With acknowledgement & matching version -> prepared cleanly
    const okPrep = await saveRequirementsAndPrepareSnapshot(
      CUST_A,
      saved.build.id,
      prepareBuildSummaryRequestSchema.parse({
        prepareSnapshot: true,
        acknowledgeManualReview: true,
        expectedVersion: 1,
      }),
      { supabase },
    );
    expect(okPrep.prepared).toBe(true);

    // Isolation checks: Customer B & Shop Owner denied
    await expect(getFinalBuildSummary(CUST_B, saved.build.id, { supabase })).rejects.toThrow();
    await expect(
      saveRequirementsAndPrepareSnapshot(
        CUST_B,
        saved.build.id,
        prepareBuildSummaryRequestSchema.parse({ prepareSnapshot: false }),
        { supabase },
      ),
    ).rejects.toThrow();
    await expect(
      getFinalBuildSummary(SHOP_OWNER_USER, saved.build.id, { supabase }),
    ).rejects.toThrow();

    // Price injection guard
    expect(() => assertNoCommercialFields({ purchase_price_paise: 12000 })).toThrow();
  });
});
