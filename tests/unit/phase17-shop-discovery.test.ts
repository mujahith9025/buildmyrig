import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { parseShopSelectionCookie, serializeShopSelectionCookie } from "@/lib/shop-selection";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import { publicShopListQuerySchema, shopSelectionRequestSchema } from "@/lib/validation/shop";
import { getPublicShopBySlug, listPublicApprovedShops } from "@/services/public-shop.service";
import { getPersistedShopSelection, selectShopForBuild } from "@/services/shop-selection.service";
import type { Database } from "@/types/database.types";

const SHOP_A_ID = "11111111-1111-4111-8111-111111111111";
const SHOP_B_ID = "22222222-2222-4222-8222-222222222222";
const SHOP_PENDING_ID = "33333333-3333-4333-8333-333333333333";
const SHOP_SUSPENDED_ID = "44444444-4444-4444-8444-444444444444";

const CAT_CPU_ID = "55555555-5555-4555-8555-555555555555";
const CAT_GPU_ID = "66666666-6666-4666-8666-666666666666";

const COMP_BOTH_ID = "77777777-7777-4777-8777-777777777771";
const COMP_ONLY_A_ID = "77777777-7777-4777-8777-777777777772";
const COMP_OOS_B_ID = "77777777-7777-4777-8777-777777777773";

interface MockDbState {
  shops: Array<Record<string, unknown>>;
  shop_components: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
  component_categories: Array<Record<string, unknown>>;
}

function createDiscoverySupabase(state: MockDbState): SupabaseClient<Database> {
  function buildTableQuery(table: keyof MockDbState) {
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let orderCol: string | null = null;
    let orderAsc = true;

    const execute = async () => {
      let matched = state[table].filter((row) => filters.every((fn) => fn(row)));
      if (orderCol) {
        matched = [...matched].sort((a, b) => {
          const av = String(a[orderCol!] ?? "");
          const bv = String(b[orderCol!] ?? "");
          return orderAsc ? av.localeCompare(bv) : bv.localeCompare(av);
        });
      }
      return { data: matched, error: null };
    };

    const chain: Record<string, unknown> = {
      select: () => chain,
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

function seedState(): MockDbState {
  return {
    shops: [
      {
        id: SHOP_A_ID,
        owner_user_id: "private-owner-a",
        gst_or_reg_no: "29ABCDE1234F1Z5",
        slug: "alpha-pc-bengaluru",
        name: "Alpha PC Builders",
        description: "Workstation and gaming custom loops in Bengaluru.",
        logo_path: `${SHOP_A_ID}/logo.png`,
        banner_path: `${SHOP_A_ID}/banner.png`,
        contact_email: "hello@alphapc.in",
        contact_phone: "+919800011122",
        whatsapp_number: "+919800011122",
        address_line1: "100 SP Road",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560002",
        latitude: 12.96,
        longitude: 77.58,
        service_areas: ["Bengaluru", "Mysuru"],
        fulfillment_modes: ["LOCAL_PICKUP", "PAN_INDIA"],
        business_hours: { mon: { open: "10:00", close: "20:00", closed: false } },
        whatsapp_greeting: "Welcome to Alpha PC",
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
        created_at: "2026-12-01T10:00:00Z",
      },
      {
        id: SHOP_B_ID,
        owner_user_id: "private-owner-b",
        gst_or_reg_no: "33ABCDE1234F1Z2",
        slug: "zenith-rig-chennai",
        name: "Zenith Rig Studio",
        description: "Silent creator workstations and SFF specialists.",
        logo_path: null,
        banner_path: null,
        contact_email: "sales@zenithrigs.in",
        contact_phone: "+919800033344",
        whatsapp_number: "+919800033344",
        address_line1: "45 Ritchie Street",
        city: "Chennai",
        state: "Tamil Nadu",
        pincode: "600002",
        latitude: null,
        longitude: null,
        service_areas: ["Chennai", "Puducherry"],
        fulfillment_modes: ["LOCAL_PICKUP", "CITY_DELIVERY"],
        business_hours: {},
        whatsapp_greeting: null,
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
        created_at: "2026-12-10T10:00:00Z",
      },
      {
        id: SHOP_PENDING_ID,
        owner_user_id: "private-owner-p",
        slug: "unapproved-pending-shop",
        name: "Pending Rig Shop",
        description: "Should never appear publicly",
        contact_email: "p@shop.in",
        contact_phone: "+919800055566",
        whatsapp_number: "+919800055566",
        address_line1: "Private Rd",
        city: "Mumbai",
        state: "Maharashtra",
        pincode: "400001",
        service_areas: ["Mumbai"],
        fulfillment_modes: ["LOCAL_PICKUP"],
        business_hours: {},
        approval_status: "PENDING_APPROVAL",
        is_active: true,
        deleted_at: null,
        created_at: "2026-12-11T10:00:00Z",
      },
      {
        id: SHOP_SUSPENDED_ID,
        owner_user_id: "private-owner-s",
        slug: "suspended-rig-shop",
        name: "Suspended Rig Shop",
        description: "Suspended shop hidden from discovery",
        contact_email: "s@shop.in",
        contact_phone: "+919800077788",
        whatsapp_number: "+919800077788",
        address_line1: "Suspended Rd",
        city: "Delhi",
        state: "Delhi",
        pincode: "110001",
        service_areas: ["Delhi"],
        fulfillment_modes: ["LOCAL_PICKUP"],
        business_hours: {},
        approval_status: "SUSPENDED",
        is_active: false,
        deleted_at: null,
        created_at: "2026-12-11T11:00:00Z",
      },
    ],
    component_categories: [
      { id: CAT_CPU_ID, slug: "processor", name: "Processor", is_active: true },
      { id: CAT_GPU_ID, slug: "graphics-card", name: "Graphics Card", is_active: true },
    ],
    components: [
      {
        id: COMP_BOTH_ID,
        category_id: CAT_CPU_ID,
        brand: "AMD",
        model_name: "Ryzen 7 7800X3D",
        sku_code: "CPU-7800X3D",
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: COMP_ONLY_A_ID,
        category_id: CAT_GPU_ID,
        brand: "NVIDIA",
        model_name: "RTX 4070 Super",
        sku_code: "GPU-4070S",
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
      {
        id: COMP_OOS_B_ID,
        category_id: CAT_GPU_ID,
        brand: "AMD",
        model_name: "RX 7800 XT",
        sku_code: "GPU-7800XT",
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
      },
    ],
    shop_components: [
      // Shop A stocks all 3 parts
      {
        shop_id: SHOP_A_ID,
        component_id: COMP_BOTH_ID,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
        purchase_price_paise: 3200000,
      },
      {
        shop_id: SHOP_A_ID,
        component_id: COMP_ONLY_A_ID,
        availability_status: "LIMITED",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_A_ID,
        component_id: COMP_OOS_B_ID,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      // Shop B stocks COMP_BOTH_ID only (COMP_OOS_B_ID is OUT_OF_STOCK, COMP_ONLY_A_ID missing)
      {
        shop_id: SHOP_B_ID,
        component_id: COMP_BOTH_ID,
        availability_status: "AVAILABLE",
        is_enabled: true,
        approval_status: "APPROVED",
      },
      {
        shop_id: SHOP_B_ID,
        component_id: COMP_OOS_B_ID,
        availability_status: "OUT_OF_STOCK",
        is_enabled: true,
        approval_status: "APPROVED",
      },
    ],
  };
}

describe("Phase 17 Customer Shop Discovery, Public Profiles & Persistent Selection", () => {
  it("lists only approved active shops, excludes pending/suspended shops, and applies search, city, sort & pagination", async () => {
    const supabase = createDiscoverySupabase(seedState());

    const allRes = await listPublicApprovedShops(
      publicShopListQuerySchema.parse({ sort: "most_stocked", page: "1", pageSize: "10" }),
      { supabase },
    );

    expect(allRes.configured).toBe(true);
    expect(allRes.shops).toHaveLength(2);
    expect(allRes.availableCities).toEqual(["Bengaluru", "Chennai"]);
    expect(allRes.shops[0]?.slug).toBe("alpha-pc-bengaluru");
    expect(allRes.shops[0]?.availablePartsCount).toBe(3);
    expect(allRes.shops[0]?.stockedCategoriesCount).toBe(2);
    expect(allRes.shops[1]?.slug).toBe("zenith-rig-chennai");
    expect(allRes.shops[1]?.availablePartsCount).toBe(1);

    // Search by service area & city
    const byServiceArea = await listPublicApprovedShops(
      publicShopListQuerySchema.parse({ city: "Mysuru" }),
      { supabase },
    );
    expect(byServiceArea.shops.map((s) => s.slug)).toEqual(["alpha-pc-bengaluru"]);

    const byName = await listPublicApprovedShops(publicShopListQuerySchema.parse({ q: "Zenith" }), {
      supabase,
    });
    expect(byName.shops.map((s) => s.slug)).toEqual(["zenith-rig-chennai"]);

    // Pagination slicing check
    const page2 = await listPublicApprovedShops(
      publicShopListQuerySchema.parse({ sort: "name_asc", page: "2", pageSize: "1" }),
      { supabase },
    );
    expect(page2.shops).toHaveLength(1);
    expect(page2.shops[0]?.slug).toBe("zenith-rig-chennai");
    expect(page2.pagination.totalPages).toBe(2);
  });

  it("renders public shop profiles with category availability and strips private/commercial data", async () => {
    const supabase = createDiscoverySupabase(seedState());

    const profile = await getPublicShopBySlug("alpha-pc-bengaluru", { supabase });
    expect(profile).not.toBeNull();
    expect(profile?.availablePartsCount).toBe(3);
    expect(profile?.categoryBreakdown).toEqual([
      { id: CAT_GPU_ID, slug: "graphics-card", name: "Graphics Card", availableCount: 2 },
      { id: CAT_CPU_ID, slug: "processor", name: "Processor", availableCount: 1 },
    ]);
    expect(profile?.whatsappLink).toContain("https://wa.me/919800011122");

    // Verify private and commercial keys are strictly stripped
    const raw = JSON.stringify(profile);
    expect(raw).not.toContain("private-owner-a");
    expect(raw).not.toContain("29ABCDE1234F1Z5");
    expect(raw).not.toContain("3200000");
    expect(findForbiddenCommercialKeys(profile)).toEqual([]);

    // Pending & suspended shops cannot be retrieved via public shop profile
    expect(await getPublicShopBySlug("unapproved-pending-shop", { supabase })).toBeNull();
    expect(await getPublicShopBySlug("suspended-rig-shop", { supabase })).toBeNull();
  });

  it("persists shop selection cleanly, rejects unapproved shops, and invalidates stale suspended shops", async () => {
    const state = seedState();
    const supabase = createDiscoverySupabase(state);

    const parsedReq = shopSelectionRequestSchema.parse({
      shopSlug: "alpha-pc-bengaluru",
      currentComponentIds: [COMP_BOTH_ID, COMP_ONLY_A_ID],
    });

    const selected = await selectShopForBuild(parsedReq, { supabase });
    expect(selected.selectedShop?.slug).toBe("alpha-pc-bengaluru");
    expect(selected.revalidation?.retainedComponentIds).toEqual([COMP_BOTH_ID, COMP_ONLY_A_ID]);
    expect(selected.revalidation?.droppedComponents).toEqual([]);

    const serialized = serializeShopSelectionCookie(selected.cookiePayload!);
    expect(parseShopSelectionCookie(serialized)?.shopSlug).toBe("alpha-pc-bengaluru");

    // Restoring persisted selection returns approved shop cleanly
    const restored = await getPersistedShopSelection({ supabase, rawCookie: serialized });
    expect(restored.selectedShop?.slug).toBe("alpha-pc-bengaluru");
    expect(restored.clearedReason).toBeNull();

    // Selecting pending/suspended shop throws 404 NOT_FOUND
    await expect(
      selectShopForBuild({ shopSlug: "unapproved-pending-shop" }, { supabase }),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });

    // If a persisted shop is later suspended, restoration clears stale shop automatically
    state.shops[0]!.approval_status = "SUSPENDED";
    state.shops[0]!.is_active = false;
    const invalidated = await getPersistedShopSelection({ supabase, rawCookie: serialized });
    expect(invalidated.selectedShop).toBeNull();
    expect(invalidated.clearedReason).toBe("SHOP_UNAVAILABLE");
  });

  it("revalidates carried-over build components when switching shops and never silently retains unstocked items", async () => {
    const state = seedState();
    const supabase = createDiscoverySupabase(state);

    // Start with Shop A holding 3 parts
    const first = await selectShopForBuild(
      {
        shopSlug: "alpha-pc-bengaluru",
        currentComponentIds: [COMP_BOTH_ID, COMP_ONLY_A_ID, COMP_OOS_B_ID],
      },
      { supabase },
    );
    const cookieFromA = serializeShopSelectionCookie(first.cookiePayload!);

    // Switch to Shop B: COMP_BOTH_ID stays, COMP_ONLY_A_ID & COMP_OOS_B_ID must be explicitly dropped
    const switched = await selectShopForBuild(
      { shopSlug: "zenith-rig-chennai" },
      { supabase, rawCookie: cookieFromA },
    );

    expect(switched.switchedFromSlug).toBe("alpha-pc-bengaluru");
    expect(switched.selectedShop?.slug).toBe("zenith-rig-chennai");
    expect(switched.revalidation?.retainedComponentIds).toEqual([COMP_BOTH_ID]);
    expect(switched.revalidation?.droppedComponents).toEqual([
      {
        componentId: COMP_ONLY_A_ID,
        brand: "NVIDIA",
        modelName: "RTX 4070 Super",
        skuCode: "GPU-4070S",
        reason: "UNAVAILABLE_AT_SHOP",
      },
      {
        componentId: COMP_OOS_B_ID,
        brand: "AMD",
        modelName: "RX 7800 XT",
        skuCode: "GPU-7800XT",
        reason: "OUT_OF_STOCK",
      },
    ]);
    expect(switched.cookiePayload?.draftComponentIds).toEqual([COMP_BOTH_ID]);
    expect(findForbiddenCommercialKeys(switched)).toEqual([]);
  });
});
