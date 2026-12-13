import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import {
  clearAllPublicMemoryCacheForTest,
  getPublicMemoryCache,
  PUBLIC_CACHE_TAGS,
  setPublicMemoryCache,
} from "@/lib/cache/public-cache";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import { listShopAvailableComponents } from "@/services/customer-availability.service";
import { getPublicShopBySlug, listPublicApprovedShops } from "@/services/public-shop.service";
import { moderateReviewAsAdmin, submitCustomerReview } from "@/services/review.service";
import { searchPlatform } from "@/services/search.service";
import { listShopCustomersForOwner } from "@/services/shop-customers.service";
import type { Database } from "@/types/database.types";

const SHOP_A_ID = "11111111-1111-4111-8111-111111111101";
const SHOP_B_ID = "11111111-1111-4111-8111-111111111102";
const CUST_A_ID = "aaaa1111-1111-4111-8111-111111111111";
const CAT_CPU_ID = "cccc1111-1111-4111-8111-111111111101";
const COMP_CPU_ID = "dddd1111-1111-4111-8111-111111111101";
const ENQ_ID = "eeeeeeee-1111-4111-8111-111111111101";

const SUPER_ADMIN: AuthenticatedContext = {
  userId: "99990000-0000-4000-8000-000000000001",
  email: "admin@buildmyrig.in",
  role: "SUPER_ADMIN",
  accountStatus: "ACTIVE",
  fullName: "Platform Admin",
  shopId: null,
  shopApprovalStatus: null,
  shopMemberRole: null,
};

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
  fullName: "Rohan Owner",
  shopId: SHOP_A_ID,
  shopApprovalStatus: "APPROVED",
  shopMemberRole: "OWNER",
};

const SHOP_A_STAFF: AuthenticatedContext = {
  ...SHOP_A_OWNER,
  userId: "55555555-5555-4555-8555-555555555503",
  email: "staffA@alphapc.in",
  fullName: "Kabir Staff",
  shopMemberRole: "STAFF",
};

const SHOP_B_OWNER: AuthenticatedContext = {
  ...SHOP_A_OWNER,
  userId: "66666666-6666-4666-8666-666666666601",
  email: "ownerB@zenithpc.in",
  fullName: "Zenith Owner",
  shopId: SHOP_B_ID,
};

interface MockIntegrationState {
  profiles: Array<Record<string, unknown>>;
  shops: Array<Record<string, unknown>>;
  component_categories: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
  component_images: Array<Record<string, unknown>>;
  shop_components: Array<Record<string, unknown>>;
  enquiries: Array<Record<string, unknown>>;
  enquiry_follow_ups: Array<Record<string, unknown>>;
  shop_reviews: Array<Record<string, unknown>>;
  shop_review_responses: Array<Record<string, unknown>>;
  shop_review_reports: Array<Record<string, unknown>>;
  audit_logs: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
}

function createIntegrationSupabase(state: MockIntegrationState): SupabaseClient<Database> {
  let seq = 1;

  function buildTableQuery(table: keyof MockIntegrationState) {
    let op: "select" | "insert" | "update" = "select";
    let payload: unknown = null;
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let orderCol: string | null = null;
    let orderAsc = true;
    let limitNum: number | null = null;
    let rangeBounds: [number, number] | null = null;

    const execute = async () => {
      const rows = state[table];
      const now = new Date().toISOString();

      if (op === "insert" && payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const created = items.map((item) => ({
          id: `77777777-7777-4777-8777-${String(++seq).padStart(12, "0")}`,
          deleted_at: null,
          created_at: now,
          updated_at: now,
          read_at: null,
          ...(item as Record<string, unknown>),
        }));
        rows.push(...created);
        return { data: created, count: created.length, error: null };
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
        return { data: updated, count: updated.length, error: null };
      }

      let matched = rows.filter((row) => filters.every((fn) => fn(row)));
      const totalCount = matched.length;
      if (orderCol) {
        matched = [...matched].sort((a, b) =>
          orderAsc
            ? String(a[orderCol!] ?? "").localeCompare(String(b[orderCol!] ?? ""))
            : String(b[orderCol!] ?? "").localeCompare(String(a[orderCol!] ?? "")),
        );
      }
      if (rangeBounds) {
        matched = matched.slice(rangeBounds[0], rangeBounds[1] + 1);
      } else if (limitNum !== null) {
        matched = matched.slice(0, limitNum);
      }
      return { data: matched, count: totalCount, error: null };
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
      limit: (n: number) => {
        limitNum = n;
        return chain;
      },
      range: (from: number, to: number) => {
        rangeBounds = [from, to];
        return chain;
      },
      single: async () => {
        const res = await execute();
        return {
          data: res.data[0] ?? null,
          error: res.data[0] ? null : { message: "Not found" },
        };
      },
      maybeSingle: async () => {
        const res = await execute();
        return { data: res.data[0] ?? null, error: null };
      },
      then: (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
        execute().then(onFulfilled, onRejected),
    };

    return chain;
  }

  return {
    from: (table: keyof MockIntegrationState) => buildTableQuery(table),
  } as unknown as SupabaseClient<Database>;
}

describe("BuildMyRig Phase 35 Cross-Module Platform Integration", () => {
  it("synchronizes shop approval, inventory availability, customer records, reviews, search, and cache invalidation cleanly", async () => {
    clearAllPublicMemoryCacheForTest();
    setPublicMemoryCache(
      "search:public:suggest:alpha:ALL:",
      { items: [{ title: "Stale Cache Entry" }] },
      60,
      [PUBLIC_CACHE_TAGS.SHOPS, PUBLIC_CACHE_TAGS.REVIEWS],
    );

    const state: MockIntegrationState = {
      profiles: [
        {
          id: CUST_A_ID,
          full_name: "Aarav Verma",
          email: "aarav@buildmyrig.in",
          phone: "+91 9876543210",
          default_city: "Bengaluru",
          role: "CUSTOMER",
          account_status: "ACTIVE",
        },
      ],
      shops: [
        {
          id: SHOP_A_ID,
          slug: "alpha-pc-works",
          name: "Alpha PC Works",
          owner_user_id: SHOP_A_OWNER.userId,
          description: "Custom workstation and gaming shop",
          logo_path: null,
          banner_path: null,
          contact_email: "hello@alphapc.in",
          contact_phone: "+91 8000011111",
          whatsapp_number: "+91 8000011111",
          address_line1: "42 MG Road",
          city: "Bengaluru",
          state: "Karnataka",
          pincode: "560001",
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
          slug: "cpu",
          name: "Processor",
          description: "Desktop CPUs",
          display_order: 1,
          is_active: true,
        },
      ],
      components: [
        {
          id: COMP_CPU_ID,
          category_id: CAT_CPU_ID,
          slug: "amd-ryzen-7-7800x3d",
          sku_code: "CPU-7800X3D",
          brand: "AMD",
          model_name: "Ryzen 7 7800X3D",
          short_spec_summary: "8-Core AM5 Processor",
          socket: "AM5",
          ddr_generation: "DDR5",
          form_factor: null,
          tdp_watts: 120,
          peak_watts: 162,
          wattage_rating: null,
          has_igpu: true,
          length_mm: null,
          height_mm: null,
          specs: { cores: 8, threads: 16 },
          approval_status: "APPROVED",
          is_active: true,
          deleted_at: null,
        },
      ],
      component_images: [],
      shop_components: [
        {
          id: "sc-01",
          shop_id: SHOP_A_ID,
          component_id: COMP_CPU_ID,
          availability_status: "AVAILABLE",
          stock_status: "IN_STOCK",
          is_enabled: true,
          approval_status: "APPROVED",
          shop_sku: "ALP-7800X3D",
        },
      ],
      enquiries: [
        {
          id: ENQ_ID,
          enquiry_no: "BMR-2026-000777",
          customer_id: CUST_A_ID,
          shop_id: SHOP_A_ID,
          build_name: "Alpha Creator Build",
          status: "COMPLETED",
          deleted_at: null,
          created_at: "2026-12-10T10:00:00Z",
          updated_at: "2026-12-12T10:00:00Z",
        },
      ],
      enquiry_follow_ups: [
        {
          id: "fu-01",
          shop_id: SHOP_A_ID,
          enquiry_id: ENQ_ID,
          follow_up_type: "CALL_CUSTOMER",
          status: "PENDING",
          scheduled_for: "2026-12-13T10:00:00Z",
        },
      ],
      shop_reviews: [],
      shop_review_responses: [],
      shop_review_reports: [],
      audit_logs: [],
      notifications: [],
    };

    const client = createIntegrationSupabase(state);

    // 1. Public shop discovery + shop component availability synchronize accurately with zero pricing leaks
    const shopList = await listPublicApprovedShops({ q: "Alpha" }, { supabase: client });
    expect(shopList.shops[0]?.availablePartsCount).toBe(1);
    expect(findForbiddenCommercialKeys(shopList)).toEqual([]);

    const shopAvail = await listShopAvailableComponents(
      "alpha-pc-works",
      { page: 1, pageSize: 10 },
      { supabase: client },
    );
    expect(shopAvail?.items[0]?.skuCode).toBe("CPU-7800X3D");
    expect(findForbiddenCommercialKeys(shopAvail)).toEqual([]);

    // 2. Customer completes enquiry review -> Super Admin publishes -> invalidates public cache & updates shop rating summary
    const submitted = await submitCustomerReview(
      CUST_A,
      {
        enquiryId: ENQ_ID,
        shopId: SHOP_A_ID,
        overallRating: 5,
        reviewText: "Smooth AM5 component confirmation and clean cable work.",
      },
      { adminClient: client },
    );
    await moderateReviewAsAdmin(
      SUPER_ADMIN,
      submitted.id,
      { action: "PUBLISH", reason: "Verified genuine review" },
      { adminClient: client },
    );
    expect(getPublicMemoryCache("search:public:suggest:alpha:ALL:")).toBeNull();

    const shopDetail = await getPublicShopBySlug("alpha-pc-works", { supabase: client });
    expect(shopDetail?.ratingSummary).toEqual({
      averageRating: 5,
      publishedReviewCount: 1,
    });

    // 3. Shop Customers directory reflects Aarav Verma cleanly for Owner, masks PII for Staff, and isolates Shop B
    const ownerCustomers = await listShopCustomersForOwner(SHOP_A_OWNER, { adminClient: client });
    expect(ownerCustomers.totalCustomers).toBe(1);
    expect(ownerCustomers.customers[0]?.email).toBe("aarav@buildmyrig.in");
    expect(ownerCustomers.customers[0]?.openFollowUpsCount).toBe(1);

    const staffCustomers = await listShopCustomersForOwner(SHOP_A_STAFF, { adminClient: client });
    expect(staffCustomers.customers[0]?.displayName).toBe("Aarav V.");
    expect(staffCustomers.customers[0]?.email).toBeNull();

    const shopBCustomers = await listShopCustomersForOwner(SHOP_B_OWNER, { adminClient: client });
    expect(shopBCustomers.totalCustomers).toBe(0);

    // 4. Unified global search reflects synced customer enquiry & inventory without cross-shop leaks
    const shopSearch = await searchPlatform(
      SHOP_A_OWNER,
      { q: "7800X3D", scope: "INVENTORY" },
      { adminClient: client },
    );
    expect(shopSearch.items.length).toBe(1);
    expect(shopSearch.items[0]?.subtitle).toContain("ALP-7800X3D");
  });
});
