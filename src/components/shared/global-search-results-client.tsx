"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, RotateCcw, Search, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { SearchScope, SearchSortMode } from "@/lib/validation/search";
import type { GlobalSearchResultDto } from "@/services/search.service";

interface GlobalSearchResultsClientProps {
  basePath: "/search" | "/shop/search" | "/admin/search";
  heading: string;
  subheading: string;
  initialData: GlobalSearchResultDto;
  initialCategory?: string;
  categories?: Array<{ slug: string; name: string }>;
}

const SCOPE_LABELS: Record<SearchScope, string> = {
  ALL: "All Results",
  SHOPS: "Shops",
  COMPONENTS: "Components",
  CATEGORIES: "Categories",
  BUILDS: "My Saved Builds",
  ENQUIRIES: "Enquiries",
  INVENTORY: "Shop Inventory",
  FOLLOW_UPS: "Follow-Ups",
  CUSTOMERS: "Shop Customers",
  USERS: "Platform Users",
};

export function GlobalSearchResultsClient({
  basePath,
  heading,
  subheading,
  initialData,
  initialCategory = "",
  categories = [],
}: GlobalSearchResultsClientProps) {
  const router = useRouter();
  const [data, setData] = useState<GlobalSearchResultDto>(initialData);
  const [query, setQuery] = useState(initialData.query);
  const [scope, setScope] = useState<SearchScope>(initialData.activeScope);
  const [sort, setSort] = useState<SearchSortMode>(initialData.sort);
  const [category, setCategory] = useState(initialCategory);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function executeQuery(params: {
    q: string;
    scope: SearchScope;
    sort: SearchSortMode;
    category: string;
    page: number;
  }) {
    setLoading(true);
    setErrorMsg(null);

    const urlSp = new URLSearchParams();
    if (params.q.trim()) urlSp.set("q", params.q.trim());
    if (params.scope !== "ALL") urlSp.set("scope", params.scope);
    if (params.sort !== "relevance") urlSp.set("sort", params.sort);
    if (params.category) urlSp.set("category", params.category);
    if (params.page > 1) urlSp.set("page", String(params.page));

    const qs = urlSp.toString();
    router.replace(qs ? `${basePath}?${qs}` : basePath, { scroll: false });

    try {
      const apiSp = new URLSearchParams({
        q: params.q.trim(),
        scope: params.scope,
        sort: params.sort,
        page: String(params.page),
        pageSize: "12",
      });
      if (params.category) apiSp.set("category", params.category);

      const res = await fetch(`/api/v1/search?${apiSp.toString()}`);
      const json = (await res.json()) as {
        ok: boolean;
        data?: GlobalSearchResultDto;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Unable to load search results.");
        return;
      }
      setData(json.data);
    } catch {
      setErrorMsg("Network error while fetching search results.");
    } finally {
      setLoading(false);
    }
  }

  // Debounced live refinement on rapid typing inside the results search bar
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === data.query && scope === data.activeScope && sort === data.sort) {
      return;
    }
    const timer = window.setTimeout(() => {
      void executeQuery({ q: query, scope, sort, category, page: 1 });
    }, 320);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return (
    <div className="space-y-6">
      <div className="space-y-1.5 border-b border-border pb-5">
        <div className="flex flex-wrap items-center gap-2">
          {data.role === "SUPER_ADMIN" || data.role === "SHOP_OWNER" ? (
            <Badge variant="primary">Role Scope: {data.role}</Badge>
          ) : null}
          <span className="text-xs text-muted-foreground tabular-nums">
            {data.pagination.totalCount} {data.pagination.totalCount === 1 ? "match" : "matches"}
            {data.role === "SUPER_ADMIN" || data.role === "SHOP_OWNER"
              ? ` · ${data.durationMs}ms`
              : ""}
          </span>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{heading}</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">{subheading}</p>
      </div>

      {/* Filter & Search Bar */}
      <Card className="rounded-2xl">
        <CardContent className="space-y-4 pt-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void executeQuery({ q: query, scope, sort, category, page: 1 });
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <label htmlFor="portal-search-query" className="sr-only">
              Search query
            </label>
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                id="portal-search-query"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type brand, model, spec, shop, build, or enquiry ref…"
                className="min-h-11 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground"
              />
            </div>
            <Button type="submit" loading={loading} className="min-h-11 shrink-0">
              Search
            </Button>
          </form>

          {/* Scope filter chips */}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Search entity scope">
            {data.permittedScopes.map((sc) => {
              const count =
                sc === "ALL" ? undefined : data.facetCounts[sc as Exclude<SearchScope, "ALL">];
              return (
                <Button
                  key={sc}
                  type="button"
                  size="sm"
                  variant={scope === sc ? "primary" : "outline"}
                  aria-pressed={scope === sc}
                  onClick={() => {
                    setScope(sc);
                    void executeQuery({ q: query, scope: sc, sort, category, page: 1 });
                  }}
                  className="min-h-10 rounded-full"
                >
                  <span>{SCOPE_LABELS[sc]}</span>
                  {typeof count === "number" ? (
                    <span className="ml-1 text-xs opacity-80 tabular-nums">({count})</span>
                  ) : null}
                </Button>
              );
            })}
          </div>

          {/* Sort & Category controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            {categories.length > 0 && (scope === "ALL" || scope === "COMPONENTS") ? (
              <div className="flex items-center gap-2">
                <label htmlFor="search-category-filter" className="text-xs text-muted-foreground">
                  Category:
                </label>
                <select
                  id="search-category-filter"
                  value={category}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    setCategory(nextCat);
                    void executeQuery({ q: query, scope, sort, category: nextCat, page: 1 });
                  }}
                  className="min-h-10 rounded-lg border border-border bg-card px-2.5 text-xs text-foreground"
                >
                  <option value="">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.slug} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <label htmlFor="search-sort-select" className="text-xs text-muted-foreground">
                Sort:
              </label>
              <select
                id="search-sort-select"
                value={sort}
                onChange={(e) => {
                  const nextSort = e.target.value as SearchSortMode;
                  setSort(nextSort);
                  void executeQuery({ q: query, scope, sort: nextSort, category, page: 1 });
                }}
                className="min-h-10 rounded-lg border border-border bg-card px-2.5 text-xs text-foreground"
              >
                <option value="relevance">Best Relevance</option>
                <option value="newest">Recently Updated</option>
                <option value="name_asc">Title (A–Z)</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {errorMsg ? (
        <Alert variant="error">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Search Failed</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void executeQuery({ q: query, scope, sort, category, page: 1 })}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Results list */}
      {data.items.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>No matching results</span>
            </CardTitle>
            <CardDescription>
              Try adjusting your keywords, clearing category filters, or choosing a suggestion
              below.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {data.fallbackSuggestions.map((sug) => (
                <Button
                  key={sug}
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setQuery(sug);
                    setScope("ALL");
                    setCategory("");
                    void executeQuery({ q: sug, scope: "ALL", sort, category: "", page: 1 });
                  }}
                >
                  {sug}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {data.items.map((item) => (
            <Link
              key={`${item.entityType}:${item.id}`}
              href={item.href}
              className="group flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <Badge variant="neutral">{item.badge}</Badge>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none group-hover:text-primary"
                    aria-hidden="true"
                  />
                </div>
                <h2 className="font-display text-base font-semibold text-foreground break-words">
                  {item.title}
                </h2>
                <p className="text-xs leading-relaxed text-muted-foreground break-words">
                  {item.subtitle}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}

      {data.pagination.totalPages > 1 ? (
        <div className="flex items-center justify-between pt-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loading || data.pagination.page <= 1}
            onClick={() =>
              void executeQuery({
                q: query,
                scope,
                sort,
                category,
                page: data.pagination.page - 1,
              })
            }
            className="min-h-11"
          >
            Previous
          </Button>
          <span className="text-xs text-muted-foreground tabular-nums">
            Page {data.pagination.page} of {data.pagination.totalPages}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loading || data.pagination.page >= data.pagination.totalPages}
            onClick={() =>
              void executeQuery({
                q: query,
                scope,
                sort,
                category,
                page: data.pagination.page + 1,
              })
            }
            className="min-h-11"
          >
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}
