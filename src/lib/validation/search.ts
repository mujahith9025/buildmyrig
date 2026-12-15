import { z } from "zod";
import { safeSearchQuerySchema } from "@/lib/validation/common";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import type { AppRole } from "@/types/database.types";

export const SEARCH_SCOPES = [
  "ALL",
  "SHOPS",
  "COMPONENTS",
  "CATEGORIES",
  "BUILDS",
  "ENQUIRIES",
  "INVENTORY",
  "FOLLOW_UPS",
  "CUSTOMERS",
  "USERS",
] as const;

export type SearchScope = (typeof SEARCH_SCOPES)[number];

export const SEARCH_SORTS = ["relevance", "newest", "name_asc"] as const;
export type SearchSortMode = (typeof SEARCH_SORTS)[number];

export const SEARCH_MODES = ["suggest", "full"] as const;
export type SearchQueryMode = (typeof SEARCH_MODES)[number];

export const globalSearchQuerySchema = z
  .object({
    q: safeSearchQuerySchema.optional().default(""),
    scope: z.enum(SEARCH_SCOPES).default("ALL"),
    sort: z.enum(SEARCH_SORTS).default("relevance"),
    category: z
      .string()
      .trim()
      .max(64)
      .regex(/^[a-z0-9-]*$/)
      .optional(),
    mode: z.enum(SEARCH_MODES).default("full"),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(24).default(12),
  })
  .strip();

export type GlobalSearchQueryInput = z.infer<typeof globalSearchQuerySchema>;

export type EffectiveSearchRole = "PUBLIC" | AppRole;

const PERMITTED_SCOPES_BY_ROLE: Record<EffectiveSearchRole, readonly SearchScope[]> = {
  PUBLIC: ["ALL", "SHOPS", "COMPONENTS", "CATEGORIES"],
  CUSTOMER: ["ALL", "SHOPS", "COMPONENTS", "CATEGORIES", "BUILDS", "ENQUIRIES"],
  SHOP_OWNER: ["ALL", "ENQUIRIES", "INVENTORY", "FOLLOW_UPS", "CUSTOMERS", "COMPONENTS"],
  SUPER_ADMIN: ["ALL", "SHOPS", "COMPONENTS", "CATEGORIES", "ENQUIRIES", "USERS"],
};

export function getPermittedSearchScopes(role: EffectiveSearchRole): readonly SearchScope[] {
  return PERMITTED_SCOPES_BY_ROLE[role];
}

export function isSearchScopePermitted(role: EffectiveSearchRole, scope: SearchScope): boolean {
  return PERMITTED_SCOPES_BY_ROLE[role].includes(scope);
}

/**
 * Scores relevance consistently across components, shops, categories, builds, and enquiries.
 * Exact SKU/reference prefix > exact word match > substring containment.
 */
export function computeSearchRelevanceScore(
  query: string,
  primaryTitle: string,
  secondaryTokens: Array<string | null | undefined>,
): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;

  const titleLower = primaryTitle.toLowerCase();
  let score = 0;

  if (titleLower === q) score += 120;
  else if (titleLower.startsWith(q)) score += 90;
  else if (titleLower.includes(q)) score += 60;

  const tokens = q.split(/\s+/).filter(Boolean);
  const hay = [primaryTitle, ...secondaryTokens].filter(Boolean).join(" ").toLowerCase();

  for (const token of tokens) {
    if (titleLower.includes(token)) {
      score += 25;
    } else if (hay.includes(token)) {
      score += 12;
    }
  }

  for (const sec of secondaryTokens) {
    if (!sec) continue;
    const secLower = sec.toLowerCase();
    if (secLower === q) score += 80;
    else if (secLower.startsWith(q)) score += 45;
  }

  return score;
}

export const POPULAR_SEARCH_SUGGESTIONS: readonly string[] = [
  "AM5 Motherboard",
  "RTX 4070",
  "Ryzen 7",
  "DDR5 32GB",
  "750W Gold PSU",
  "NVMe SSD",
] as const;

export function assertNoSearchPriceLeak<T>(payload: T): T {
  return assertCustomerPricePrivacy(payload);
}

function sanitizeSearchTokens(query: string): string[] {
  const raw = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((tok) => tok.replace(/[^a-z0-9.+_-]/g, ""))
    .filter(Boolean);
  const longTokens = raw.filter((tok) => tok.length >= 2);
  const chosen = longTokens.length > 0 ? longTokens : raw;
  return Array.from(new Set(chosen)).slice(0, 4);
}

/**
 * Builds a PostgREST `.or(...)` filter across indexed/searchable component columns
 * so PostgreSQL filters before `.range()` / `.limit()` without rejecting specs/category tokens.
 */
export function buildPostgrestComponentSearchOr(
  query: string,
  matchingCategoryIds: string[] = [],
): string | null {
  const tokens = sanitizeSearchTokens(query);
  if (tokens.length === 0 && matchingCategoryIds.length === 0) {
    return null;
  }

  const clauses: string[] = [];
  for (const tok of tokens) {
    clauses.push(
      `brand.ilike.%${tok}%`,
      `model_name.ilike.%${tok}%`,
      `sku_code.ilike.%${tok}%`,
      `short_spec_summary.ilike.%${tok}%`,
      `socket.ilike.%${tok}%`,
      `ddr_generation.ilike.%${tok}%`,
      `form_factor.ilike.%${tok}%`,
      `slug.ilike.%${tok}%`,
    );
  }
  for (const categoryId of matchingCategoryIds.slice(0, 4)) {
    clauses.push(`category_id.eq.${categoryId}`);
  }
  return clauses.join(",");
}

function normalizeUnitSpacing(text: string): string {
  return text.toLowerCase().replace(/(\d+)\s+(w|gb|tb|mhz|mm|hz)\b/g, "$1$2");
}

/**
 * Multi-token match tolerant of unit spacing ("750 W" vs "750W", "32 GB" vs "32GB").
 */
export function matchesComponentSearchTokens(haystack: string, query: string): boolean {
  const trimmed = query.trim();
  if (!trimmed) return true;
  const normalizedTarget = `${haystack.toLowerCase()} ${normalizeUnitSpacing(haystack)}`;
  const tokens = normalizeUnitSpacing(trimmed).split(/\s+/).filter(Boolean);
  return tokens.every((tok) => normalizedTarget.includes(tok));
}
