import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { saveBuildRequestSchema } from "@/lib/validation/builder";
import { createEnquiryRequestSchema } from "@/lib/validation/enquiry";
import {
  assertNoClientCrossShopSpoofFields,
  shopEnquiryActionSchema,
  shopEnquiryFilterSchema,
} from "@/lib/validation/shop-enquiry";
import { saveCustomerBuild } from "@/services/builder.service";
import { createCustomerEnquiry } from "@/services/enquiry.service";
import {
  getShopEnquiryDashboardMetrics,
  getShopEnquiryDetail,
  listShopEnquiries,
  performShopEnquiryAction,
} from "@/services/shop-enquiry.service";
import type { Database } from "@/types/database.types";

const SHOP_A_ID = "11111111-1111-4111-8111-111111111101";
const SHOP_B_ID = "11111111-1111-4111-8111-111111111102";
const CUST_A_ID = "aaaa1111-1111-4111-8111-111111111111";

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

const SHOP_A_OWNER: AuthenticatedContext = {
  userId: "55555555-5555-4555-8555-555555555501",
  email: "ownerA@alphapc.in",
  role: "SHOP_OWNER",
  accountStatus: "ACTIVE",
  fullName: "Owner A",
  shopId: SHOP_A_ID,
  shopApprovalStatus: "APPROVED",
  shopMemberRole: "OWNER",
};

const SHOP_A_MANAGER: AuthenticatedContext = {
  ...SHOP_A_OWNER,
  userId: "55555555-5555-4555-8555-555555555502",
  email: "managerA@alphapc.in",
  fullName: "Manager A",
  shopMemberRole: "MANAGER",
};

const SHOP_A_STAFF: AuthenticatedContext = {
  ...SHOP_A_OWNER,
  userId: "55555555-5555-4555-8555-555555555503",
  email: "staffA@alphapc.in",
  fullName: "Staff A",
  shopMemberRole: "STAFF",
};

const SHOP_B_OWNER: AuthenticatedContext = {
  ...SHOP_A_OWNER,
  userId: "66666666-6666-4666-8666-666666666601",
  email: "ownerB@zenithpc.in",
  fullName: "Owner B",
  shopId: SHOP_B_ID,
};

const SHOP_SUSPENDED_OWNER: AuthenticatedContext = {
  ...SHOP_A_OWNER,
  shopApprovalStatus: "SUSPENDED",
};

const CAT_CPU = "22222222-2222-4222-8222-222222222201";
const CAT_MOBO = "22222222-2222-4222-8222-222222222202";
const CAT_RAM = "22222222-2222-4222-8222-222222222203";
const CAT_SSD = "22222222-2222-4222-8222-222222222204";
const CAT_PSU = "22222222-2222-4222-8222-222222222205";
const CAT_CASE = "22222222-2222-4222-8222-222222222206";

const COMP_CPU = "33333333-3333-4333-8333-333333333301";
const COMP_MOBO = "33333333-3333-4333-8333-333333333302";
const COMP_RAM = "33333333-3333-4333-8333-333333333303";
const COMP_SSD = "33333333-3333-4333-8333-333333333304";
const COMP_PSU = "33333333-3333-4333-8333-333333333305";
const COMP_CASE = "33333333-3333-4333-8333-333333333306";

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
  enquiry_internal_notes: Array<Record<string, unknown>>;
  audit_logs: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
}

function createPhase25Supabase(state: MockDbState): SupabaseClient<Database> {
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

function seedPhase25Db(): MockDbState {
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
    ],
    customer_addresses: [],
    shops: [
      {
        id: SHOP_A_ID,
        owner_user_id: SHOP_A_OWNER.userId,
        slug: "alpha-pc-bengaluru",
        name: "Alpha PC Builders",
        description: "Shop A",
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
      {
        id: SHOP_B_ID,
        owner_user_id: SHOP_B_OWNER.userId,
        slug: "zenith-pc-chennai",
        name: "Zenith Rig Studio",
        description: "Shop B",
        logo_path: null,
        banner_path: null,
        contact_email: "sales@zenithpc.in",
        contact_phone: "+919800033344",
        whatsapp_number: "+919800033344",
        address_line1: "Ritchie St 10",
        city: "Chennai",
        state: "Tamil Nadu",
        pincode: "600002",
        service_areas: ["Chennai"],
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
    ],
    components: allComponents,
    component_images: [],
    shop_components: [
      ...allComponents.map((c) => ({
        shop_id: SHOP_A_ID,
        component_id: c.id,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      })),
      ...allComponents.map((c) => ({
        shop_id: SHOP_B_ID,
        component_id: c.id,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      })),
    ],
    pc_builds: [],
    pc_build_items: [],
    enquiries: [],
    enquiry_items: [],
    enquiry_status_history: [],
    enquiry_activities: [],
    enquiry_internal_notes: [],
    audit_logs: [],
    notifications: [],
  };
}

describe("Phase 25 Shop Owner Dashboard, Enquiry Inbox, Staff Permissions & Data Isolation", () => {
  it("computes real shop-scoped enquiry metrics and supports search, filtering, sorting, and follow-ups", async () => {
    const state = seedPhase25Db();
    const supabase = createPhase25Supabase(state);

    // Seed two builds/enquiries for Shop A and one for Shop B
    const buildA1 = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Alpha Dev Box",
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

    const buildA2 = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Alpha Office Box",
        purpose: "OFFICE_PRODUCTIVITY",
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

    const buildB1 = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "zenith-pc-chennai",
        name: "Zenith Secret Rig",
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

    const enqA1 = await createCustomerEnquiry(
      CUST_A,
      createEnquiryRequestSchema.parse({
        buildId: buildA1.build.id,
        idempotencyKey: "shop25_a1",
      }),
      { supabase },
    );

    const enqA2 = await createCustomerEnquiry(
      CUST_A,
      createEnquiryRequestSchema.parse({
        buildId: buildA2.build.id,
        idempotencyKey: "shop25_a2",
      }),
      { supabase },
    );

    const enqB1 = await createCustomerEnquiry(
      CUST_A,
      createEnquiryRequestSchema.parse({
        buildId: buildB1.build.id,
        idempotencyKey: "shop25_b1",
      }),
      { supabase },
    );

    // Schedule due follow-up & update status on enqA1
    await performShopEnquiryAction(
      SHOP_A_OWNER,
      enqA1.enquiry.id,
      shopEnquiryActionSchema.parse({
        action: "SCHEDULE_FOLLOW_UP",
        nextFollowUpAt: new Date(Date.now() - 3600_000).toISOString(),
      }),
      { supabase },
    );
    for (const nextStatus of ["CONTACTED", "QUOTATION_SHARED", "CONFIRMED"] as const) {
      await performShopEnquiryAction(
        SHOP_A_OWNER,
        enqA1.enquiry.id,
        shopEnquiryActionSchema.parse({
          action: "UPDATE_STATUS",
          toStatus: nextStatus,
        }),
        { supabase },
      );
    }

    // Shop A metrics include ONLY Shop A's 2 enquiries (never Shop B's!)
    const metricsA = await getShopEnquiryDashboardMetrics(SHOP_A_OWNER, { supabase });
    expect(metricsA.totalEnquiries).toBe(2);
    expect(metricsA.newCount).toBe(1);
    expect(metricsA.confirmedCount).toBe(1);
    expect(metricsA.pendingFollowUpsCount).toBe(1);

    // Shop B metrics see ONLY Shop B's 1 enquiry
    const metricsB = await getShopEnquiryDashboardMetrics(SHOP_B_OWNER, { supabase });
    expect(metricsB.totalEnquiries).toBe(1);
    expect(metricsB.newCount).toBe(1);

    // Search & Filters on Shop A inbox
    const byRef = await listShopEnquiries(
      SHOP_A_OWNER,
      shopEnquiryFilterSchema.parse({ q: enqA1.enquiry.enquiryNo }),
      { supabase },
    );
    expect(byRef.items).toHaveLength(1);
    expect(byRef.items[0]?.id).toBe(enqA1.enquiry.id);

    const byPurpose = await listShopEnquiries(
      SHOP_A_OWNER,
      shopEnquiryFilterSchema.parse({ purpose: "OFFICE_PRODUCTIVITY" }),
      { supabase },
    );
    expect(byPurpose.items).toHaveLength(1);
    expect(byPurpose.items[0]?.id).toBe(enqA2.enquiry.id);

    const byDueFollowUp = await listShopEnquiries(
      SHOP_A_OWNER,
      shopEnquiryFilterSchema.parse({ followUpFilter: "DUE_OR_OVERDUE" }),
      { supabase },
    );
    expect(byDueFollowUp.items).toHaveLength(1);
    expect(byDueFollowUp.items[0]?.isFollowUpDue).toBe(true);

    // Cross-shop isolation: Shop B CANNOT access Shop A enquiry by UUID or Ref Code!
    await expect(
      getShopEnquiryDetail(SHOP_B_OWNER, enqA1.enquiry.id, { supabase }),
    ).rejects.toThrow();
    await expect(
      getShopEnquiryDetail(SHOP_B_OWNER, enqA1.enquiry.enquiryNo, { supabase }),
    ).rejects.toThrow();
    await expect(
      performShopEnquiryAction(
        SHOP_B_OWNER,
        enqA1.enquiry.id,
        shopEnquiryActionSchema.parse({ action: "ADD_NOTE", noteText: "Cross shop probe" }),
        { supabase },
      ),
    ).rejects.toThrow();
    await expect(
      getShopEnquiryDetail(SHOP_A_OWNER, enqB1.enquiry.id, { supabase }),
    ).rejects.toThrow();
  });

  it("enforces granular OWNER/MANAGER vs STAFF permissions, PII masking, internal notes, and anti-spoofing", async () => {
    const state = seedPhase25Db();
    const supabase = createPhase25Supabase(state);

    const buildA = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Team Access Build",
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

    const enqA = await createCustomerEnquiry(
      CUST_A,
      createEnquiryRequestSchema.parse({
        buildId: buildA.build.id,
        idempotencyKey: "shop25_perm_01",
      }),
      { supabase },
    );

    // Manager sees full customer PII and communication URLs
    const managerDetail = await getShopEnquiryDetail(SHOP_A_MANAGER, enqA.enquiry.id, { supabase });
    expect(managerDetail.customer.piiRedacted).toBe(false);
    expect(managerDetail.customer.phoneCallable).toBe("+919876543210");
    expect(managerDetail.communication.whatsappToCustomerUrl).toContain(
      "https://wa.me/919876543210",
    );
    expect(managerDetail.permissions.canUpdateTerminalStatuses).toBe(true);

    // Staff sees masked customer PII, cannot call/WhatsApp customer directly, can add notes & mark CONTACTED,
    // and is blocked from terminal statuses like CONFIRMED / QUOTATION_SHARED / COMPLETED
    const staffDetail = await getShopEnquiryDetail(SHOP_A_STAFF, enqA.enquiry.id, { supabase });
    expect(staffDetail.customer.piiRedacted).toBe(true);
    expect(staffDetail.customer.phoneCallable).toBeNull();
    expect(staffDetail.customer.phoneDisplay).toContain("••••");
    expect(staffDetail.communication.whatsappToCustomerUrl).toBeNull();
    expect(staffDetail.permissions.canUpdateTerminalStatuses).toBe(false);

    const staffNote = await performShopEnquiryAction(
      SHOP_A_STAFF,
      enqA.enquiry.id,
      shopEnquiryActionSchema.parse({
        action: "ADD_NOTE",
        noteText: "Verified stock on shelf for motherboard & cabinet.",
      }),
      { supabase },
    );
    expect(staffNote.internalNotes).toHaveLength(1);
    expect(staffNote.internalNotes[0]?.authorRole).toBe("STAFF");

    const staffContacted = await performShopEnquiryAction(
      SHOP_A_STAFF,
      enqA.enquiry.id,
      shopEnquiryActionSchema.parse({
        action: "UPDATE_STATUS",
        toStatus: "CONTACTED",
      }),
      { supabase },
    );
    expect(staffContacted.status).toBe("CONTACTED");

    await expect(
      performShopEnquiryAction(
        SHOP_A_STAFF,
        enqA.enquiry.id,
        shopEnquiryActionSchema.parse({
          action: "UPDATE_STATUS",
          toStatus: "CONFIRMED",
        }),
        { supabase },
      ),
    ).rejects.toThrow();

    // Suspended shop and non-shop roles blocked cleanly
    await expect(
      listShopEnquiries(SHOP_SUSPENDED_OWNER, shopEnquiryFilterSchema.parse({}), { supabase }),
    ).rejects.toThrow();
    await expect(
      listShopEnquiries(CUST_A, shopEnquiryFilterSchema.parse({}), { supabase }),
    ).rejects.toThrow();

    // Cross-shop spoof key check
    expect(() => assertNoClientCrossShopSpoofFields({ shopId: SHOP_B_ID })).toThrow();
    expect(() => assertNoClientCrossShopSpoofFields({ shop_id: SHOP_B_ID })).toThrow();
  });
});
