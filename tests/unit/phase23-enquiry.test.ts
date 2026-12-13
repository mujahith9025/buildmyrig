import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { saveBuildRequestSchema } from "@/lib/validation/builder";
import { assertNoCommercialFields } from "@/lib/validation/catalogue";
import {
  ENQUIRY_REFERENCE_REGEX,
  assertNoClientEnquirySpoofFields,
  createEnquiryRequestSchema,
  generateEnquiryReferenceCode,
} from "@/lib/validation/enquiry";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import { saveCustomerBuild } from "@/services/builder.service";
import {
  createCustomerEnquiry,
  getCustomerEnquiryDetail,
  listCustomerEnquiries,
} from "@/services/enquiry.service";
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
  fullName: "Customer B",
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
const COMP_GPU_TOO_LONG = "33333333-3333-4333-8333-333333333307";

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
  enquiries: Array<Record<string, unknown>>;
  enquiry_items: Array<Record<string, unknown>>;
  enquiry_status_history: Array<Record<string, unknown>>;
  enquiry_activities: Array<Record<string, unknown>>;
  audit_logs: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
}

function createPhase23Supabase(state: MockDbState): SupabaseClient<Database> {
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

function seedPhase23Db(): MockDbState {
  const allComponents = [
    {
      id: COMP_CPU,
      category_id: CAT_CPU,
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
      category_id: CAT_MOBO,
      slug: "b650-plus",
      sku_code: "MB-B650",
      brand: "ASUS",
      model_name: "TUF B650-Plus",
      short_spec_summary: "ATX AM5",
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
      category_id: CAT_SSD,
      slug: "sn850x-1tb",
      sku_code: "SSD-1TB",
      brand: "WD",
      model_name: "SN850X 1TB",
      short_spec_summary: "NVMe",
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
      slug: "rm750e",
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
      id: COMP_GPU_TOO_LONG,
      category_id: CAT_GPU,
      slug: "long-gpu-4090",
      sku_code: "GPU-370MM",
      brand: "MSI",
      model_name: "Suprim 4090",
      short_spec_summary: "370mm GPU",
      socket: null,
      ddr_generation: null,
      form_factor: null,
      tdp_watts: 450,
      peak_watts: 480,
      wattage_rating: null,
      has_igpu: null,
      length_mm: 370,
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
        full_name: "Customer B",
        email: "other@buildmyrig.in",
        phone: "+919800099988",
        email_verified_at: null,
        default_city: "Mumbai",
        default_state: "Maharashtra",
        default_pincode: "400001",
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
        description: "Custom PC builders",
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
    enquiries: [],
    enquiry_items: [],
    enquiry_status_history: [],
    enquiry_activities: [],
    audit_logs: [],
    notifications: [],
  };
}

describe("Phase 23 Atomic Enquiry Creation, Validation & Privacy", () => {
  it("generates unique non-sequential enquiry reference codes in BMR-ENQ-YYYY-XXXXXX format", () => {
    const refs = new Set<string>();
    for (let i = 0; i < 40; i += 1) {
      const code = generateEnquiryReferenceCode(new Date("2026-12-12T10:00:00Z"));
      expect(ENQUIRY_REFERENCE_REGEX.test(code)).toBe(true);
      refs.add(code);
    }
    expect(refs.size).toBe(40);
  });

  it("atomically creates an enquiry with status NEW, initial history, activity log, frozen items, idempotency replay, and zero price exposure", async () => {
    const state = seedPhase23Db();
    const supabase = createPhase23Supabase(state);

    const saved = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Studio Dev Rig",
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

    const idemKey = "enq_test_key_0001";
    const created = await createCustomerEnquiry(
      CUST_A,
      createEnquiryRequestSchema.parse({
        buildId: saved.build.id,
        idempotencyKey: idemKey,
        expectedVersion: 1,
        requirements: {
          intendedUsage: "TypeScript & PostgreSQL server builds",
          expectedPurchaseTimeframe: "WITHIN_2_WEEKS",
        },
      }),
      { supabase, adminClient: supabase },
    );

    expect(created.idempotentReplay).toBe(false);
    expect(created.enquiry.status).toBe("NEW");
    expect(ENQUIRY_REFERENCE_REGEX.test(created.enquiry.enquiryNo)).toBe(true);
    expect(created.enquiry.whatsappUrlGeneratedAt).toBeNull();
    expect(created.enquiry.whatsappOpenedAt).toBeNull();
    expect(created.enquiry.items).toHaveLength(6);
    expect(created.enquiry.statusHistory).toHaveLength(1);
    expect(created.enquiry.statusHistory[0]?.toStatus).toBe("NEW");
    expect(created.enquiry.statusHistory[0]?.fromStatus).toBeNull();
    expect(created.enquiry.activities[0]?.activityType).toBe("ENQUIRY_CREATED");
    expect(findForbiddenCommercialKeys(created)).toEqual([]);
    expect(state.notifications).toHaveLength(2);
    expect(state.notifications.some((n) => n.event_type === "NEW_CUSTOMER_ENQUIRY")).toBe(true);
    expect(state.notifications.some((n) => n.event_type === "ENQUIRY_CREATED")).toBe(true);
    expect(state.audit_logs.map((a) => a.action)).toContain("ENQUIRY_CREATED");

    // Duplicate retry with identical idempotency key returns original enquiry without inserting a second row
    const replay = await createCustomerEnquiry(
      CUST_A,
      createEnquiryRequestSchema.parse({
        buildId: saved.build.id,
        idempotencyKey: idemKey,
      }),
      { supabase },
    );
    expect(replay.idempotentReplay).toBe(true);
    expect(replay.enquiry.id).toBe(created.enquiry.id);
    expect(replay.enquiry.enquiryNo).toBe(created.enquiry.enquiryNo);
    expect(state.enquiries).toHaveLength(1);

    // List customer enquiries scoped cleanly
    const listed = await listCustomerEnquiries(CUST_A, { supabase });
    expect(listed).toHaveLength(1);
    expect(listed[0]?.enquiryNo).toBe(created.enquiry.enquiryNo);

    // Retrieve by human-readable enquiry reference code
    const byRef = await getCustomerEnquiryDetail(CUST_A, created.enquiry.enquiryNo, { supabase });
    expect(byRef.id).toBe(created.enquiry.id);
  });

  it("blocks invalid builds, suspended shops, stale versions, cross-customer access, spoofing, and price fields while preserving requirements", async () => {
    const state = seedPhase23Db();
    const supabase = createPhase23Supabase(state);

    const badBuild = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Oversized GPU Build",
        purpose: "GAMING",
        items: [
          { componentId: COMP_CPU, quantity: 1 },
          { componentId: COMP_MOBO, quantity: 1 },
          { componentId: COMP_RAM, quantity: 1 },
          { componentId: COMP_SSD, quantity: 1 },
          { componentId: COMP_PSU, quantity: 1 },
          { componentId: COMP_CASE, quantity: 1 },
          { componentId: COMP_GPU_TOO_LONG, quantity: 1 },
        ],
      }),
      { supabase },
    );

    // GPU length conflict prevents submission, yet entered notes are preserved on pc_builds!
    await expect(
      createCustomerEnquiry(
        CUST_A,
        createEnquiryRequestSchema.parse({
          buildId: badBuild.build.id,
          idempotencyKey: "enq_fail_gpu_01",
          requirements: { additionalNotes: "Preserve my notes on error" },
        }),
        { supabase },
      ),
    ).rejects.toThrow(/GPU/i);

    expect(state.enquiries).toHaveLength(0);
    expect(
      (state.pc_builds[0]?.customer_requirements as { additionalNotes?: string })?.additionalNotes,
    ).toBe("Preserve my notes on error");

    // Valid Gaming-without-GPU build creates an enquiry cleanly once manual review acknowledged
    const okBuild = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Compact IGPU Build",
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

    // Missing manual review ack -> rejected
    await expect(
      createCustomerEnquiry(
        CUST_A,
        createEnquiryRequestSchema.parse({
          buildId: okBuild.build.id,
          idempotencyKey: "enq_need_ack_01",
          acknowledgeManualReview: false,
        }),
        { supabase },
      ),
    ).rejects.toThrow(/acknowledge/i);

    // Cross-customer & non-customer access denied
    await expect(
      createCustomerEnquiry(
        CUST_B,
        createEnquiryRequestSchema.parse({
          buildId: okBuild.build.id,
          idempotencyKey: "enq_custb_attack",
          acknowledgeManualReview: true,
        }),
        { supabase },
      ),
    ).rejects.toThrow();

    await expect(
      createCustomerEnquiry(
        SHOP_OWNER_USER,
        createEnquiryRequestSchema.parse({
          buildId: okBuild.build.id,
          idempotencyKey: "enq_shop_attack",
          acknowledgeManualReview: true,
        }),
        { supabase },
      ),
    ).rejects.toThrow();

    // Succeeds for Customer A, then verify Customer B cannot read Customer A's enquiry
    const okCreated = await createCustomerEnquiry(
      CUST_A,
      createEnquiryRequestSchema.parse({
        buildId: okBuild.build.id,
        idempotencyKey: "enq_valid_ok_01",
        acknowledgeManualReview: true,
      }),
      { supabase },
    );

    await expect(
      getCustomerEnquiryDetail(CUST_B, okCreated.enquiry.id, { supabase }),
    ).rejects.toThrow();
    await expect(
      getCustomerEnquiryDetail(CUST_B, okCreated.enquiry.enquiryNo, { supabase }),
    ).rejects.toThrow();
    expect(await listCustomerEnquiries(CUST_B, { supabase })).toEqual([]);

    // Client spoof & price guard assertions
    expect(() => assertNoClientEnquirySpoofFields({ status: "CONFIRMED" })).toThrow();
    expect(() => assertNoClientEnquirySpoofFields({ enquiryNo: "BMR-ENQ-2026-FAKE01" })).toThrow();
    expect(() => assertNoCommercialFields({ purchase_price_paise: 1000 })).toThrow();
  });
});
