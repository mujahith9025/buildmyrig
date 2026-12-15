import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { hasShopPermission } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import {
  PUBLIC_CACHE_TAGS,
  PUBLIC_CACHE_TTL_SECONDS,
  withPublicCache,
} from "@/lib/cache/public-cache";
import { isSupabaseConfigured } from "@/lib/env";
import { applyComponentOrFilter, fetchCandidateRows } from "@/lib/supabase/search-query";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  POPULAR_SEARCH_SUGGESTIONS,
  assertNoSearchPriceLeak,
  buildPostgrestComponentSearchOr,
  computeSearchRelevanceScore,
  getPermittedSearchScopes,
  globalSearchQuerySchema,
  isSearchScopePermitted,
  matchesComponentSearchTokens,
  type EffectiveSearchRole,
  type SearchScope,
  type SearchSortMode,
} from "@/lib/validation/search";
import { maskReviewerName } from "@/services/review.service";
import type { Database } from "@/types/database.types";

export interface SearchServiceDeps {
  supabase?: SupabaseClient<Database> | null;
  adminClient?: SupabaseClient<Database> | null;
}

export interface GlobalSearchItemDto {
  id: string;
  entityType: Exclude<SearchScope, "ALL">;
  title: string;
  subtitle: string;
  badge: string;
  href: string;
  updatedAt: string | null;
  relevanceScore: number;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface GlobalSearchResultDto {
  query: string;
  role: EffectiveSearchRole;
  activeScope: SearchScope;
  permittedScopes: readonly SearchScope[];
  sort: SearchSortMode;
  configured: boolean;
  items: GlobalSearchItemDto[];
  facetCounts: Partial<Record<Exclude<SearchScope, "ALL">, number>>;
  suggestions: string[];
  fallbackSuggestions: string[];
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
  durationMs: number;
}

const SCOPE_LIMIT = 40;

function resolveEffectiveSearchRole(context: AuthenticatedContext | null): EffectiveSearchRole {
  if (!context) return "PUBLIC";
  if (context.role === "SHOP_OWNER") {
    return context.shopApprovalStatus === "APPROVED" && context.shopId ? "SHOP_OWNER" : "PUBLIC";
  }
  return context.role;
}

async function resolveSearchClient(
  role: EffectiveSearchRole,
  deps?: SearchServiceDeps,
): Promise<SupabaseClient<Database> | null> {
  if (deps?.adminClient) return deps.adminClient;
  if (deps?.supabase) return deps.supabase;
  if (!isSupabaseConfigured()) return null;
  if (role === "PUBLIC") {
    return await getSupabaseServerClient();
  }
  return getSupabaseAdminClient();
}

function includesNormalized(haystack: string, needle: string): boolean {
  if (!needle) return true;
  const tokens = needle.toLowerCase().split(/\s+/).filter(Boolean);
  const target = haystack.toLowerCase();
  return tokens.every((t) => target.includes(t));
}

function flattenSpecsText(specs: Record<string, unknown> | null | undefined): string {
  if (!specs) return "";
  return Object.entries(specs)
    .map(([k, v]) => `${k} ${Array.isArray(v) ? v.join(" ") : String(v ?? "")}`)
    .join(" ");
}

function sortSearchItems(
  items: GlobalSearchItemDto[],
  sort: SearchSortMode,
): GlobalSearchItemDto[] {
  const copy = [...items];
  copy.sort((a, b) => {
    if (sort === "name_asc") {
      return a.title.localeCompare(b.title);
    }
    if (sort === "newest") {
      const cmp = (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
      return cmp !== 0 ? cmp : b.relevanceScore - a.relevanceScore;
    }
    if (b.relevanceScore !== a.relevanceScore) {
      return b.relevanceScore - a.relevanceScore;
    }
    return a.title.localeCompare(b.title);
  });
  return copy;
}

export async function searchPlatform(
  context: AuthenticatedContext | null,
  rawQuery: Record<string, unknown>,
  deps?: SearchServiceDeps,
): Promise<GlobalSearchResultDto> {
  const startedAt = Date.now();
  const parsed = globalSearchQuerySchema.parse(rawQuery);
  const role = resolveEffectiveSearchRole(context);
  const permittedScopes = getPermittedSearchScopes(role);

  if (!isSearchScopePermitted(role, parsed.scope)) {
    throw new AppError(
      "FORBIDDEN",
      `Search scope '${parsed.scope}' is not permitted for role '${role}'.`,
      403,
    );
  }

  // Only cache anonymous public suggest calls to prevent leaking user/shop records
  if (role === "PUBLIC" && parsed.mode === "suggest" && !deps?.adminClient && !deps?.supabase) {
    const cacheKey = `search:public:suggest:${parsed.q.toLowerCase()}:${parsed.scope}:${parsed.category ?? ""}`;
    const { data } = await withPublicCache(
      cacheKey,
      PUBLIC_CACHE_TTL_SECONDS.PUBLIC_SEARCH,
      [PUBLIC_CACHE_TAGS.SHOPS, PUBLIC_CACHE_TAGS.COMPONENTS, PUBLIC_CACHE_TAGS.CATEGORIES],
      () => executeRoleScopedSearch(null, role, permittedScopes, parsed, startedAt, deps),
    );
    return data;
  }

  return executeRoleScopedSearch(context, role, permittedScopes, parsed, startedAt, deps);
}

async function executeRoleScopedSearch(
  context: AuthenticatedContext | null,
  role: EffectiveSearchRole,
  permittedScopes: readonly SearchScope[],
  query: ReturnType<typeof globalSearchQuerySchema.parse>,
  startedAt: number,
  deps?: SearchServiceDeps,
): Promise<GlobalSearchResultDto> {
  const client = await resolveSearchClient(role, deps);
  const q = query.q.trim();

  if (!client) {
    return {
      query: q,
      role,
      activeScope: query.scope,
      permittedScopes,
      sort: query.sort,
      configured: false,
      items: [],
      facetCounts: {},
      suggestions: [...POPULAR_SEARCH_SUGGESTIONS],
      fallbackSuggestions: [...POPULAR_SEARCH_SUGGESTIONS],
      pagination: { page: query.page, pageSize: query.pageSize, totalCount: 0, totalPages: 1 },
      durationMs: Math.max(0, Date.now() - startedAt),
    };
  }

  const wants = (scope: Exclude<SearchScope, "ALL">) =>
    permittedScopes.includes(scope) && (query.scope === "ALL" || query.scope === scope);

  const collected: GlobalSearchItemDto[] = [];
  const facetCounts: Partial<Record<Exclude<SearchScope, "ALL">, number>> = {};

  // 1. CATEGORIES (Public, Customer, Super Admin)
  let categoryById = new Map<string, { id: string; slug: string; name: string }>();
  if (wants("CATEGORIES") || wants("COMPONENTS")) {
    const { data: catRows } = await client
      .from("component_categories")
      .select("id, slug, name, description, is_active, updated_at")
      .order("display_order", { ascending: true });

    const visibleCats = (catRows ?? []).filter((c) => role === "SUPER_ADMIN" || c.is_active);
    categoryById = new Map(
      visibleCats.map((c) => [c.id, { id: c.id, slug: c.slug, name: c.name }]),
    );

    if (wants("CATEGORIES")) {
      const catHits: GlobalSearchItemDto[] = [];
      for (const c of visibleCats) {
        if (!q || includesNormalized(`${c.name} ${c.slug} ${c.description ?? ""}`, q)) {
          catHits.push({
            id: c.id,
            entityType: "CATEGORIES",
            title: c.name,
            subtitle: c.description ?? `Browse ${c.name} components`,
            badge: "Category",
            href: role === "SUPER_ADMIN" ? `/admin/categories` : `/components/category/${c.slug}`,
            updatedAt: c.updated_at ?? null,
            relevanceScore: q
              ? computeSearchRelevanceScore(q, c.name, [c.slug, c.description])
              : 40,
          });
        }
      }
      facetCounts.CATEGORIES = catHits.length;
      collected.push(...catHits);
    }
  }

  // 2. SHOPS (Public, Customer, Super Admin)
  if (wants("SHOPS")) {
    let shopsQuery = client
      .from("shops")
      .select("id, slug, name, city, state, description, approval_status, is_active, updated_at")
      .is("deleted_at", null)
      .limit(SCOPE_LIMIT);

    if (role !== "SUPER_ADMIN") {
      shopsQuery = shopsQuery.eq("approval_status", "APPROVED").eq("is_active", true);
    }

    const { data: shopRows } = await shopsQuery;
    const shopHits: GlobalSearchItemDto[] = [];
    for (const s of shopRows ?? []) {
      if (role !== "SUPER_ADMIN" && (s.approval_status !== "APPROVED" || !s.is_active)) continue;
      if (!q || includesNormalized(`${s.name} ${s.city} ${s.state} ${s.description ?? ""}`, q)) {
        shopHits.push({
          id: s.id,
          entityType: "SHOPS",
          title: s.name,
          subtitle: `${s.city}, ${s.state}${s.description ? ` — ${s.description.slice(0, 72)}` : ""}`,
          badge: role === "SUPER_ADMIN" ? `Shop (${s.approval_status})` : "Approved Shop",
          href: role === "SUPER_ADMIN" ? `/admin/shops/${s.id}` : `/shops/${s.slug}`,
          updatedAt: s.updated_at ?? null,
          relevanceScore: q
            ? computeSearchRelevanceScore(q, s.name, [s.city, s.state, s.description])
            : 50,
        });
      }
    }
    facetCounts.SHOPS = shopHits.length;
    collected.push(...shopHits);
  }

  // 3. COMPONENTS (All roles — approved active only unless Super Admin)
  if (wants("COMPONENTS")) {
    let compQuery = client
      .from("components")
      .select(
        "id, category_id, slug, sku_code, brand, model_name, short_spec_summary, socket, ddr_generation, form_factor, specs, approval_status, is_active, updated_at",
      )
      .is("deleted_at", null);

    if (role !== "SUPER_ADMIN") {
      compQuery = compQuery.eq("approval_status", "APPROVED").eq("is_active", true);
    }

    if (query.category) {
      const catMatches = Array.from(categoryById.values()).filter((c) => c.slug === query.category);
      if (catMatches[0]) {
        compQuery = compQuery.eq("category_id", catMatches[0].id);
      }
    }

    let compRows: Array<{
      id: string;
      category_id: string;
      slug: string;
      sku_code: string;
      brand: string;
      model_name: string;
      short_spec_summary: string | null;
      socket: string | null;
      ddr_generation: string | null;
      form_factor: string | null;
      specs: Record<string, unknown> | null;
      approval_status: string;
      is_active: boolean;
      updated_at: string | null;
    }> = [];

    if (q) {
      const qToks = q.toLowerCase().split(/\s+/).filter(Boolean);
      const matchedCatIds = Array.from(categoryById.values())
        .filter((c) => {
          const catText = `${c.name} ${c.slug}`.toLowerCase();
          return qToks.some((tok) => tok.length >= 2 && catText.includes(tok));
        })
        .map((c) => c.id);
      compQuery = applyComponentOrFilter(
        compQuery,
        buildPostgrestComponentSearchOr(q, matchedCatIds),
      );
      const fetched = await fetchCandidateRows<(typeof compRows)[number]>(compQuery, 3000);
      compRows = fetched.data;
    } else {
      const { data } = await compQuery.limit(SCOPE_LIMIT * 2);
      compRows = (data ?? []) as typeof compRows;
    }

    const compHits: GlobalSearchItemDto[] = [];
    for (const comp of compRows) {
      if (role !== "SUPER_ADMIN" && (comp.approval_status !== "APPROVED" || !comp.is_active)) {
        continue;
      }
      const cat = categoryById.get(comp.category_id);
      if (query.category && cat?.slug !== query.category) {
        continue;
      }

      const specText = flattenSpecsText(comp.specs);
      const hay = `${comp.brand} ${comp.model_name} ${comp.sku_code} ${comp.short_spec_summary ?? ""} ${comp.socket ?? ""} ${comp.ddr_generation ?? ""} ${comp.form_factor ?? ""} ${cat?.name ?? ""} ${cat?.slug ?? ""} ${specText}`;
      if (!q || matchesComponentSearchTokens(hay, q)) {
        const displayTitle = `${comp.brand} ${comp.model_name}`;
        compHits.push({
          id: comp.id,
          entityType: "COMPONENTS",
          title: displayTitle,
          subtitle: comp.short_spec_summary ?? `${cat?.name ?? "Component"} · ${comp.sku_code}`,
          badge: cat?.name ?? "Hardware",
          href:
            role === "SUPER_ADMIN"
              ? `/admin/components/${comp.id}`
              : role === "SHOP_OWNER"
                ? `/shop/inventory`
                : `/components/${comp.slug}`,
          updatedAt: comp.updated_at ?? null,
          relevanceScore: q
            ? computeSearchRelevanceScore(q, displayTitle, [
                comp.sku_code,
                comp.brand,
                comp.socket,
                comp.ddr_generation,
                comp.form_factor,
                cat?.name,
                cat?.slug,
                specText,
              ])
            : 45,
        });
      }
    }
    facetCounts.COMPONENTS = compHits.length;
    collected.push(...compHits);
  }

  // 4. CUSTOMER OWN SAVED BUILDS (Customer ONLY)
  if (role === "CUSTOMER" && context && wants("BUILDS")) {
    const { data: builds } = await client
      .from("pc_builds")
      .select("id, name, purpose, compatibility_status, updated_at, customer_id")
      .eq("customer_id", context.userId)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(SCOPE_LIMIT);

    const buildHits: GlobalSearchItemDto[] = [];
    for (const b of builds ?? []) {
      if (b.customer_id !== context.userId) continue;
      if (!q || includesNormalized(`${b.name} ${b.purpose ?? ""} ${b.compatibility_status}`, q)) {
        buildHits.push({
          id: b.id,
          entityType: "BUILDS",
          title: b.name,
          subtitle: `${b.purpose ?? "Custom Build"} · Compatibility: ${b.compatibility_status}`,
          badge: "Saved Build",
          href: `/my-builds/${b.id}`,
          updatedAt: b.updated_at ?? null,
          relevanceScore: q
            ? computeSearchRelevanceScore(q, b.name, [b.purpose, b.compatibility_status])
            : 55,
        });
      }
    }
    facetCounts.BUILDS = buildHits.length;
    collected.push(...buildHits);
  }

  // 5. ENQUIRIES (Role-scoped: Customer own | Shop Owner own shop | Super Admin platform)
  if (wants("ENQUIRIES")) {
    let enqQuery = client
      .from("enquiries")
      .select("id, enquiry_no, build_name, status, customer_id, shop_id, updated_at")
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(SCOPE_LIMIT);

    if (role === "CUSTOMER" && context) {
      enqQuery = enqQuery.eq("customer_id", context.userId);
    } else if (role === "SHOP_OWNER" && context?.shopId) {
      enqQuery = enqQuery.eq("shop_id", context.shopId);
    }

    const { data: enqRows } = await enqQuery;
    const enqHits: GlobalSearchItemDto[] = [];
    for (const e of enqRows ?? []) {
      if (role === "CUSTOMER" && e.customer_id !== context?.userId) continue;
      if (role === "SHOP_OWNER" && e.shop_id !== context?.shopId) continue;
      if (!q || includesNormalized(`${e.enquiry_no} ${e.build_name} ${e.status}`, q)) {
        enqHits.push({
          id: e.id,
          entityType: "ENQUIRIES",
          title: `${e.enquiry_no} — ${e.build_name}`,
          subtitle: `Status: ${e.status.replaceAll("_", " ")}`,
          badge: "Enquiry",
          href:
            role === "SHOP_OWNER"
              ? `/shop/enquiries/${e.id}`
              : role === "SUPER_ADMIN"
                ? `/admin/enquiries`
                : `/my-enquiries/${e.id}`,
          updatedAt: e.updated_at ?? null,
          relevanceScore: q
            ? computeSearchRelevanceScore(q, e.enquiry_no, [e.build_name, e.status])
            : 65,
        });
      }
    }
    facetCounts.ENQUIRIES = enqHits.length;
    collected.push(...enqHits);
  }

  // 6. SHOP INVENTORY (Shop Owner strictly scoped to own shopId; never leaks prices)
  if (role === "SHOP_OWNER" && context?.shopId && wants("INVENTORY")) {
    const { data: invRows } = await client
      .from("shop_components")
      .select("id, shop_id, component_id, availability_status, stock_status, shop_sku, updated_at")
      .eq("shop_id", context.shopId)
      .limit(SCOPE_LIMIT);

    const compIds = Array.from(new Set((invRows ?? []).map((r) => r.component_id)));
    const { data: compDetails } =
      compIds.length > 0
        ? await client
            .from("components")
            .select("id, brand, model_name, sku_code")
            .in("id", compIds)
        : {
            data: [] as Array<{ id: string; brand: string; model_name: string; sku_code: string }>,
          };

    const compById = new Map((compDetails ?? []).map((c) => [c.id, c]));
    const invHits: GlobalSearchItemDto[] = [];
    for (const inv of invRows ?? []) {
      if (inv.shop_id !== context.shopId) continue;
      const comp = compById.get(inv.component_id);
      const name = comp ? `${comp.brand} ${comp.model_name}` : "Inventory Item";
      const hay = `${name} ${comp?.sku_code ?? ""} ${inv.shop_sku ?? ""} ${inv.availability_status}`;
      if (!q || includesNormalized(hay, q)) {
        invHits.push({
          id: inv.id,
          entityType: "INVENTORY",
          title: name,
          subtitle: `Availability: ${inv.availability_status} · SKU: ${inv.shop_sku ?? comp?.sku_code ?? "N/A"}`,
          badge: "Shop Stock",
          href: "/shop/inventory",
          updatedAt: inv.updated_at ?? null,
          relevanceScore: q
            ? computeSearchRelevanceScore(q, name, [
                inv.shop_sku,
                comp?.sku_code,
                inv.availability_status,
              ])
            : 50,
        });
      }
    }
    facetCounts.INVENTORY = invHits.length;
    collected.push(...invHits);
  }

  // 7. SHOP FOLLOW-UPS (Shop Owner strictly scoped to own shopId)
  if (role === "SHOP_OWNER" && context?.shopId && wants("FOLLOW_UPS")) {
    const { data: followRows } = await client
      .from("enquiry_follow_ups")
      .select("id, shop_id, enquiry_id, follow_up_type, note, status, scheduled_for, updated_at")
      .eq("shop_id", context.shopId)
      .limit(SCOPE_LIMIT);

    const fuHits: GlobalSearchItemDto[] = [];
    for (const fu of followRows ?? []) {
      if (fu.shop_id !== context.shopId) continue;
      if (!q || includesNormalized(`${fu.follow_up_type} ${fu.note ?? ""} ${fu.status}`, q)) {
        fuHits.push({
          id: fu.id,
          entityType: "FOLLOW_UPS",
          title: `${fu.follow_up_type.replaceAll("_", " ")} (${fu.status})`,
          subtitle: fu.note ? fu.note.slice(0, 80) : `Scheduled: ${fu.scheduled_for}`,
          badge: "Follow-Up",
          href: `/shop/follow-ups`,
          updatedAt: fu.updated_at ?? null,
          relevanceScore: q
            ? computeSearchRelevanceScore(q, fu.follow_up_type, [fu.note, fu.status])
            : 45,
        });
      }
    }
    facetCounts.FOLLOW_UPS = fuHits.length;
    collected.push(...fuHits);
  }

  // 8. SHOP AUTHORIZED CUSTOMERS (Shop Owner only; only customers with an enquiry on THAT shop)
  if (role === "SHOP_OWNER" && context?.shopId && wants("CUSTOMERS")) {
    const { data: shopEnqs } = await client
      .from("enquiries")
      .select("customer_id")
      .eq("shop_id", context.shopId)
      .is("deleted_at", null);

    const allowedCustomerIds = Array.from(new Set((shopEnqs ?? []).map((e) => e.customer_id)));
    if (allowedCustomerIds.length > 0) {
      const canViewPii = hasShopPermission(
        context.shopMemberRole,
        "SHOP_ENQUIRY_CUSTOMER_PII_VIEW",
      );
      const { data: custProfiles } = await client
        .from("profiles")
        .select("id, full_name, email, default_city, updated_at")
        .in("id", allowedCustomerIds);

      const custHits: GlobalSearchItemDto[] = [];
      for (const p of custProfiles ?? []) {
        const displayName = canViewPii
          ? (p.full_name ?? "Customer")
          : maskReviewerName(p.full_name);
        const searchHay = canViewPii
          ? `${p.full_name ?? ""} ${p.email ?? ""} ${p.default_city ?? ""}`
          : `${p.full_name ?? ""} ${p.default_city ?? ""}`;
        if (!q || includesNormalized(searchHay, q)) {
          custHits.push({
            id: p.id,
            entityType: "CUSTOMERS",
            title: displayName,
            subtitle: canViewPii
              ? `${p.email}${p.default_city ? ` · ${p.default_city}` : ""}`
              : `Verified shop customer${p.default_city ? ` · ${p.default_city}` : ""}`,
            badge: "Shop Customer",
            href: "/shop/customers",
            updatedAt: p.updated_at ?? null,
            relevanceScore: q
              ? computeSearchRelevanceScore(q, displayName, [
                  canViewPii ? p.email : null,
                  p.default_city,
                ])
              : 45,
          });
        }
      }
      facetCounts.CUSTOMERS = custHits.length;
      collected.push(...custHits);
    } else {
      facetCounts.CUSTOMERS = 0;
    }
  }

  // 9. SUPER ADMIN USERS SEARCH (Super Admin ONLY)
  if (role === "SUPER_ADMIN" && wants("USERS")) {
    const { data: userRows } = await client
      .from("profiles")
      .select("id, full_name, email, role, account_status, updated_at")
      .limit(SCOPE_LIMIT);

    const userHits: GlobalSearchItemDto[] = [];
    for (const u of userRows ?? []) {
      if (!q || includesNormalized(`${u.full_name ?? ""} ${u.email} ${u.role}`, q)) {
        userHits.push({
          id: u.id,
          entityType: "USERS",
          title: u.full_name ?? u.email,
          subtitle: `${u.email} · ${u.role} (${u.account_status})`,
          badge: "User",
          href: "/admin/users",
          updatedAt: u.updated_at ?? null,
          relevanceScore: q
            ? computeSearchRelevanceScore(q, u.full_name ?? u.email, [u.email, u.role])
            : 40,
        });
      }
    }
    facetCounts.USERS = userHits.length;
    collected.push(...userHits);
  }

  const sorted = sortSearchItems(collected, query.sort);
  const pageSize = query.mode === "suggest" ? Math.min(8, query.pageSize) : query.pageSize;
  const totalCount = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(query.page, totalPages);
  const start = (safePage - 1) * pageSize;
  const pagedItems = sorted.slice(start, start + pageSize);

  const suggestions = Array.from(new Set(sorted.slice(0, 6).map((item) => item.title)));

  const result: GlobalSearchResultDto = {
    query: q,
    role,
    activeScope: query.scope,
    permittedScopes,
    sort: query.sort,
    configured: true,
    items: pagedItems,
    facetCounts,
    suggestions,
    fallbackSuggestions: [...POPULAR_SEARCH_SUGGESTIONS],
    pagination: {
      page: safePage,
      pageSize,
      totalCount,
      totalPages,
    },
    durationMs: Math.max(0, Date.now() - startedAt),
  };

  if (role === "PUBLIC" || role === "CUSTOMER") {
    return assertNoSearchPriceLeak(result);
  }
  return result;
}
