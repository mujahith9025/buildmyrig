import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/api/errors";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import {
  assertNoMasterSpecTampering,
  bulkInventoryUpdateSchema,
  createReservationSchema,
  deriveAvailabilityFromStock,
  stockAdjustmentSchema,
  thresholdUpdateSchema,
  updateShopComponentSchema,
} from "@/lib/validation/inventory";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import { getAdminComprehensiveAnalytics } from "@/services/admin-analytics.service";
import { listShopAvailableComponents } from "@/services/customer-availability.service";
import { updateShopInventoryItem } from "@/services/shop-inventory.service";
import {
  adjustShopStockQuantity,
  applyBulkInventoryUpdate,
  createShopStockReservation,
  exportShopInventoryCsv,
  exportShopInventoryReportCsv,
  getShopInventoryReports,
  listShopReservations,
  listShopStockMovements,
  processShopInventoryCsvImport,
  releaseExpiredShopReservations,
  updateShopStockReservationStatus,
  updateShopStockThresholds,
} from "@/services/shop-stock.service";
import type { Database } from "@/types/database.types";

const SHOP_A_ID = "11111111-1111-4111-8111-111111111111";
const SHOP_B_ID = "22222222-2222-4222-8222-222222222222";
const CAT_CPU_ID = "33333333-3333-4333-8333-333333333333";
const COMP_CPU_ID = "44444444-4444-4444-8444-444444444444";
const COMP_RAM_ID = "66666666-6666-4666-8666-666666666666";
const INV_A1_ID = "77777777-7777-4777-8777-777777777771";
const INV_A2_ID = "77777777-7777-4777-8777-777777777772";
const INV_B1_ID = "88888888-8888-4888-8888-888888888881";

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

const CUSTOMER: AuthenticatedContext = {
  userId: "cust-1-uuid",
  email: "customer@buildmyrig.in",
  role: "CUSTOMER",
  accountStatus: "ACTIVE",
  fullName: "Aarav Customer",
  shopId: null,
  shopApprovalStatus: null,
  shopMemberRole: null,
};

const SUPER_ADMIN: AuthenticatedContext = {
  userId: "admin-1-uuid",
  email: "admin@buildmyrig.in",
  role: "SUPER_ADMIN",
  accountStatus: "ACTIVE",
  fullName: "Founder Admin",
  shopId: null,
  shopApprovalStatus: null,
  shopMemberRole: null,
};

interface MockState {
  profiles: Array<Record<string, unknown>>;
  shops: Array<Record<string, unknown>>;
  shop_members: Array<Record<string, unknown>>;
  component_categories: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
  component_images: Array<Record<string, unknown>>;
  shop_components: Array<Record<string, unknown>>;
  shop_component_commercials: Array<Record<string, unknown>>;
  stock_movements: Array<Record<string, unknown>>;
  stock_reservations: Array<Record<string, unknown>>;
  pc_builds: Array<Record<string, unknown>>;
  enquiries: Array<Record<string, unknown>>;
  enquiry_follow_ups: Array<Record<string, unknown>>;
  enquiry_activities: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
  audit_logs: Array<Record<string, unknown>>;
}

function createMemorySupabase(state: MockState): SupabaseClient<Database> {
  let seq = 1;

  function buildTableQuery(table: keyof MockState) {
    let op: "select" | "insert" | "update" = "select";
    let payload: unknown = null;
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let orderCol: string | null = null;
    let orderAsc = true;
    let rangeStart = 0;
    let rangeEnd = Number.POSITIVE_INFINITY;
    let limitNum: number | null = null;

    const execute = async () => {
      const rows = state[table];

      if (op === "insert" && payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const created = items.map((item) => {
          const obj = item as Record<string, unknown>;
          const nextSeq = ++seq;
          const monotonicNow = new Date(Date.now() + nextSeq * 1000).toISOString();
          const row: Record<string, unknown> = {
            id: `99990000-0000-4000-8000-${String(nextSeq).padStart(12, "0")}`,
            created_at: obj.created_at ?? monotonicNow,
            updated_at: obj.updated_at ?? monotonicNow,
            ...obj,
          };
          if (table === "shop_components") {
            const sq = Number(row.stock_quantity ?? 0);
            const rq = Number(row.reserved_quantity ?? 0);
            row.available_quantity = Math.max(0, sq - rq);
          }
          rows.push(row);
          return row;
        });
        return { data: created, error: null, count: created.length };
      }

      if (op === "update" && payload) {
        const updatedRows: Array<Record<string, unknown>> = [];
        for (const row of rows) {
          if (filters.every((fn) => fn(row))) {
            Object.assign(row, payload as Record<string, unknown>);
            if (table === "shop_components") {
              const sq = Number(row.stock_quantity ?? 0);
              const rq = Number(row.reserved_quantity ?? 0);
              row.available_quantity = Math.max(0, sq - rq);
            }
            updatedRows.push({ ...row });
          }
        }
        return { data: updatedRows, error: null, count: updatedRows.length };
      }

      let matched = rows.filter((row) => filters.every((fn) => fn(row)));
      if (orderCol) {
        matched = [...matched].sort((a, b) => {
          const cmp = orderAsc
            ? String(a[orderCol!] ?? "").localeCompare(String(b[orderCol!] ?? ""))
            : String(b[orderCol!] ?? "").localeCompare(String(a[orderCol!] ?? ""));
          if (cmp !== 0) {
            return cmp;
          }
          // Tie-break deterministic insertion sequence when multiple mock rows share the same millisecond
          return orderAsc
            ? String(a.id ?? "").localeCompare(String(b.id ?? ""))
            : String(b.id ?? "").localeCompare(String(a.id ?? ""));
        });
      }
      const total = matched.length;
      if (rangeEnd !== Number.POSITIVE_INFINITY) {
        matched = matched.slice(rangeStart, rangeEnd + 1);
      }
      if (limitNum !== null) {
        matched = matched.slice(0, limitNum);
      }
      return { data: matched.map((r) => ({ ...r })), error: null, count: total };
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
      range: (from: number, to: number) => {
        rangeStart = from;
        rangeEnd = to;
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
    from: (table: keyof MockState) => buildTableQuery(table),
  } as unknown as SupabaseClient<Database>;
}

function seedState(): MockState {
  const now = "2026-12-10T10:00:00.000Z";
  return {
    profiles: [
      {
        id: SHOP_A_OWNER.userId,
        role: "SHOP_OWNER",
        account_status: "ACTIVE",
        full_name: "Shop A Owner",
        default_city: "Bengaluru",
        created_at: now,
      },
      {
        id: SHOP_B_OWNER.userId,
        role: "SHOP_OWNER",
        account_status: "ACTIVE",
        full_name: "Shop B Owner",
        default_city: "Mumbai",
        created_at: now,
      },
      {
        id: CUSTOMER.userId,
        role: "CUSTOMER",
        account_status: "ACTIVE",
        full_name: "Aarav Customer",
        default_city: "Bengaluru",
        created_at: now,
      },
    ],
    shops: [
      {
        id: SHOP_A_ID,
        slug: "alpha-pc",
        name: "Alpha PC",
        owner_user_id: SHOP_A_OWNER.userId,
        city: "Bengaluru",
        state: "Karnataka",
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
        reviewed_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: SHOP_B_ID,
        slug: "beta-pc",
        name: "Beta PC",
        owner_user_id: SHOP_B_OWNER.userId,
        city: "Mumbai",
        state: "Maharashtra",
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
        reviewed_at: now,
        created_at: now,
        updated_at: now,
      },
    ],
    shop_members: [
      { shop_id: SHOP_A_ID, user_id: SHOP_A_OWNER.userId, member_role: "OWNER", is_active: true },
    ],
    component_categories: [
      { id: CAT_CPU_ID, slug: "processor", name: "Processor", is_active: true },
    ],
    components: [
      {
        id: COMP_CPU_ID,
        slug: "amd-ryzen-7-7800x3d",
        sku_code: "CPU-AMD-7800X3D",
        brand: "AMD",
        model_name: "Ryzen 7 7800X3D",
        category_id: CAT_CPU_ID,
        short_spec_summary: "8C/16T AM5",
        socket: "AM5",
        ddr_generation: "DDR5",
        form_factor: "AM5",
        tdp_watts: 120,
        wattage_rating: null,
        length_mm: null,
        height_mm: null,
        specs: {},
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
        created_at: now,
      },
      {
        id: COMP_RAM_ID,
        slug: "gskill-trident-32gb",
        sku_code: "RAM-GSKILL-32D5",
        brand: "G.Skill",
        model_name: "Trident Z5 32GB",
        category_id: CAT_CPU_ID,
        short_spec_summary: "DDR5 6000MHz",
        socket: null,
        ddr_generation: "DDR5",
        form_factor: "DIMM",
        tdp_watts: 5,
        wattage_rating: null,
        length_mm: null,
        height_mm: 44,
        specs: {},
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
        created_at: now,
      },
    ],
    component_images: [],
    shop_components: [
      {
        id: INV_A1_ID,
        shop_id: SHOP_A_ID,
        component_id: COMP_CPU_ID,
        availability_status: "AVAILABLE",
        stock_status: "IN_STOCK",
        is_enabled: true,
        approval_status: "APPROVED",
        shop_sku: "ALPHA-7800X3D",
        lead_time_note: null,
        internal_notes: "Shelf A1 private note",
        stock_quantity: 5,
        reserved_quantity: 0,
        available_quantity: 5,
        min_stock_threshold: 2,
        max_stock_threshold: 10,
        version: 1,
        last_stock_update_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: INV_A2_ID,
        shop_id: SHOP_A_ID,
        component_id: COMP_RAM_ID,
        availability_status: "LIMITED",
        stock_status: "LOW_STOCK",
        is_enabled: true,
        approval_status: "APPROVED",
        shop_sku: "ALPHA-RAM32",
        lead_time_note: null,
        internal_notes: null,
        stock_quantity: 2,
        reserved_quantity: 0,
        available_quantity: 2,
        min_stock_threshold: 2,
        max_stock_threshold: 8,
        version: 1,
        last_stock_update_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: INV_B1_ID,
        shop_id: SHOP_B_ID,
        component_id: COMP_CPU_ID,
        availability_status: "AVAILABLE",
        stock_status: "IN_STOCK",
        is_enabled: true,
        approval_status: "APPROVED",
        shop_sku: "BETA-7800X3D",
        lead_time_note: null,
        internal_notes: "Shop B secret note",
        stock_quantity: 10,
        reserved_quantity: 0,
        available_quantity: 10,
        min_stock_threshold: 2,
        max_stock_threshold: 20,
        version: 1,
        last_stock_update_at: now,
        created_at: now,
        updated_at: now,
      },
    ],
    shop_component_commercials: [
      {
        shop_component_id: INV_A1_ID,
        shop_id: SHOP_A_ID,
        currency: "INR",
        purchase_price_paise: 3200000,
        internal_selling_price_paise: 3500000,
        target_margin_bps: 900,
        supplier_note: "Secret vendor margin",
      },
    ],
    stock_movements: [],
    stock_reservations: [],
    pc_builds: [],
    enquiries: [],
    enquiry_follow_ups: [],
    enquiry_activities: [],
    notifications: [],
    audit_logs: [],
  };
}

describe("Phase 30 Advanced Inventory, Stock Management & Reservations", () => {
  it("increases, reduces, corrects stock cleanly, prevents negative stock, and enforces optimistic locking", async () => {
    const state = seedState();
    const adminClient = createMemorySupabase(state);

    // 1. Increase stock (+3 -> 8)
    const inc = await adjustShopStockQuantity(
      SHOP_A_OWNER,
      stockAdjustmentSchema.parse({
        inventoryId: INV_A1_ID,
        operation: "INCREASE",
        quantity: 3,
        expectedVersion: 1,
        reason: "Distributor batch delivery #44",
      }),
      { adminClient },
    );
    expect(inc.stockQuantity).toBe(8);
    expect(inc.availableQuantity).toBe(8);
    expect(inc.version).toBe(2);
    expect(inc.availability_status).toBe("AVAILABLE");

    // 2. Concurrent outdated version check throws 409 CONFLICT
    await expect(
      adjustShopStockQuantity(
        SHOP_A_OWNER,
        stockAdjustmentSchema.parse({
          inventoryId: INV_A1_ID,
          operation: "REDUCE",
          quantity: 1,
          expectedVersion: 1,
          reason: "Stale client tab",
        }),
        { adminClient },
      ),
    ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });

    // 3. Reduce below zero is rejected
    await expect(
      adjustShopStockQuantity(
        SHOP_A_OWNER,
        stockAdjustmentSchema.parse({
          inventoryId: INV_A1_ID,
          operation: "REDUCE",
          quantity: 12,
          reason: "Invalid over-deduction",
        }),
        { adminClient },
      ),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });

    // 4. Reduce 6 units -> drops to threshold (2 <= 2) => auto LIMITED + LOW_STOCK + low-stock notification
    const red = await adjustShopStockQuantity(
      SHOP_A_OWNER,
      stockAdjustmentSchema.parse({
        inventoryId: INV_A1_ID,
        operation: "REDUCE",
        quantity: 6,
        expectedVersion: 2,
        reason: "Counter sales fulfillment",
      }),
      { adminClient },
    );
    expect(red.stockQuantity).toBe(2);
    expect(red.availability_status).toBe("LIMITED");
    expect(red.stock_status).toBe("LOW_STOCK");
    expect(red.isLowStock).toBe(true);
    expect(state.notifications.some((n) => n.event_type === "SHOP_LOW_STOCK_ALERT")).toBe(true);

    // 5. Stock correction preserves immutable historical movements (never edits previous rows)
    const corr = await adjustShopStockQuantity(
      SHOP_A_OWNER,
      stockAdjustmentSchema.parse({
        inventoryId: INV_A1_ID,
        operation: "CORRECT",
        quantity: 0,
        reason: "Cycle count reconciliation found 0 units",
      }),
      { adminClient },
    );
    expect(corr.stockQuantity).toBe(0);
    expect(corr.availability_status).toBe("OUT_OF_STOCK");
    expect(state.notifications.some((n) => n.event_type === "SHOP_STOCK_DEPLETED")).toBe(true);

    const history = await listShopStockMovements(
      SHOP_A_OWNER,
      { inventoryId: INV_A1_ID },
      { adminClient },
    );
    expect(history.items).toHaveLength(3);
    expect(history.items.map((m) => m.movement_type)).toEqual([
      "STOCK_CORRECTION",
      "STOCK_ISSUED",
      "STOCK_RECEIVED",
    ]);

    // 6. Contradictory manual availability (AVAILABLE with 0 stock) is blocked
    expect(() =>
      deriveAvailabilityFromStock({
        stockQuantity: 0,
        reservedQuantity: 0,
        minStockThreshold: 2,
        requestedAvailability: "AVAILABLE",
      }),
    ).toThrow(AppError);

    await expect(
      updateShopInventoryItem(
        SHOP_A_OWNER,
        INV_A1_ID,
        updateShopComponentSchema.parse({
          availabilityStatus: "AVAILABLE",
          stockStatus: "IN_STOCK",
        }),
        { adminClient },
      ),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });

    // 7. Restore stock transitions back cleanly
    const restored = await adjustShopStockQuantity(
      SHOP_A_OWNER,
      stockAdjustmentSchema.parse({
        inventoryId: INV_A1_ID,
        operation: "RESTORE",
        quantity: 6,
        reason: "Restock shipment arrived",
      }),
      { adminClient },
    );
    expect(restored.stockQuantity).toBe(6);
    expect(restored.availability_status).toBe("AVAILABLE");
    expect(restored.stock_status).toBe("IN_STOCK");
  });

  it("handles explicit stock reservations, prevents over-reservation, supports release/consume, and expires holds", async () => {
    const state = seedState();
    const adminClient = createMemorySupabase(state);
    const now = new Date("2026-12-10T12:00:00.000Z");

    // Over-reservation rejected (> 5 available)
    await expect(
      createShopStockReservation(
        SHOP_A_OWNER,
        createReservationSchema.parse({
          inventoryId: INV_A1_ID,
          quantity: 6,
          reason: "Excess hold",
        }),
        { adminClient, now },
      ),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });

    // Valid reservation of 4 units -> stock 5, reserved 4, available 1 (<= min 2 => LIMITED + LOW_STOCK)
    const created = await createShopStockReservation(
      SHOP_A_OWNER,
      createReservationSchema.parse({
        inventoryId: INV_A1_ID,
        quantity: 4,
        buildReference: "BMR-BUILD-100",
        reason: "Customer confirmed workstation assembly hold",
        expiresInHours: 1,
      }),
      { adminClient, now },
    );
    expect(created.inventory.stockQuantity).toBe(5);
    expect(created.inventory.reservedQuantity).toBe(4);
    expect(created.inventory.availableQuantity).toBe(1);
    expect(created.inventory.availability_status).toBe("LIMITED");

    // Reducing physical stock below reserved quantity is blocked
    await expect(
      adjustShopStockQuantity(
        SHOP_A_OWNER,
        stockAdjustmentSchema.parse({
          inventoryId: INV_A1_ID,
          operation: "REDUCE",
          quantity: 2,
          reason: "Trying to issue reserved units directly",
        }),
        { adminClient },
      ),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });

    // Trigger expiry check 2 hours later -> releases hold & restores AVAILABLE
    const later = new Date("2026-12-10T14:00:00.000Z");
    const expired = await releaseExpiredShopReservations(SHOP_A_OWNER, { adminClient, now: later });
    expect(expired.expiredCount).toBe(1);

    const resList = await listShopReservations(
      SHOP_A_OWNER,
      { status: "EXPIRED" },
      { adminClient },
    );
    expect(resList.items).toHaveLength(1);
    expect(state.shop_components[0]?.reserved_quantity).toBe(0);
    expect(state.shop_components[0]?.availability_status).toBe("AVAILABLE");

    // Create another hold & CONSUME it cleanly
    const hold2 = await createShopStockReservation(
      SHOP_A_OWNER,
      createReservationSchema.parse({
        inventoryId: INV_A1_ID,
        quantity: 2,
        reason: "Ready for build assembly",
      }),
      { adminClient, now: later },
    );
    const consumed = await updateShopStockReservationStatus(
      SHOP_A_OWNER,
      hold2.reservation.id,
      { action: "CONSUME", reason: "Handed over to technician" },
      { adminClient, now: later },
    );
    expect(consumed.reservation.status).toBe("CONSUMED");
    expect(consumed.inventory.stockQuantity).toBe(3);
    expect(consumed.inventory.reservedQuantity).toBe(0);
    expect(consumed.inventory.availableQuantity).toBe(3);
  });

  it("validates bulk updates and CSV preview/apply (rejecting invalid/duplicate rows) and sanitizes CSV export", async () => {
    const state = seedState();
    const adminClient = createMemorySupabase(state);

    // Threshold update
    const updatedThr = await updateShopStockThresholds(
      SHOP_A_OWNER,
      thresholdUpdateSchema.parse({
        inventoryId: INV_A2_ID,
        minStockThreshold: 3,
        maxStockThreshold: 12,
      }),
      { adminClient },
    );
    expect(updatedThr.minStockThreshold).toBe(3);
    expect(updatedThr.isLowStock).toBe(true);

    // Bulk update
    const bulkRes = await applyBulkInventoryUpdate(
      SHOP_A_OWNER,
      bulkInventoryUpdateSchema.parse({
        updates: [
          { inventoryId: INV_A1_ID, operation: "INCREASE", quantity: 2, reason: "Bulk delivery" },
          {
            inventoryId: INV_B1_ID,
            operation: "INCREASE",
            quantity: 5,
            reason: "Cross-tenant test",
          },
        ],
      }),
      { adminClient },
    );
    expect(bulkRes.updatedCount).toBe(1);
    expect(bulkRes.failedCount).toBe(1);

    // CSV Preview with valid row + duplicate SKU + unknown SKU + negative qty
    const csvPayload = [
      "sku_code,stock_quantity,min_stock_threshold,availability_status,reason",
      "CPU-AMD-7800X3D,9,2,AVAILABLE,Physical audit",
      "CPU-AMD-7800X3D,4,2,AVAILABLE,Duplicate SKU in same file",
      "UNKNOWN-SKU-999,5,2,AVAILABLE,Unknown SKU",
      "RAM-GSKILL-32D5,-3,2,OUT_OF_STOCK,Negative stock invalid",
    ].join("\n");

    const preview = await processShopInventoryCsvImport(
      SHOP_A_OWNER,
      { csvText: csvPayload, mode: "PREVIEW" },
      { adminClient },
    );
    expect(preview.validCount).toBe(1);
    expect(preview.duplicateCount).toBe(1);
    expect(preview.invalidCount).toBe(2);
    // Preview must NOT change DB state (INV_A1_ID still 7 after +2 bulk)
    expect(state.shop_components[0]?.stock_quantity).toBe(7);

    // Apply valid rows from CSV
    const applied = await processShopInventoryCsvImport(
      SHOP_A_OWNER,
      { csvText: csvPayload, mode: "APPLY" },
      { adminClient },
    );
    expect(applied.appliedCount).toBe(1);
    expect(state.shop_components[0]?.stock_quantity).toBe(9);

    // Export CSV and ensure Shop B rows are excluded + headers safe
    const exported = await exportShopInventoryCsv(SHOP_A_OWNER, { adminClient });
    expect(exported.rowCount).toBe(2);
    expect(exported.csv).toContain("CPU-AMD-7800X3D");
    expect(exported.csv).not.toContain("BETA-7800X3D");
  });

  it("enforces strict tenant isolation, price privacy for customers, shop reports, and Super Admin aggregates", async () => {
    const state = seedState();
    const adminClient = createMemorySupabase(state);

    // Cross-shop and role boundary checks
    expect(() => assertNoMasterSpecTampering({ specs: {}, shop_id: SHOP_B_ID })).toThrow(AppError);
    await expect(
      adjustShopStockQuantity(
        SHOP_B_OWNER,
        stockAdjustmentSchema.parse({
          inventoryId: INV_A1_ID,
          operation: "REDUCE",
          quantity: 1,
          reason: "Cross-tenant sabotage",
        }),
        { adminClient },
      ),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });

    await expect(
      adjustShopStockQuantity(
        CUSTOMER,
        stockAdjustmentSchema.parse({
          inventoryId: INV_A1_ID,
          operation: "INCREASE",
          quantity: 1,
          reason: "Customer forbidden",
        }),
        { adminClient },
      ),
    ).rejects.toMatchObject({ status: 403 });

    // Customer availability preserves price/stock-cost privacy (zero secret SKU/commercial leakage)
    const custFeed = await listShopAvailableComponents("alpha-pc", {}, { supabase: adminClient });
    expect(custFeed?.items).toHaveLength(2);
    const serialized = JSON.stringify(custFeed);
    expect(serialized).not.toContain("Secret vendor margin");
    expect(serialized).not.toContain("3200000");
    expect(serialized).not.toContain("ALPHA-7800X3D");
    expect(findForbiddenCommercialKeys(custFeed)).toEqual([]);

    // Shop Inventory Reports
    const report = await getShopInventoryReports(SHOP_A_OWNER, { adminClient });
    expect(report.summary.totalSkus).toBe(2);
    expect(report.summary.totalPhysicalUnits).toBe(7);
    expect(report.lowStockItems).toHaveLength(1);
    const reportCsv = await exportShopInventoryReportCsv(SHOP_A_OWNER, "LOW_STOCK", {
      adminClient,
    });
    expect(reportCsv.rowCount).toBe(1);
    expect(reportCsv.csv).toContain("G.Skill");

    // Super Admin aggregate inventory stats (no commercial secrets leaked)
    const adminStats = await getAdminComprehensiveAnalytics(
      SUPER_ADMIN,
      { range: "ALL" },
      { adminClient },
    );
    expect(adminStats.catalogueStats.totalShopInventoryMappings).toBe(3);
    expect(adminStats.catalogueStats.lowStockShopListings).toBe(1);
    expect(adminStats.catalogueStats.totalAvailableUnits).toBe(17);
  });
});
