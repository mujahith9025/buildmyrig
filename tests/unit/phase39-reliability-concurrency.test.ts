import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/api/errors";
import { fail } from "@/lib/api/response";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { scrubRecord } from "@/lib/logger";
import { saveBuildRequestSchema } from "@/lib/validation/builder";
import { createEnquiryRequestSchema } from "@/lib/validation/enquiry";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import { saveCustomerBuild } from "@/services/builder.service";
import { createCustomerEnquiry } from "@/services/enquiry.service";
import { searchPlatform } from "@/services/search.service";
import { adjustShopStockQuantity } from "@/services/shop-stock.service";
import type { Database } from "@/types/database.types";

const SHOP_A_ID = "11111111-1111-4111-8111-111111111101";
const CUST_A_ID = "aaaa1111-1111-4111-8111-111111111111";
const CUST_B_ID = "bbbb2222-2222-4222-8222-222222222222";
const SHOP_OWNER_ID = "55555555-5555-4555-8555-555555555501";
const ADMIN_ID = "99990000-0000-4000-8000-000000000001";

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
const INV_CPU_ID = "77777777-7777-4777-8777-777777777701";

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
  email: "meera@buildmyrig.in",
  fullName: "Meera Nair",
};

const SHOP_OWNER_A: AuthenticatedContext = {
  userId: SHOP_OWNER_ID,
  email: "owner@alphapc.in",
  role: "SHOP_OWNER",
  accountStatus: "ACTIVE",
  fullName: "Rohan Owner",
  shopId: SHOP_A_ID,
  shopApprovalStatus: "APPROVED",
  shopMemberRole: "OWNER",
};

const SUPER_ADMIN: AuthenticatedContext = {
  userId: ADMIN_ID,
  email: "admin@buildmyrig.in",
  role: "SUPER_ADMIN",
  accountStatus: "ACTIVE",
  fullName: "Platform Founder",
  shopId: null,
  shopApprovalStatus: null,
  shopMemberRole: null,
};

interface ConcurrencyDbState {
  profiles: Array<Record<string, unknown>>;
  customer_addresses: Array<Record<string, unknown>>;
  shops: Array<Record<string, unknown>>;
  shop_members: Array<Record<string, unknown>>;
  component_categories: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
  component_images: Array<Record<string, unknown>>;
  shop_components: Array<Record<string, unknown>>;
  stock_movements: Array<Record<string, unknown>>;
  stock_reservations: Array<Record<string, unknown>>;
  shop_component_commercials: Array<Record<string, unknown>>;
  pc_builds: Array<Record<string, unknown>>;
  pc_build_items: Array<Record<string, unknown>>;
  enquiries: Array<Record<string, unknown>>;
  enquiry_items: Array<Record<string, unknown>>;
  enquiry_status_history: Array<Record<string, unknown>>;
  enquiry_activities: Array<Record<string, unknown>>;
  enquiry_follow_ups: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
  audit_logs: Array<Record<string, unknown>>;
}

function createConcurrentSupabase(state: ConcurrencyDbState): SupabaseClient<Database> {
  let seq = 1;

  function buildTableQuery(table: keyof ConcurrencyDbState) {
    let op: "select" | "insert" | "update" | "delete" = "select";
    let payload: unknown = null;
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let orderCol: string | null = null;
    let orderAsc = true;
    let limitNum: number | null = null;

    const execute = async () => {
      // Yield one microtask tick so concurrent Promise.all callers interleave realistically
      await Promise.resolve();

      const rows = state[table] ?? [];
      const now = new Date().toISOString();

      if (op === "insert" && payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const created: Array<Record<string, unknown>> = [];

        for (const item of items) {
          const obj = item as Record<string, unknown>;
          if (table === "enquiries" && obj.idempotency_key) {
            const dup = rows.find(
              (r) =>
                r.customer_id === obj.customer_id &&
                r.idempotency_key === obj.idempotency_key &&
                r.deleted_at == null,
            );
            if (dup) {
              return {
                data: null,
                error: {
                  code: "23505",
                  message:
                    "duplicate key value violates unique constraint idx_enquiries_customer_idempotency",
                },
                count: 0,
              };
            }
          }

          const row: Record<string, unknown> = {
            id: `99990000-0000-4000-8000-${String(++seq).padStart(12, "0")}`,
            deleted_at: null,
            created_at: obj.created_at ?? now,
            updated_at: obj.updated_at ?? now,
            ...obj,
          };
          rows.push(row);
          created.push({ ...row });
        }

        return { data: created, error: null, count: created.length };
      }

      if (op === "update" && payload) {
        const updated: Array<Record<string, unknown>> = [];
        for (let i = 0; i < rows.length; i += 1) {
          const cur = rows[i];
          if (cur && filters.every((fn) => fn(cur))) {
            const next: Record<string, unknown> = {
              ...cur,
              ...(payload as Record<string, unknown>),
              updated_at: now,
            };
            if (table === "shop_components") {
              const sq = Number(next.stock_quantity ?? 0);
              const rq = Number(next.reserved_quantity ?? 0);
              next.available_quantity = Math.max(0, sq - rq);
            }
            rows[i] = next;
            updated.push({ ...next });
          }
        }
        return { data: updated, error: null, count: updated.length };
      }

      if (op === "delete") {
        state[table] = rows.filter((row) => !filters.every((fn) => fn(row)));
        return { data: [], error: null, count: 0 };
      }

      let matched = rows.filter((row) => filters.every((fn) => fn(row)));
      if (orderCol) {
        matched = [...matched].sort((a, b) =>
          orderAsc
            ? String(a[orderCol!] ?? "").localeCompare(String(b[orderCol!] ?? ""))
            : String(b[orderCol!] ?? "").localeCompare(String(a[orderCol!] ?? "")),
        );
      }
      const count = matched.length;
      if (limitNum !== null) {
        matched = matched.slice(0, limitNum);
      }
      return { data: matched.map((r) => ({ ...r })), error: null, count };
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
      neq: (col: string, val: unknown) => {
        filters.push((row) => row[col] !== val);
        return chain;
      },
      is: (col: string, val: unknown) => {
        filters.push((row) =>
          val === null ? row[col] === null || row[col] === undefined : row[col] === val,
        );
        return chain;
      },
      range: () => chain,
      in: (col: string, vals: unknown[]) => {
        filters.push((row) => vals.includes(row[col]));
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
      single: async () => {
        const res = await execute();
        if (res.error) return { data: null, error: res.error };
        return {
          data: res.data?.[0] ?? null,
          error: !res.data || res.data.length === 0 ? { message: "Not found" } : null,
        };
      },
      maybeSingle: async () => {
        const res = await execute();
        if (res.error) return { data: null, error: res.error };
        return { data: res.data?.[0] ?? null, error: null };
      },
      then: (resolve: (v: unknown) => void, reject?: (err: unknown) => void) =>
        execute().then(resolve, reject),
    };

    return chain;
  }

  return {
    from: (table: keyof ConcurrencyDbState) => buildTableQuery(table),
  } as unknown as SupabaseClient<Database>;
}

function seedConcurrencyDb(): ConcurrencyDbState {
  const now = "2026-12-12T10:00:00.000Z";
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
      specs: { efficiencyRating: "80+ Gold", connectors: { eps8Pin: 2, pcie8Pin: 4 } },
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
        email_verified_at: now,
        default_city: "Bengaluru",
        default_state: "Karnataka",
        default_pincode: "560002",
        deleted_at: null,
      },
      {
        id: CUST_B_ID,
        role: "CUSTOMER",
        account_status: "ACTIVE",
        full_name: "Meera Nair",
        email: "meera@buildmyrig.in",
        phone: "+919876500000",
        email_verified_at: now,
        default_city: "Kochi",
        default_state: "Kerala",
        default_pincode: "682001",
        deleted_at: null,
      },
      {
        id: SHOP_OWNER_ID,
        role: "SHOP_OWNER",
        account_status: "ACTIVE",
        full_name: "Rohan Owner",
        email: "owner@alphapc.in",
        phone: "+919800011122",
        email_verified_at: now,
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
        owner_user_id: SHOP_OWNER_ID,
        slug: "alpha-pc-bengaluru",
        name: "Alpha PC Builders",
        description: "Verified shop",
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
        created_at: now,
        updated_at: now,
      },
    ],
    shop_members: [
      {
        shop_id: SHOP_A_ID,
        user_id: SHOP_OWNER_ID,
        member_role: "OWNER",
        is_active: true,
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
    shop_components: allComponents.map((c, idx) => ({
      id: idx === 0 ? INV_CPU_ID : `77777777-7777-4777-8777-77777777770${idx + 2}`,
      shop_id: SHOP_A_ID,
      component_id: c.id,
      availability_status: "AVAILABLE",
      stock_status: "IN_STOCK",
      stock_quantity: 8,
      reserved_quantity: 1,
      available_quantity: 7,
      min_stock_threshold: 2,
      max_stock_threshold: 20,
      version: 1,
      is_enabled: true,
      approval_status: "APPROVED",
      shop_sku_code: `SKU-${idx}`,
      internal_notes: "Warehouse Bin A",
      created_at: now,
      updated_at: now,
    })),
    stock_movements: [],
    stock_reservations: [],
    shop_component_commercials: [],
    pc_builds: [],
    pc_build_items: [],
    enquiries: [],
    enquiry_items: [],
    enquiry_status_history: [],
    enquiry_activities: [],
    enquiry_follow_ups: [],
    notifications: [],
    audit_logs: [],
  };
}

describe("Phase 39 Production Reliability, Concurrency & Error Recovery", () => {
  it("REL-CONC-01: Concurrent search bursts execute safely across roles with zero tenant or commercial leakage", async () => {
    const state = seedConcurrencyDb();
    const supabase = createConcurrentSupabase(state);

    const tasks = Array.from({ length: 24 }, (_, idx) => {
      const ctx = idx % 3 === 0 ? CUST_A : idx % 3 === 1 ? SHOP_OWNER_A : SUPER_ADMIN;
      return searchPlatform(
        ctx,
        {
          query: idx % 2 === 0 ? "Ryzen" : "Alpha",
          scope: "ALL",
          limitPerGroup: 10,
          sort: "relevance",
        },
        { supabase },
      );
    });

    const results = await Promise.all(tasks);
    expect(results).toHaveLength(24);
    for (const res of results) {
      expect(findForbiddenCommercialKeys(res)).toEqual([]);
      expect(res.pagination.totalCount).toBeGreaterThan(0);
    }
  });

  it("REL-CONC-02: Optimistic version locking prevents lost updates when two shop sessions adjust stock concurrently", async () => {
    const state = seedConcurrencyDb();
    const supabase = createConcurrentSupabase(state);

    const outcomes = await Promise.allSettled([
      adjustShopStockQuantity(
        SHOP_OWNER_A,
        {
          inventoryId: INV_CPU_ID,
          operation: "REDUCE",
          quantity: 3,
          reason: "Session 1 fulfillment",
          expectedVersion: 1,
        },
        { adminClient: supabase },
      ),
      adjustShopStockQuantity(
        SHOP_OWNER_A,
        {
          inventoryId: INV_CPU_ID,
          operation: "REDUCE",
          quantity: 4,
          reason: "Session 2 fulfillment",
          expectedVersion: 1,
        },
        { adminClient: supabase },
      ),
    ]);

    const fulfilled = outcomes.filter((o) => o.status === "fulfilled");
    const rejected = outcomes.filter((o) => o.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(AppError);
    expect(((rejected[0] as PromiseRejectedResult).reason as AppError).code).toBe("CONFLICT");

    const row = state.shop_components.find((r) => r.id === INV_CPU_ID);
    expect(row?.version).toBe(2);
    expect(row?.stock_quantity).toBe(5); // 8 - 3 = 5 from winner only (never corrupted to 1 or 4)
    expect(state.stock_movements).toHaveLength(1);
  });

  it("REL-CONC-03: Concurrent duplicate enquiry submissions with same idempotencyKey produce exactly one enquiry record", async () => {
    const state = seedConcurrencyDb();
    const supabase = createConcurrentSupabase(state);

    const saved = await saveCustomerBuild(
      CUST_A,
      saveBuildRequestSchema.parse({
        shopSlug: "alpha-pc-bengaluru",
        name: "Race Condition Guard Build",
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

    const payload = createEnquiryRequestSchema.parse({
      buildId: saved.build.id,
      idempotencyKey: "phase39_concurrent_idem_key_001",
      expectedVersion: 1,
      requirements: {
        intendedUsage: "Server and Docker workloads",
        expectedPurchaseTimeframe: "IMMEDIATE_THIS_WEEK",
      },
    });

    const [first, second] = await Promise.all([
      createCustomerEnquiry(CUST_A, payload, { supabase, adminClient: supabase }),
      createCustomerEnquiry(CUST_A, payload, { supabase, adminClient: supabase }),
    ]);

    expect(state.enquiries).toHaveLength(1);
    expect(first.enquiry.id).toBe(second.enquiry.id);
    expect(first.idempotentReplay || second.idempotentReplay).toBe(true);
    expect(findForbiddenCommercialKeys([first, second])).toEqual([]);
  });

  it("REL-CONC-04: Independent customers saving builds concurrently never cross-contaminate build records or items", async () => {
    const state = seedConcurrencyDb();
    const supabase = createConcurrentSupabase(state);

    const [buildA, buildB] = await Promise.all([
      saveCustomerBuild(
        CUST_A,
        saveBuildRequestSchema.parse({
          shopSlug: "alpha-pc-bengaluru",
          name: "Aarav Concurrent Build",
          purpose: "GAMING",
          items: [
            { componentId: COMP_CPU, quantity: 1 },
            { componentId: COMP_MOBO, quantity: 1 },
            { componentId: COMP_RAM, quantity: 1 },
            { componentId: COMP_PSU, quantity: 1 },
            { componentId: COMP_CASE, quantity: 1 },
          ],
        }),
        { supabase },
      ),
      saveCustomerBuild(
        CUST_B,
        saveBuildRequestSchema.parse({
          shopSlug: "alpha-pc-bengaluru",
          name: "Meera Concurrent Build",
          purpose: "OFFICE_PRODUCTIVITY",
          items: [
            { componentId: COMP_CPU, quantity: 1 },
            { componentId: COMP_MOBO, quantity: 1 },
            { componentId: COMP_RAM, quantity: 2 },
            { componentId: COMP_PSU, quantity: 1 },
            { componentId: COMP_CASE, quantity: 1 },
          ],
        }),
        { supabase },
      ),
    ]);

    expect(buildA.build.id).not.toBe(buildB.build.id);
    expect(buildA.build.name).toBe("Aarav Concurrent Build");
    expect(buildB.build.name).toBe("Meera Concurrent Build");
    expect(state.pc_builds.find((b) => b.id === buildA.build.id)?.customer_id).toBe(CUST_A_ID);
    expect(state.pc_builds.find((b) => b.id === buildB.build.id)?.customer_id).toBe(CUST_B_ID);
    expect(state.pc_builds).toHaveLength(2);
    expect(buildA.build.items.find((i) => i.componentId === COMP_RAM)?.quantity).toBe(1);
    expect(buildB.build.items.find((i) => i.componentId === COMP_RAM)?.quantity).toBe(2);
  });

  it("REL-ERR-01: Unhandled database exceptions mask internal messages and scrub PII/commercial keys from logs", async () => {
    const response = fail(
      new Error("ECONNRESET postgresql://postgres:TopSecretPass123@db.internal:5432/postgres"),
      "req-phase39-test",
    );
    expect(response.status).toBe(500);
    const body = (await response.json()) as {
      ok: boolean;
      error: { code: string; message: string };
    };
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(body.error.message).toBe("An unexpected server error occurred.");
    expect(JSON.stringify(body)).not.toContain("TopSecretPass123");
    expect(JSON.stringify(body)).not.toContain("postgresql://");

    const scrubbed = scrubRecord({
      customerPhone: "+919876543210",
      shopWhatsapp: "+919800011122",
      purchasePrice: 45000,
      marginPercent: 18,
      serviceRoleKey: "eyJ-secret",
      rawMessage: "postgresql://postgres:TopSecretPass123@db.internal:5432/postgres",
      safeMetricLatencyMs: 24,
    });
    expect(scrubbed.customerPhone).toBe("[REDACTED]");
    expect(scrubbed.shopWhatsapp).toBe("[REDACTED]");
    expect(scrubbed.purchasePrice).toBe("[REDACTED]");
    expect(scrubbed.marginPercent).toBe("[REDACTED]");
    expect(scrubbed.serviceRoleKey).toBe("[REDACTED]");
    expect(scrubbed.rawMessage).toBe("postgresql://[REDACTED]@db.internal:5432/postgres");
    expect(scrubbed.safeMetricLatencyMs).toBe(24);
  });
});
