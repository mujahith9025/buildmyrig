"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { SHOP_FULFILLMENT_MODES, SHOP_PUBLIC_SORT_OPTIONS } from "@/lib/validation/shop";
import type { PublicShopCardDto } from "@/services/public-shop.service";

const FULFILLMENT_LABELS: Record<string, string> = {
  LOCAL_PICKUP: "Local Pickup",
  CITY_DELIVERY: "City Delivery",
  PAN_INDIA: "Pan-India Shipping",
};

const SORT_LABELS: Record<(typeof SHOP_PUBLIC_SORT_OPTIONS)[number], string> = {
  name_asc: "Name (A–Z)",
  name_desc: "Name (Z–A)",
  most_stocked: "Most Stocked Parts",
  newest: "Newest Partner Shops",
};

interface PublicShopsClientProps {
  configured: boolean;
  initialShops: PublicShopCardDto[];
  initialCities: string[];
  initialPagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
  initialSelectedShopSlug?: string | null;
  initialSelectedShopName?: string | null;
  initialFilters?: {
    q: string;
    city: string;
    fulfillment: string;
    sort: (typeof SHOP_PUBLIC_SORT_OPTIONS)[number];
  };
}

export function PublicShopsClient({
  configured,
  initialShops,
  initialCities,
  initialPagination,
  initialSelectedShopSlug = null,
  initialSelectedShopName = null,
  initialFilters = { q: "", city: "", fulfillment: "ALL", sort: "name_asc" },
}: PublicShopsClientProps) {
  const router = useRouter();
  const [shops, setShops] = useState(initialShops);
  const [cities, setCities] = useState(initialCities);
  const [pagination, setPagination] = useState(initialPagination);
  const [query, setQuery] = useState(initialFilters.q);
  const [city, setCity] = useState(initialFilters.city);
  const [fulfillment, setFulfillment] = useState(initialFilters.fulfillment);
  const [sort, setSort] = useState<(typeof SHOP_PUBLIC_SORT_OPTIONS)[number]>(initialFilters.sort);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(initialSelectedShopSlug);
  const [selectedName, setSelectedName] = useState<string | null>(initialSelectedShopName);
  const [searching, setSearching] = useState(false);
  const [selectingSlug, setSelectingSlug] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const hasActiveFilters =
    Boolean(query.trim()) || Boolean(city.trim()) || fulfillment !== "ALL" || sort !== "name_asc";

  async function runQuery(overrides?: {
    page?: number;
    q?: string;
    city?: string;
    fulfillment?: string;
    sort?: (typeof SHOP_PUBLIC_SORT_OPTIONS)[number];
  }) {
    setSearching(true);
    setErrorMsg(null);
    const nextQ = overrides?.q ?? query;
    const nextCity = overrides?.city ?? city;
    const nextFulfillment = overrides?.fulfillment ?? fulfillment;
    const nextSort = overrides?.sort ?? sort;
    const nextPage = overrides?.page ?? 1;

    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        pageSize: String(pagination.pageSize || 12),
        sort: nextSort,
      });
      if (nextQ.trim()) params.set("q", nextQ.trim());
      if (nextCity.trim()) params.set("city", nextCity.trim());
      if (nextFulfillment !== "ALL") params.set("fulfillment", nextFulfillment);

      const res = await fetch(`/api/v1/shops?${params.toString()}`, { cache: "no-store" });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
        data?: {
          shops: PublicShopCardDto[];
          availableCities: string[];
          pagination: { page: number; pageSize: number; totalCount: number; totalPages: number };
        };
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Unable to load approved shops right now.");
        return;
      }

      setShops(json.data.shops);
      setCities(json.data.availableCities);
      setPagination(json.data.pagination);
    } catch {
      setErrorMsg("Network error while querying approved shops. Please retry.");
    } finally {
      setSearching(false);
    }
  }

  function handleClearFilters() {
    setQuery("");
    setCity("");
    setFulfillment("ALL");
    setSort("name_asc");
    setSheetOpen(false);
    void runQuery({ page: 1, q: "", city: "", fulfillment: "ALL", sort: "name_asc" });
  }

  async function handleSelectShop(shop: PublicShopCardDto) {
    setSelectingSlug(shop.slug);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/shop-selection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopSlug: shop.slug }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error?.message ?? "Unable to lock selected shop.");
        return;
      }
      setSelectedSlug(shop.slug);
      setSelectedName(shop.name);
      router.push(`/builder?shop=${shop.slug}`);
      router.refresh();
    } catch {
      setErrorMsg("Network error while saving shop selection.");
    } finally {
      setSelectingSlug(null);
    }
  }

  async function handleClearSelection() {
    setErrorMsg(null);
    try {
      await fetch("/api/v1/shop-selection", { method: "DELETE" });
      setSelectedSlug(null);
      setSelectedName(null);
      router.refresh();
    } catch {
      setErrorMsg("Unable to clear active shop selection.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{pagination.totalCount} Verified Shops</span>
            </Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Approved Computer Shops
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            Every listed vendor is Super Admin verified and active. Explore public store profiles,
            check stocked hardware categories, and select a shop before configuring your custom PC.
          </p>
        </div>
        <Button variant="outline" asChild className="min-h-11">
          <Link href="/shop/apply">Apply as Partner Shop</Link>
        </Button>
      </div>

      {selectedSlug && selectedName ? (
        <Alert variant="success">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Active Builder Shop: {selectedName}</AlertTitle>
          <AlertDescription className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <span>Your PC builder is currently linked to this approved shop.</span>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" asChild>
                <Link href={`/builder?shop=${selectedSlug}`}>
                  <span>Go to Builder</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={handleClearSelection}>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Selection</span>
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : null}

      {!configured ? (
        <Alert variant="info">
          <AlertTitle>Supabase Catalogue Not Linked Yet</AlertTitle>
          <AlertDescription>
            Approved computer shops load automatically from Supabase once{" "}
            <code className="font-mono text-xs">.env.local</code> credentials are configured.
          </AlertDescription>
        </Alert>
      ) : null}

      {errorMsg ? (
        <Alert variant="error">
          <AlertTitle>Shop Discovery Error</AlertTitle>
          <AlertDescription className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <span>{errorMsg}</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void runQuery()}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <datalist id="approved-shop-cities">
        {cities.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      {/* NukePC Two-Column Catalog Stage on Desktop + Sticky Mobile Drawer */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Desktop Sticky Filter Sidebar */}
        <aside
          aria-label="Shop discovery filters"
          className="hidden space-y-5 rounded-2xl border border-border bg-surface p-5 shadow-xs lg:sticky lg:top-[88px] lg:block"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-foreground">Filters</h2>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleClearFilters}
                className="text-xs font-medium text-primary hover:underline"
              >
                Reset
              </button>
            ) : null}
          </div>

          <div className="space-y-2 border-t border-border pt-4">
            <label
              htmlFor="desktop-shop-city"
              className="block text-xs font-semibold text-foreground"
            >
              City or Service Location
            </label>
            <Input
              id="desktop-shop-city"
              list="approved-shop-cities"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void runQuery({ page: 1 });
                }
              }}
              placeholder="e.g. Bengaluru, Chennai"
              className="min-w-0"
            />
          </div>

          <div className="space-y-2 border-t border-border pt-4">
            <p className="text-xs font-semibold text-foreground">Fulfillment Options</p>
            <div className="space-y-1.5">
              {(["ALL", ...SHOP_FULFILLMENT_MODES] as const).map((mode) => {
                const active = fulfillment === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setFulfillment(mode);
                      void runQuery({ page: 1, fulfillment: mode });
                    }}
                    className={`flex min-h-10 w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                      active
                        ? "border-primary bg-primary font-semibold text-on-primary"
                        : "border-transparent bg-surface-elevated/60 text-secondary-foreground hover:border-border-strong hover:text-foreground"
                    }`}
                  >
                    <span>
                      {mode === "ALL" ? "All Fulfillment" : (FULFILLMENT_LABELS[mode] ?? mode)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={searching}
            onClick={() => void runQuery({ page: 1 })}
            className="w-full"
          >
            Apply City Filter
          </Button>
        </aside>

        {/* Right Shop Grid Workspace */}
        <div className="min-w-0 space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runQuery({ page: 1 });
            }}
            className="space-y-3"
          >
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-1 gap-2">
                <Input
                  aria-label="Search approved shops by name, city, or service area"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search shop name, location, or service..."
                  className="min-w-0 flex-1 rounded-xl"
                />
                <Button type="submit" loading={searching} aria-label="Search shops">
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only">Search</span>
                </Button>
                <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                  <SheetTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      className="lg:hidden"
                      aria-label="Open mobile shop filters"
                    >
                      <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                      <span className="sr-only sm:not-sr-only">Filters</span>
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="bottom">
                    <SheetHeader>
                      <SheetTitle>Filter &amp; Sort Approved Shops</SheetTitle>
                      <SheetDescription>
                        Narrow verified PC shops by city, delivery option, or stocked part count.
                      </SheetDescription>
                    </SheetHeader>
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <label htmlFor="mobile-shop-city" className="block text-sm font-medium">
                          City or Service Location
                        </label>
                        <Input
                          id="mobile-shop-city"
                          list="approved-shop-cities"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="e.g. Bengaluru, Chennai"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="mobile-shop-fulfillment"
                          className="block text-sm font-medium"
                        >
                          Fulfillment Mode
                        </label>
                        <select
                          id="mobile-shop-fulfillment"
                          value={fulfillment}
                          onChange={(e) => setFulfillment(e.target.value)}
                          className="min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-base"
                        >
                          <option value="ALL">All Fulfillment</option>
                          {SHOP_FULFILLMENT_MODES.map((mode) => (
                            <option key={mode} value={mode}>
                              {FULFILLMENT_LABELS[mode]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="mobile-shop-sort" className="block text-sm font-medium">
                          Sort Shops By
                        </label>
                        <select
                          id="mobile-shop-sort"
                          value={sort}
                          onChange={(e) =>
                            setSort(e.target.value as (typeof SHOP_PUBLIC_SORT_OPTIONS)[number])
                          }
                          className="min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-base"
                        >
                          {SHOP_PUBLIC_SORT_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {SORT_LABELS[opt]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex gap-2 pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="flex-1"
                          onClick={handleClearFilters}
                        >
                          Reset
                        </Button>
                        <Button
                          type="button"
                          className="flex-1"
                          onClick={() => {
                            setSheetOpen(false);
                            void runQuery({ page: 1 });
                          }}
                        >
                          Apply Filters
                        </Button>
                      </div>
                    </div>
                  </SheetContent>
                </Sheet>
              </div>

              <div className="hidden items-center gap-3 lg:flex">
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                  {pagination.totalCount} {pagination.totalCount === 1 ? "shop" : "shops"}
                </span>
                <select
                  aria-label="Sort approved shops"
                  value={sort}
                  onChange={(e) => {
                    const val = e.target.value as (typeof SHOP_PUBLIC_SORT_OPTIONS)[number];
                    setSort(val);
                    void runQuery({ page: 1, sort: val });
                  }}
                  className="min-h-11 rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
                >
                  {SHOP_PUBLIC_SORT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      Sort: {SORT_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </form>

          {searching ? (
            <div
              aria-busy="true"
              aria-label="Loading approved shops"
              className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
            >
              {[1, 2, 3].map((idx) => (
                <Card key={idx} className="rounded-2xl">
                  <CardHeader className="space-y-2">
                    <Skeleton className="h-24 w-full rounded-xl" />
                    <Skeleton className="h-5 w-44" />
                    <Skeleton className="h-4 w-32" />
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Skeleton className="h-8 w-full" />
                    <Skeleton className="h-11 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : shops.length === 0 ? (
            <Card className="rounded-2xl">
              <CardContent className="space-y-3 p-8 text-center">
                <p className="text-sm text-muted-foreground">
                  {hasActiveFilters
                    ? "No active approved shops match your current search or location filters."
                    : "No approved shops are published in your directory yet — you can still configure your complete PC build and export a branded PDF report right away."}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {hasActiveFilters ? (
                    <Button type="button" onClick={handleClearFilters}>
                      Clear Applied Filters
                    </Button>
                  ) : null}
                  <Button asChild>
                    <Link href="/builder">Build Custom PC (No Shop Needed)</Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link href="/components">Browse Master Catalogue</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {shops.map((shop) => {
                const isSelected = selectedSlug === shop.slug;
                return (
                  <Card
                    key={shop.id}
                    className={
                      isSelected
                        ? "flex flex-col justify-between rounded-2xl border-primary shadow-md ring-1 ring-primary transition-colors duration-200"
                        : "flex flex-col justify-between rounded-2xl border-border transition-colors duration-200 hover:border-primary/45 hover:shadow-md"
                    }
                  >
                    <CardHeader className="space-y-3 pb-3">
                      <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-surface-elevated/70 p-3.5">
                        {shop.logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={shop.logoUrl}
                            alt={`${shop.name} logo`}
                            width={48}
                            height={48}
                            loading="lazy"
                            decoding="async"
                            className="h-12 w-12 shrink-0 rounded-xl border border-border bg-surface object-cover"
                          />
                        ) : (
                          <div
                            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-primary bg-primary font-display text-base font-bold text-on-primary"
                            aria-hidden="true"
                          >
                            {shop.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <Badge variant="success" className="shrink-0">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          <span>Verified</span>
                        </Badge>
                      </div>

                      <div className="min-w-0 space-y-1">
                        <p className="flex items-center gap-1 text-xs font-semibold text-primary">
                          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {shop.city}, {shop.state}
                          </span>
                        </p>
                        <CardTitle className="truncate text-lg">{shop.name}</CardTitle>
                      </div>

                      {shop.description ? (
                        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {shop.description}
                        </p>
                      ) : null}

                      {shop.ratingSummary &&
                      shop.ratingSummary.publishedReviewCount > 0 &&
                      shop.ratingSummary.averageRating !== null ? (
                        <div className="inline-flex w-fit items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-foreground">
                          <span className="text-amber-500" aria-hidden="true">
                            ★
                          </span>
                          <span className="font-semibold tabular-nums">
                            {shop.ratingSummary.averageRating.toFixed(1)}
                          </span>
                          <span className="text-muted-foreground tabular-nums">
                            ({shop.ratingSummary.publishedReviewCount}{" "}
                            {shop.ratingSummary.publishedReviewCount === 1 ? "review" : "reviews"})
                          </span>
                        </div>
                      ) : null}

                      {shop.contactPhone ? (
                        <a
                          href={`tel:${shop.contactPhone}`}
                          className="inline-flex min-h-9 w-fit items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                        >
                          <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="font-mono">{shop.contactPhone}</span>
                        </a>
                      ) : null}
                    </CardHeader>

                    <CardContent className="space-y-4 border-t border-border/70 pt-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 rounded-lg border border-border bg-surface-elevated/70 px-3 py-2 text-xs">
                          <Cpu className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                          {shop.availablePartsCount > 0 ? (
                            <span>
                              <strong className="tabular-nums">{shop.availablePartsCount}</strong>{" "}
                              parts available across{" "}
                              <strong className="tabular-nums">
                                {shop.stockedCategoriesCount}
                              </strong>{" "}
                              categories
                            </span>
                          ) : (
                            <span className="text-muted-foreground">
                              Approved vendor &middot; contact for custom sourcing
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {shop.fulfillmentModes.map((mode) => (
                            <Badge key={mode} variant="neutral">
                              {FULFILLMENT_LABELS[mode] ?? mode}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Button variant="outline" size="sm" asChild className="min-h-11 flex-1">
                          <Link href={`/shops/${shop.slug}`}>View Shop</Link>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={isSelected ? "secondary" : "primary"}
                          loading={selectingSlug === shop.slug}
                          onClick={() => void handleSelectShop(shop)}
                          className="min-h-11 flex-1"
                        >
                          <span>{isSelected ? "Selected · Build" : "Select This Shop"}</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.totalCount} shops)
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1 || searching}
                  onClick={() => void runQuery({ page: pagination.page - 1 })}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages || searching}
                  onClick={() => void runQuery({ page: pagination.page + 1 })}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
