import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/api/errors";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { assertNoPriceSearchParams } from "@/lib/validation/catalogue";
import {
  addShopComponentSchema,
  assertNoMasterSpecTampering,
  customerShopCatalogueQuerySchema,
  updateShopComponentSchema,
  validateInventoryStateConsistency,
} from "@/lib/validation/inventory";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import { listShopAvailableComponents } from "@/services/customer-availability.service";
import {
  addMasterComponentToShop,
  getShopInventoryDashboard,
  listMasterCatalogueForShop,
  listShopInventory,
  removeShopInventoryItem,
  updateShopInventoryItem,
} from "@/services/shop-inventory.service";
import type { Database } from "@/types/database.types";

const SHOP_A_ID = "11111111-1111-4111-8111-111111111111";
const SHOP_B_ID = "22222222-2222-4222-8222-222222222222";
const CAT_CPU_ID = "33333333-3333-4333-8333-333333333333";
const COMP_APPROVED_ID = "44444444-4444-4444-8444-444444444444";
const COMP_PENDING_ID = "55555555-5555-4555-8555-555555555555";
const COMP_2_ID = "66666666-6666-4666-8666-666666666666";

const SHOP_A_OWNER: AuthenticatedContext = {
  userId: "owner-a-uuid",
  email: "owner@shopa.in",
  role: "SHOP_OWNER",
  accountStatus: "ACTIVE",
  fullName: "Shop A Owner",
  shopId: SHOP_A_ID,
  shopApprovalStatus: "APPROVED",
  shopMemberRole: "OWNER",
};

const SHOP_B_OWNER: AuthenticatedContext = {
  userId: "owner-b-uuid",
  email: "owner@shopb.in",
  role: "SHOP_OWNER",
  accountStatus: "ACTIVE",
  fullName: "Shop B Owner",
  shopId: SHOP_B_ID,
  shopApprovalStatus: "APPROVED",
  shopMemberRole: "OWNER",
};

const SUSPENDED_OWNER: AuthenticatedContext = {
  ...SHOP_A_OWNER,
  shopApprovalStatus: "SUSPENDED",
};

const PENDING_OWNER: AuthenticatedContext = {
  ...SHOP_A_OWNER,
  shopApprovalStatus: "PENDING_APPROVAL",
};

const CUSTOMER_USER: AuthenticatedContext = {
  userId: "customer-uuid",
  email: "customer@example.com",
  role: "CUSTOMER",
  accountStatus: "ACTIVE",
  fullName: "Customer One",
  shopId: null,
  shopApprovalStatus: null,
  shopMemberRole: null,
};

interface MockDbState {
  shops: Array<Record<string, unknown>>;
  component_categories: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
  component_images: Array<Record<string, unknown>>;
  shop_components: Array<Record<string, unknown>>;
  shop_component_commercials: Array<Record<string, unknown>>;
  audit_logs: Array<Record<string, unknown>>;
}

function createMemorySupabase(state: MockDbState): SupabaseClient<Database> {
  let seq = 100;

  function buildTableQuery(table: keyof MockDbState) {
    let op: "select" | "insert" | "update" | "upsert" = "select";
    let payload: Record<string, unknown> | null = null;
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let orderCol: string | null = null;
    let orderAsc = true;
    let rangeStart = 0;
    let rangeEnd = Number.POSITIVE_INFINITY;

    const execute = async () => {
      const rows = state[table];

      if (op === "insert" && payload) {
        const now = new Date().toISOString();
        const created = {
          id: `77777777-7777-4777-8777-${String(++seq).padStart(12, "0")}`,
          created_at: now,
          updated_at: now,
          ...payload,
        };
        rows.push(created);
        return { data: [created], count: 1, error: null };
      }

      if (op === "upsert" && payload) {
        const matchIdx = rows.findIndex((r) => r.shop_component_id === payload!.shop_component_id);
        const now = new Date().toISOString();
        const existingRow = matchIdx >= 0 ? rows[matchIdx] : undefined;
        if (matchIdx >= 0 && existingRow) {
          rows[matchIdx] = { ...existingRow, ...payload, updated_at: now };
          return { data: [rows[matchIdx]], count: 1, error: null };
        }
        const created = {
          id: `88888888-8888-4888-8888-${String(++seq).padStart(12, "0")}`,
          currency: "INR",
          updated_at: now,
          ...payload,
        };
        rows.push(created);
        return { data: [created], count: 1, error: null };
      }

      if (op === "update" && payload) {
        const now = new Date().toISOString();
        const updatedRows: Array<Record<string, unknown>> = [];
        for (let i = 0; i < rows.length; i += 1) {
          const current = rows[i];
          if (current && filters.every((fn) => fn(current))) {
            const next = { ...current, ...payload, updated_at: now };
            rows[i] = next;
            updatedRows.push(next);
          }
        }
        return { data: updatedRows, count: updatedRows.length, error: null };
      }

      let matched = rows.filter((row) => filters.every((fn) => fn(row)));
      if (orderCol) {
        matched = [...matched].sort((a, b) => {
          const av = String(a[orderCol!] ?? "");
          const bv = String(b[orderCol!] ?? "");
          return orderAsc ? av.localeCompare(bv) : bv.localeCompare(av);
        });
      }
      const total = matched.length;
      const sliced = matched.slice(rangeStart, rangeEnd + 1);
      return { data: sliced, count: total, error: null };
    };

    const chain: Record<string, unknown> = {
      select: () => chain,
      insert: (data: Record<string, unknown>) => {
        op = "insert";
        payload = data;
        return chain;
      },
      update: (data: Record<string, unknown>) => {
        op = "update";
        payload = data;
        return chain;
      },
      upsert: (data: Record<string, unknown>) => {
        op = "upsert";
        payload = data;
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
      single: async () => {
        const res = await execute();
        const first = res.data[0] ?? null;
        return {
          data: first,
          error: first ? null : { message: "Not found" },
        };
      },
      maybeSingle: async () => {
        const res = await execute();
        return { data: res.data[0] ?? null, error: null };
      },
      then: (resolve: (val: unknown) => void, reject?: (err: unknown) => void) =>
        execute().then(resolve, reject),
    };

    return chain;
  }

  return {
    from: (table: keyof MockDbState) => buildTableQuery(table),
  } as unknown as SupabaseClient<Database>;
}

function seedState(): MockDbState {
  return {
    shops: [
      {
        id: SHOP_A_ID,
        slug: "alpha-pc-studio",
        name: "Alpha PC Studio",
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: SHOP_B_ID,
        slug: "beta-workstations",
        name: "Beta Workstations",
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
      },
    ],
    components: [
      {
        id: COMP_APPROVED_ID,
        category_id: CAT_CPU_ID,
        slug: "amd-ryzen-7-7800x3d",
        sku_code: "CPU-AMD-7800X3D",
        brand: "AMD",
        model_name: "Ryzen 7 7800X3D",
        short_spec_summary: "8 Cores / 16 Threads AM5",
        socket: "AM5",
        ddr_generation: "DDR5",
        form_factor: null,
        tdp_watts: 120,
        wattage_rating: null,
        length_mm: null,
        height_mm: null,
        specs: { cores: 8, threads: 16, socket: "AM5" },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: COMP_2_ID,
        category_id: CAT_CPU_ID,
        slug: "intel-core-i5-14600k",
        sku_code: "CPU-INT-14600K",
        brand: "Intel",
        model_name: "Core i5-14600K",
        short_spec_summary: "14 Cores / 20 Threads LGA1700",
        socket: "LGA1700",
        ddr_generation: "DDR5",
        form_factor: null,
        tdp_watts: 125,
        wattage_rating: null,
        length_mm: null,
        height_mm: null,
        specs: { cores: 14, threads: 20, socket: "LGA1700" },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: COMP_PENDING_ID,
        category_id: CAT_CPU_ID,
        slug: "draft-unapproved-cpu",
        sku_code: "CPU-DRAFT-001",
        brand: "AMD",
        model_name: "Draft CPU",
        short_spec_summary: "Pending admin approval",
        socket: "AM5",
        ddr_generation: "DDR5",
        form_factor: null,
        tdp_watts: 65,
        wattage_rating: null,
        length_mm: null,
        height_mm: null,
        specs: {},
        approval_status: "PENDING_APPROVAL",
        is_active: true,
        deleted_at: null,
      },
    ],
    component_images: [],
    shop_components: [],
    shop_component_commercials: [],
    audit_logs: [],
  };
}

describe("Phase 16 Shop Inventory Validation, Multi-Vendor Security & Customer Availability", () => {
  it("adds approved master components, rejects duplicates and unapproved master parts", async () => {
    const state = seedState();
    const adminClient = createMemorySupabase(state);

    const parsedAdd = addShopComponentSchema.parse({
      componentId: COMP_APPROVED_ID,
      availabilityStatus: "AVAILABLE",
      stockStatus: "IN_STOCK",
      shopSku: "ALPHA-7800X3D",
      internalNotes: "Distributor rack A2",
      commercial: {
        purchasePricePaise: 3250000,
        internalSellingPricePaise: 3650000,
        targetMarginBps: 1230,
        supplierNote: "Wholesale batch 09",
      },
    });

    const created = await addMasterComponentToShop(SHOP_A_OWNER, parsedAdd, { adminClient });
    expect(created.shop_id).toBe(SHOP_A_ID);
    expect(created.component.sku_code).toBe("CPU-AMD-7800X3D");
    expect(created.commercial?.purchase_price_paise).toBe(3250000);
    expect(state.audit_logs).toHaveLength(1);
    expect(state.audit_logs[0]?.action).toBe("SHOP_INVENTORY_ADDED");

    await expect(
      addMasterComponentToShop(SHOP_A_OWNER, parsedAdd, { adminClient }),
    ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });

    await expect(
      addMasterComponentToShop(
        SHOP_A_OWNER,
        addShopComponentSchema.parse({
          componentId: COMP_PENDING_ID,
          availabilityStatus: "AVAILABLE",
          stockStatus: "IN_STOCK",
        }),
        { adminClient },
      ),
    ).rejects.toMatchObject({ status: 400, code: "BAD_REQUEST" });
  });

  it("enforces availability consistency rules, updates states cleanly, and supports safe deactivation", async () => {
    const state = seedState();
    const adminClient = createMemorySupabase(state);

    expect(() =>
      validateInventoryStateConsistency({
        availabilityStatus: "AVAILABLE",
        stockStatus: "OUT_OF_STOCK",
        isEnabled: true,
      }),
    ).toThrow(AppError);

    expect(
      validateInventoryStateConsistency({
        availabilityStatus: "DISCONTINUED",
        stockStatus: "IN_STOCK",
        isEnabled: true,
      }),
    ).toEqual({
      availabilityStatus: "DISCONTINUED",
      stockStatus: "OUT_OF_STOCK",
      isEnabled: false,
    });

    const created = await addMasterComponentToShop(
      SHOP_A_OWNER,
      addShopComponentSchema.parse({
        componentId: COMP_APPROVED_ID,
        availabilityStatus: "AVAILABLE",
        stockStatus: "IN_STOCK",
      }),
      { adminClient },
    );

    const parsedUpdate = updateShopComponentSchema.parse({
      availabilityStatus: "LIMITED",
      stockStatus: "LOW_STOCK",
      internalNotes: "Only 2 left",
    });
    const updated = await updateShopInventoryItem(SHOP_A_OWNER, created.id, parsedUpdate, {
      adminClient,
    });
    expect(updated.availability_status).toBe("LIMITED");
    expect(updated.stock_status).toBe("LOW_STOCK");

    const removed = await removeShopInventoryItem(SHOP_A_OWNER, created.id, { adminClient });
    expect(removed).toEqual({ deactivated: true, id: created.id });
    expect(state.shop_components[0]?.is_enabled).toBe(false);
    expect(state.shop_components[0]?.availability_status).toBe("TEMPORARILY_UNAVAILABLE");
  });

  it("blocks cross-shop inventory modification, suspended/pending shops, customers, and master spec tampering", async () => {
    const state = seedState();
    const adminClient = createMemorySupabase(state);

    const shopAItem = await addMasterComponentToShop(
      SHOP_A_OWNER,
      addShopComponentSchema.parse({
        componentId: COMP_APPROVED_ID,
        availabilityStatus: "AVAILABLE",
        stockStatus: "IN_STOCK",
      }),
      { adminClient },
    );

    expect(() => assertNoMasterSpecTampering({ brand: "FakeBrand", specs: {} })).toThrow(AppError);
    expect(() => assertNoMasterSpecTampering({ shopId: SHOP_B_ID })).toThrow(AppError);

    // Shop B owner trying to mutate or delete Shop A's inventory record gets 404 NOT_FOUND
    await expect(
      updateShopInventoryItem(
        SHOP_B_OWNER,
        shopAItem.id,
        updateShopComponentSchema.parse({
          availabilityStatus: "OUT_OF_STOCK",
          stockStatus: "OUT_OF_STOCK",
        }),
        { adminClient },
      ),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });

    await expect(
      removeShopInventoryItem(SHOP_B_OWNER, shopAItem.id, { adminClient }),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });

    // Suspended, pending, and customer contexts are rejected before DB writes
    for (const actor of [SUSPENDED_OWNER, PENDING_OWNER, CUSTOMER_USER]) {
      await expect(
        addMasterComponentToShop(
          actor,
          addShopComponentSchema.parse({
            componentId: COMP_2_ID,
            availabilityStatus: "AVAILABLE",
            stockStatus: "IN_STOCK",
          }),
          { adminClient },
        ),
      ).rejects.toMatchObject({ status: 403 });
    }
  });

  it("computes dashboard KPIs, inventory search/filtering, and master catalogue flagging per shop", async () => {
    const state = seedState();
    const adminClient = createMemorySupabase(state);

    await addMasterComponentToShop(
      SHOP_A_OWNER,
      addShopComponentSchema.parse({
        componentId: COMP_APPROVED_ID,
        availabilityStatus: "AVAILABLE",
        stockStatus: "IN_STOCK",
      }),
      { adminClient },
    );
    await addMasterComponentToShop(
      SHOP_A_OWNER,
      addShopComponentSchema.parse({
        componentId: COMP_2_ID,
        availabilityStatus: "OUT_OF_STOCK",
        stockStatus: "OUT_OF_STOCK",
      }),
      { adminClient },
    );

    const kpi = await getShopInventoryDashboard(SHOP_A_OWNER, { adminClient });
    expect(kpi.totalListed).toBe(2);
    expect(kpi.availableCount).toBe(1);
    expect(kpi.outOfStockCount).toBe(1);
    expect(kpi.unavailableCount).toBe(0);
    expect(kpi.categoryBreakdown[0]).toEqual({
      categoryName: "Processor",
      categorySlug: "processor",
      count: 2,
    });

    const filtered = await listShopInventory(
      SHOP_A_OWNER,
      { brand: "intel", availabilityStatus: "OUT_OF_STOCK", page: 1, pageSize: 10 },
      { adminClient },
    );
    expect(filtered.items).toHaveLength(1);
    expect(filtered.items[0]?.component.brand).toBe("Intel");

    const masterForB = await listMasterCatalogueForShop(
      SHOP_B_OWNER,
      { page: 1, pageSize: 10 },
      {
        adminClient,
      },
    );
    expect(masterForB.items.every((item) => item.alreadyInShop === false)).toBe(true);
  });

  it("enforces strict customer price privacy and availability filtering on customer shop endpoint", async () => {
    const state = seedState();
    const adminClient = createMemorySupabase(state);

    await addMasterComponentToShop(
      SHOP_A_OWNER,
      addShopComponentSchema.parse({
        componentId: COMP_APPROVED_ID,
        availabilityStatus: "AVAILABLE",
        stockStatus: "IN_STOCK",
        shopSku: "SECRET-SKU-01",
        internalNotes: "VIP shelf note",
        commercial: {
          purchasePricePaise: 3200000,
          internalSellingPricePaise: 3500000,
          targetMarginBps: 900,
          supplierNote: "Secret dealer margin",
        },
      }),
      { adminClient },
    );
    await addMasterComponentToShop(
      SHOP_A_OWNER,
      addShopComponentSchema.parse({
        componentId: COMP_2_ID,
        availabilityStatus: "OUT_OF_STOCK",
        stockStatus: "OUT_OF_STOCK",
      }),
      { adminClient },
    );

    expect(() => assertNoPriceSearchParams(new URLSearchParams("minPrice=500"))).toThrow(AppError);
    expect(() => assertNoPriceSearchParams(new URLSearchParams("sort=price_asc"))).toThrow(
      AppError,
    );
    expect(customerShopCatalogueQuerySchema.parse({ minPrice: "500" })).not.toHaveProperty(
      "minPrice",
    );

    const customerFeed = await listShopAvailableComponents(
      "alpha-pc-studio",
      { page: 1, pageSize: 12 },
      { supabase: adminClient },
    );

    expect(customerFeed).not.toBeNull();
    // OUT_OF_STOCK items are never shown by default or labeled as Available
    expect(customerFeed!.items).toHaveLength(1);
    expect(customerFeed!.items[0]?.availabilityStatus).toBe("AVAILABLE");

    // Verify commercial, cost, margin, SKU, and internal notes are completely absent
    const serialized = JSON.stringify(customerFeed);
    expect(serialized).not.toContain("SECRET-SKU-01");
    expect(serialized).not.toContain("VIP shelf note");
    expect(serialized).not.toContain("Secret dealer margin");
    expect(serialized).not.toContain("3200000");
    expect(findForbiddenCommercialKeys(customerFeed)).toEqual([]);

    // Unapproved or unknown shop returns 404
    await expect(
      listShopAvailableComponents("nonexistent-shop", {}, { supabase: adminClient }),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });
});
