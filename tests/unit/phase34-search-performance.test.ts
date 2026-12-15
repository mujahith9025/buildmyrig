import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import robots from "@/app/robots";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import {
  clearAllPublicMemoryCacheForTest,
  invalidatePublicCacheByTag,
  PUBLIC_CACHE_TAGS,
  withPublicCache,
} from "@/lib/cache/public-cache";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import { getPermittedSearchScopes, isSearchScopePermitted } from "@/lib/validation/search";
import { searchPlatform } from "@/services/search.service";
import type { Database } from "@/types/database.types";

const SHOP_A_ID = "11111111-1111-4111-8111-111111111101";
const SHOP_B_ID = "11111111-1111-4111-8111-111111111102";
const SHOP_PENDING_ID = "11111111-1111-4111-8111-111111111103";
const CUST_A_ID = "aaaa1111-1111-4111-8111-111111111111";
const CUST_B_ID = "aaaa1111-1111-4111-8111-111111111112";
const CAT_CPU_ID = "cccc1111-1111-4111-8111-111111111101";
const CAT_GPU_ID = "cccc1111-1111-4111-8111-111111111102";
const COMP_RYZEN_ID = "dddd1111-1111-4111-8111-111111111101";
const COMP_GPU_ID = "dddd1111-1111-4111-8111-111111111102";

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

interface MockSearchDbState {
  component_categories: Array<Record<string, unknown>>;
  shops: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
  pc_builds: Array<Record<string, unknown>>;
  enquiries: Array<Record<string, unknown>>;
  shop_components: Array<Record<string, unknown>>;
  enquiry_follow_ups: Array<Record<string, unknown>>;
  profiles: Array<Record<string, unknown>>;
}

function createPhase34Supabase(state: MockSearchDbState): SupabaseClient<Database> {
  function buildTableQuery(table: keyof MockSearchDbState) {
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let orderCol: string | null = null;
    let orderAsc = true;
    let limitNum: number | null = null;

    const execute = async () => {
      let rows = state[table].filter((row) => filters.every((fn) => fn(row)));
      if (orderCol) {
        rows = [...rows].sort((a, b) =>
          orderAsc
            ? String(a[orderCol!] ?? "").localeCompare(String(b[orderCol!] ?? ""))
            : String(b[orderCol!] ?? "").localeCompare(String(a[orderCol!] ?? "")),
        );
      }
      if (limitNum !== null) {
        rows = rows.slice(0, limitNum);
      }
      return { data: rows, error: null };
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
      limit: (n: number) => {
        limitNum = n;
        return chain;
      },
      then: (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
        execute().then(onFulfilled, onRejected),
    };

    return chain;
  }

  return {
    from: (table: keyof MockSearchDbState) => buildTableQuery(table),
  } as unknown as SupabaseClient<Database>;
}

function seedSearchState(): MockSearchDbState {
  return {
    component_categories: [
      {
        id: CAT_CPU_ID,
        slug: "cpu",
        name: "Processor",
        description: "Desktop AM5 & LGA CPUs",
        display_order: 1,
        is_active: true,
        updated_at: "2026-12-10T10:00:00Z",
      },
      {
        id: CAT_GPU_ID,
        slug: "gpu",
        name: "Graphics Card",
        description: "Discrete GPUs for gaming and AI",
        display_order: 2,
        is_active: true,
        updated_at: "2026-12-10T10:00:00Z",
      },
    ],
    shops: [
      {
        id: SHOP_A_ID,
        slug: "alpha-pc-works",
        name: "Alpha PC Works",
        city: "Bengaluru",
        state: "Karnataka",
        description: "Workstation and custom watercooling specialists",
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
        updated_at: "2026-12-11T10:00:00Z",
      },
      {
        id: SHOP_B_ID,
        slug: "zenith-systems",
        name: "Zenith Systems",
        city: "Mumbai",
        state: "Maharashtra",
        description: "Creator rigs and custom builds",
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
        updated_at: "2026-12-09T10:00:00Z",
      },
      {
        id: SHOP_PENDING_ID,
        slug: "secret-unapproved-shop",
        name: "Alpha Secret Pending Shop",
        city: "Delhi",
        state: "Delhi",
        description: "Unapproved internal shop",
        approval_status: "PENDING_APPROVAL",
        is_active: false,
        deleted_at: null,
        updated_at: "2026-12-12T10:00:00Z",
      },
    ],
    components: [
      {
        id: COMP_RYZEN_ID,
        category_id: CAT_CPU_ID,
        slug: "amd-ryzen-7-7800x3d",
        sku_code: "CPU-7800X3D",
        brand: "AMD",
        model_name: "Ryzen 7 7800X3D",
        short_spec_summary: "8-Core 16-Thread AM5 3D V-Cache",
        socket: "AM5",
        ddr_generation: "DDR5",
        form_factor: null,
        specs: { cores: 8, threads: 16, architecture: "Zen 4" },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
        updated_at: "2026-12-11T09:00:00Z",
      },
      {
        id: COMP_GPU_ID,
        category_id: CAT_GPU_ID,
        slug: "nvidia-rtx-4070-super",
        sku_code: "GPU-4070S",
        brand: "ASUS",
        model_name: "RTX 4070 SUPER Dual",
        short_spec_summary: "12GB GDDR6X Dual Fan",
        socket: null,
        ddr_generation: null,
        form_factor: "ATX",
        specs: { vram_gb: 12, chipset: "RTX 4070 SUPER" },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
        updated_at: "2026-12-10T09:00:00Z",
      },
    ],
    pc_builds: [
      {
        id: "bbbb1111-1111-4111-8111-111111111101",
        customer_id: CUST_A_ID,
        name: "Alpha Gaming Rig",
        purpose: "GAMING",
        compatibility_status: "COMPATIBLE",
        deleted_at: null,
        updated_at: "2026-12-12T08:00:00Z",
      },
      {
        id: "bbbb1111-1111-4111-8111-111111111102",
        customer_id: CUST_B_ID,
        name: "Alpha Private Build CustB",
        purpose: "AI_ML",
        compatibility_status: "COMPATIBLE",
        deleted_at: null,
        updated_at: "2026-12-12T08:00:00Z",
      },
    ],
    enquiries: [
      {
        id: "eeee1111-1111-4111-8111-111111111101",
        enquiry_no: "BMR-2026-000501",
        build_name: "Alpha Gaming Rig",
        status: "UNDER_DISCUSSION",
        customer_id: CUST_A_ID,
        shop_id: SHOP_A_ID,
        deleted_at: null,
        updated_at: "2026-12-12T10:00:00Z",
      },
      {
        id: "eeee1111-1111-4111-8111-111111111102",
        enquiry_no: "BMR-2026-000999",
        build_name: "Alpha Secret ShopB Enquiry",
        status: "NEW",
        customer_id: CUST_B_ID,
        shop_id: SHOP_B_ID,
        deleted_at: null,
        updated_at: "2026-12-12T10:00:00Z",
      },
    ],
    shop_components: [
      {
        id: "sc111111-1111-4111-8111-111111111101",
        shop_id: SHOP_A_ID,
        component_id: COMP_RYZEN_ID,
        availability_status: "AVAILABLE",
        stock_status: "IN_STOCK",
        shop_sku: "ALP-7800X3D",
        updated_at: "2026-12-12T10:00:00Z",
      },
      {
        id: "sc111111-1111-4111-8111-111111111102",
        shop_id: SHOP_B_ID,
        component_id: COMP_GPU_ID,
        availability_status: "LIMITED",
        stock_status: "LOW_STOCK",
        shop_sku: "ZEN-4070S",
        updated_at: "2026-12-12T10:00:00Z",
      },
    ],
    enquiry_follow_ups: [
      {
        id: "fu111111-1111-4111-8111-111111111101",
        shop_id: SHOP_A_ID,
        enquiry_id: "eeee1111-1111-4111-8111-111111111101",
        follow_up_type: "CALL_CUSTOMER",
        note: "Confirm AM5 motherboard Alpha option",
        status: "PENDING",
        scheduled_for: "2026-12-13T11:00:00Z",
        updated_at: "2026-12-12T09:00:00Z",
      },
      {
        id: "fu111111-1111-4111-8111-111111111102",
        shop_id: SHOP_B_ID,
        enquiry_id: "eeee1111-1111-4111-8111-111111111102",
        follow_up_type: "CALL_CUSTOMER",
        note: "Secret Alpha follow up on Shop B",
        status: "PENDING",
        scheduled_for: "2026-12-13T11:00:00Z",
        updated_at: "2026-12-12T09:00:00Z",
      },
    ],
    profiles: [
      {
        id: CUST_A_ID,
        full_name: "Aarav Verma",
        email: "aarav@buildmyrig.in",
        default_city: "Bengaluru",
        role: "CUSTOMER",
        account_status: "ACTIVE",
        updated_at: "2026-12-11T10:00:00Z",
      },
      {
        id: CUST_B_ID,
        full_name: "Priya Nair",
        email: "priya@buildmyrig.in",
        default_city: "Mumbai",
        role: "CUSTOMER",
        account_status: "ACTIVE",
        updated_at: "2026-12-11T10:00:00Z",
      },
    ],
  };
}

describe("BuildMyRig Phase 34 Global Search, Caching, SEO & PWA Readiness", () => {
  it("enforces strict role-aware scopes and blocks unauthorized entities across Public, Customer, Shop, and Admin", async () => {
    const state = seedSearchState();
    const adminClient = createPhase34Supabase(state);

    expect(isSearchScopePermitted("PUBLIC", "SHOPS")).toBe(true);
    expect(isSearchScopePermitted("PUBLIC", "BUILDS")).toBe(false);
    expect(getPermittedSearchScopes("SHOP_OWNER")).not.toContain("USERS");

    // Anonymous search must NEVER leak pending shops, customer builds, or customer enquiries
    const publicRes = await searchPlatform(null, { q: "Alpha", scope: "ALL" }, { adminClient });
    expect(publicRes.role).toBe("PUBLIC");
    expect(publicRes.items.some((i) => i.title === "Alpha PC Works")).toBe(true);
    expect(JSON.stringify(publicRes)).not.toContain("Alpha Secret Pending Shop");
    expect(JSON.stringify(publicRes)).not.toContain("Alpha Gaming Rig");
    expect(JSON.stringify(publicRes)).not.toContain("Alpha Private Build CustB");
    expect(findForbiddenCommercialKeys(publicRes)).toEqual([]);

    // Anonymous user explicitly requesting BUILDS or USERS gets 403 FORBIDDEN
    await expect(
      searchPlatform(null, { q: "Alpha", scope: "BUILDS" }, { adminClient }),
    ).rejects.toThrow(/not permitted/);

    // Customer A sees own "Alpha Gaming Rig" build & enquiry, NEVER Customer B's build or Shop B's enquiry
    const custRes = await searchPlatform(CUST_A, { q: "Alpha", scope: "ALL" }, { adminClient });
    expect(
      custRes.items.some((i) => i.entityType === "BUILDS" && i.title === "Alpha Gaming Rig"),
    ).toBe(true);
    expect(JSON.stringify(custRes)).not.toContain("Alpha Private Build CustB");
    expect(JSON.stringify(custRes)).not.toContain("BMR-2026-000999");

    // Shop A Owner searches strictly inside Shop A (sees ALP-7800X3D, BMR-2026-000501, Aarav, follow-up), NEVER Shop B or Priya
    const shopRes = await searchPlatform(SHOP_A_OWNER, { q: "", scope: "ALL" }, { adminClient });
    expect(shopRes.items.some((i) => i.title.includes("BMR-2026-000501"))).toBe(true);
    expect(
      shopRes.items.some((i) => i.entityType === "CUSTOMERS" && i.title === "Aarav Verma"),
    ).toBe(true);
    expect(JSON.stringify(shopRes)).not.toContain("BMR-2026-000999");
    expect(JSON.stringify(shopRes)).not.toContain("ZEN-4070S");
    expect(JSON.stringify(shopRes)).not.toContain("Secret Alpha follow up on Shop B");
    expect(JSON.stringify(shopRes)).not.toContain("priya@buildmyrig.in");

    // Shop A Staff lacks SHOP_ENQUIRY_CUSTOMER_PII_VIEW so customer name is masked and email omitted
    const staffCustRes = await searchPlatform(
      SHOP_A_STAFF,
      { q: "Aarav", scope: "CUSTOMERS" },
      { adminClient },
    );
    expect(staffCustRes.items[0]?.title).toBe("Aarav V.");
    expect(JSON.stringify(staffCustRes)).not.toContain("aarav@buildmyrig.in");

    // Super Admin sees platform users, pending shops, and cross-platform enquiries
    const adminRes = await searchPlatform(
      SUPER_ADMIN,
      { q: "Alpha", scope: "ALL" },
      { adminClient },
    );
    expect(adminRes.items.some((i) => i.title === "Alpha Secret Pending Shop")).toBe(true);
    expect(adminRes.items.some((i) => i.entityType === "ENQUIRIES")).toBe(true);
  });

  it("supports technical spec matching, category filtering, fallback suggestions, and sorting", async () => {
    const state = seedSearchState();
    const adminClient = createPhase34Supabase(state);

    const specMatch = await searchPlatform(
      null,
      { q: "Zen 4", scope: "COMPONENTS", category: "cpu" },
      { adminClient },
    );
    expect(specMatch.items.length).toBe(1);
    expect(specMatch.items[0]?.title).toBe("AMD Ryzen 7 7800X3D");

    const noMatch = await searchPlatform(
      null,
      { q: "nonexistent-gpu-xyz", scope: "ALL" },
      { adminClient },
    );
    expect(noMatch.items).toEqual([]);
    expect(noMatch.fallbackSuggestions.length).toBeGreaterThan(0);
  });

  it("caches public data with bounded TTL and invalidates cleanly by tag", async () => {
    clearAllPublicMemoryCacheForTest();
    let loads = 0;

    const first = await withPublicCache(
      "test:categories",
      60,
      [PUBLIC_CACHE_TAGS.CATEGORIES],
      async () => {
        loads += 1;
        return ["CPU", "GPU"];
      },
    );
    expect(first.cacheHit).toBe(false);
    expect(loads).toBe(1);

    const second = await withPublicCache(
      "test:categories",
      60,
      [PUBLIC_CACHE_TAGS.CATEGORIES],
      async () => {
        loads += 1;
        return ["CPU", "GPU"];
      },
    );
    expect(second.cacheHit).toBe(true);
    expect(loads).toBe(1);

    invalidatePublicCacheByTag(PUBLIC_CACHE_TAGS.CATEGORIES);
    const third = await withPublicCache(
      "test:categories",
      60,
      [PUBLIC_CACHE_TAGS.CATEGORIES],
      async () => {
        loads += 1;
        return ["CPU", "GPU", "RAM"];
      },
    );
    expect(third.cacheHit).toBe(false);
    expect(loads).toBe(2);
  });

  it("configures SEO robots exclusion rules and PWA manifest accurately", () => {
    const robotsConfig = robots();
    const firstRule = Array.isArray(robotsConfig.rules)
      ? robotsConfig.rules[0]
      : robotsConfig.rules;
    expect(firstRule?.disallow).toContain("/admin");
    expect(firstRule?.disallow).toContain("/shop");
    expect(firstRule?.disallow).toContain("/my-builds");
    expect(firstRule?.disallow).toContain("/my-enquiries");
    expect(firstRule?.allow).toContain("/shops");

    const pwaManifest = manifest();
    expect(pwaManifest.display).toBe("standalone");
    expect(pwaManifest.start_url).toBe("/");
    expect(pwaManifest.icons?.some((i) => i.src === "/icon-192.svg")).toBe(true);
  });

  it("finds components past the 80-row boundary and matches multi-token queries with category/unit spacing", async () => {
    const state = seedSearchState();
    state.component_categories.push({
      id: "cccc1111-1111-4111-8111-111111111103",
      slug: "psu",
      name: "Power Supply",
      description: "ATX PSUs",
      is_active: true,
      display_order: 7,
      updated_at: "2026-12-12T10:00:00Z",
    });

    // Insert 90 filler components ahead of the target GPU/PSU
    for (let i = 0; i < 90; i += 1) {
      state.components.push({
        id: `dddd2222-1111-4111-8111-${String(i).padStart(12, "0")}`,
        category_id: CAT_CPU_ID,
        slug: `filler-cpu-${i}`,
        sku_code: `FIL-${i}`,
        brand: "Filler",
        model_name: `Model ${i}`,
        short_spec_summary: "6 Cores",
        socket: "AM5",
        ddr_generation: "DDR5",
        form_factor: null,
        specs: { cores: 6 },
        approval_status: "APPROVED",
        is_active: true,
        deleted_at: null,
        updated_at: "2026-12-12T10:00:00Z",
      });
    }

    state.components.push({
      id: "dddd3333-1111-4111-8111-111111111101",
      category_id: "cccc1111-1111-4111-8111-111111111103",
      slug: "corsair-rm750e-gold",
      sku_code: "PSU-RM750E",
      brand: "Corsair",
      model_name: "RM750e (2023)",
      short_spec_summary: "750 W, ATX, Fully Modular",
      socket: null,
      ddr_generation: null,
      form_factor: "ATX",
      specs: { efficiencyRating: "80+ Gold" },
      approval_status: "APPROVED",
      is_active: true,
      deleted_at: null,
      updated_at: "2026-12-12T10:00:00Z",
    });

    const adminClient = createPhase34Supabase(state);
    const psuRes = await searchPlatform(
      null,
      { q: "750W Gold PSU", scope: "ALL" },
      { adminClient },
    );
    expect(psuRes.items.some((i) => i.title === "Corsair RM750e (2023)")).toBe(true);
  });
});
