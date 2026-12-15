"use client";

import Link from "next/link";
import {
  ArrowRight,
  Cpu,
  GitCompare,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Store,
  X,
} from "lucide-react";
import { useState } from "react";
import { SelectComponentButton } from "@/components/customer/select-component-button";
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
import { formatCompactCardSpecs } from "@/lib/catalogue/spec-sections";
import { PUBLIC_COMPONENT_SORT_OPTIONS } from "@/lib/validation/catalogue";
import type {
  PublicCatalogueResult,
  PublicComponentDto,
  PublicComponentShopAvailability,
} from "@/services/catalogue.service";
import type { CategoryDto } from "@/services/category.service";

const SORT_LABELS: Record<(typeof PUBLIC_COMPONENT_SORT_OPTIONS)[number], string> = {
  brand_asc: "Brand (A–Z)",
  brand_desc: "Brand (Z–A)",
  model_asc: "Model Name (A–Z)",
  wattage_desc: "Rated Wattage (High–Low)",
  tdp_asc: "TDP (Low–High)",
  newest: "Newest Added",
};

function renderAvailabilityBadge(
  shopAvailability: PublicComponentShopAvailability | null | undefined,
) {
  if (!shopAvailability) {
    return null;
  }

  switch (shopAvailability.status) {
    case "AVAILABLE":
      return <Badge variant="success">Available at Shop</Badge>;
    case "LIMITED":
      return <Badge variant="warning">Limited Stock</Badge>;
    case "OUT_OF_STOCK":
      return <Badge variant="error">Out of Stock</Badge>;
    case "DISCONTINUED":
      return <Badge variant="neutral">Discontinued</Badge>;
    case "TEMPORARILY_UNAVAILABLE":
      return <Badge variant="neutral">Temporarily Paused</Badge>;
    default:
      return <Badge variant="neutral">Not Stocked at Shop</Badge>;
  }
}

export function PublicCatalogueClient({
  categories,
  initialResult,
  initialCategorySlug = "",
  initialQuery = "",
  activeShop = null,
  lockedCategorySlug,
  pageTitle = "PC Component Catalogue",
  pageDescription = "Explore verified hardware specifications across processors, motherboards, RAM, GPUs, storage, cooling, power supplies, and peripherals. Zero retail price clutter.",
  shopNotFoundSlug,
}: {
  categories: CategoryDto[];
  initialResult: PublicCatalogueResult;
  initialCategorySlug?: string;
  initialQuery?: string;
  activeShop?: { slug: string; name: string } | null;
  lockedCategorySlug?: string;
  pageTitle?: string;
  pageDescription?: string;
  shopNotFoundSlug?: string;
}) {
  const [result, setResult] = useState(initialResult);
  const [category, setCategory] = useState(lockedCategorySlug ?? initialCategorySlug);
  const [q, setQ] = useState(initialQuery);
  const [brand, setBrand] = useState("");
  const [socket, setSocket] = useState("");
  const [ddr, setDdr] = useState("");
  const [formFactor, setFormFactor] = useState("");
  const [chipset, setChipset] = useState("");
  const [minWattage, setMinWattage] = useState("");
  const [minCapacityGb, setMinCapacityGb] = useState("");
  const [availabilityOnly, setAvailabilityOnly] = useState(false);
  const [sort, setSort] = useState<(typeof PUBLIC_COMPONENT_SORT_OPTIONS)[number]>("brand_asc");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [compareSelection, setCompareSelection] = useState<PublicComponentDto[]>([]);

  function toggleCompareItem(comp: PublicComponentDto) {
    setErrorMsg(null);
    setCompareSelection((prev) => {
      if (prev.some((c) => c.id === comp.id)) {
        return prev.filter((c) => c.id !== comp.id);
      }
      if (prev.length > 0 && prev[0]!.category.slug !== comp.category.slug) {
        setErrorMsg(
          `Compare items must belong to the same category (${prev[0]!.category.name}). Clear selection first to compare ${comp.category.name}.`,
        );
        return prev;
      }
      if (prev.length >= 4) {
        setErrorMsg("You can compare up to 4 components side by side.");
        return prev;
      }
      return [...prev, comp];
    });
  }

  const effectiveShop = result.shopContext ?? activeShop;
  const hasFilters =
    Boolean(q.trim()) ||
    (!lockedCategorySlug && Boolean(category)) ||
    Boolean(brand.trim()) ||
    Boolean(socket.trim()) ||
    Boolean(ddr.trim()) ||
    Boolean(formFactor.trim()) ||
    Boolean(chipset.trim()) ||
    Boolean(minWattage.trim()) ||
    Boolean(minCapacityGb.trim()) ||
    availabilityOnly ||
    sort !== "brand_asc";

  async function runFilter(overrides?: {
    page?: number;
    category?: string;
    availabilityOnly?: boolean;
    sort?: (typeof PUBLIC_COMPONENT_SORT_OPTIONS)[number];
    reset?: boolean;
  }) {
    setLoading(true);
    setErrorMsg(null);
    const reset = overrides?.reset ?? false;
    const nextPage = overrides?.page ?? 1;
    const nextCategory = lockedCategorySlug ?? (reset ? "" : (overrides?.category ?? category));
    const nextAvail = reset ? false : (overrides?.availabilityOnly ?? availabilityOnly);
    const nextSort = reset ? "brand_asc" : (overrides?.sort ?? sort);

    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        pageSize: "18",
        sort: nextSort,
      });
      if (nextCategory) params.set("category", nextCategory);
      if (effectiveShop?.slug) params.set("shop", effectiveShop.slug);
      if (nextAvail && effectiveShop?.slug) params.set("availability", "AVAILABLE_ONLY");

      if (!reset) {
        if (q.trim()) params.set("q", q.trim());
        if (brand.trim()) params.set("brand", brand.trim());
        if (socket.trim()) params.set("socket", socket.trim());
        if (ddr.trim()) params.set("ddr", ddr.trim());
        if (formFactor.trim()) params.set("formFactor", formFactor.trim());
        if (chipset.trim()) params.set("chipset", chipset.trim());
        if (minWattage.trim()) params.set("minWattage", minWattage.trim());
        if (minCapacityGb.trim()) params.set("minCapacityGb", minCapacityGb.trim());
      }

      const res = await fetch(`/api/v1/components?${params.toString()}`, { cache: "no-store" });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
        data?: PublicCatalogueResult;
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Unable to load hardware components right now.");
        return;
      }
      setResult(json.data);
    } catch {
      setErrorMsg("Network error while filtering components. Please retry.");
    } finally {
      setLoading(false);
    }
  }

  function handleResetFilters() {
    if (!lockedCategorySlug) setCategory("");
    setQ("");
    setBrand("");
    setSocket("");
    setDdr("");
    setFormFactor("");
    setChipset("");
    setMinWattage("");
    setMinCapacityGb("");
    setAvailabilityOnly(false);
    setSort("brand_asc");
    setSheetOpen(false);
    void runFilter({ page: 1, reset: true });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {pageTitle}
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">{pageDescription}</p>
        </div>
        <Button asChild className="min-h-11">
          <Link href={effectiveShop ? `/builder?shop=${effectiveShop.slug}` : "/builder"}>
            <span>Open PC Builder</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      {/* Mobile & Tablet Horizontal Quick-Category Pill Strip (Matches NukePC Mobile Catalog) */}
      {!lockedCategorySlug && categories.length > 0 ? (
        <nav
          aria-label="Component categories mobile strip"
          className="flex gap-2 overflow-x-auto pb-1 lg:hidden"
        >
          <button
            type="button"
            onClick={() => {
              setCategory("");
              void runFilter({ page: 1, category: "" });
            }}
            className={`min-h-11 shrink-0 rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
              category === ""
                ? "border-primary bg-primary font-semibold text-on-primary shadow-xs"
                : "border-border bg-surface text-secondary-foreground hover:border-primary"
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setCategory(cat.slug);
                void runFilter({ page: 1, category: cat.slug });
              }}
              className={`min-h-11 shrink-0 rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
                category === cat.slug
                  ? "border-primary bg-primary font-semibold text-on-primary shadow-xs"
                  : "border-border bg-surface text-secondary-foreground hover:border-primary"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </nav>
      ) : null}

      {effectiveShop ? (
        <Alert variant="info">
          <Store className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Shop Availability Context: {effectiveShop.name}</AlertTitle>
          <AlertDescription className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Checking live stock status for{" "}
              <strong className="font-semibold">{effectiveShop.name}</strong>. Master components not
              stocked by this shop are marked accordingly and cannot be added.
            </span>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={availabilityOnly ? "primary" : "outline"}
                onClick={() => {
                  const next = !availabilityOnly;
                  setAvailabilityOnly(next);
                  void runFilter({ page: 1, availabilityOnly: next });
                }}
              >
                {availabilityOnly ? "Showing Stocked Only" : "Filter: Stocked at Shop"}
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href="/shops">Change Shop</Link>
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : shopNotFoundSlug ? (
        <Alert variant="warning">
          <AlertTitle>Selected Shop Unavailable</AlertTitle>
          <AlertDescription>
            Shop <code className="font-mono text-xs">{shopNotFoundSlug}</code> could not be verified
            as an active approved shop. Displaying the master technical specification catalogue.
          </AlertDescription>
        </Alert>
      ) : null}

      {!result.configured ? (
        <Alert variant="info">
          <AlertTitle>Master Catalogue Ready for Seeding</AlertTitle>
          <AlertDescription>
            Public technical specifications synchronize from Supabase once{" "}
            <code className="font-mono text-xs">.env.local</code> keys and Phase 15 and 16 catalogue
            migrations are applied.
          </AlertDescription>
        </Alert>
      ) : null}

      {errorMsg ? (
        <Alert variant="error">
          <AlertTitle>Catalogue Error</AlertTitle>
          <AlertDescription className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <span>{errorMsg}</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void runFilter()}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {/* NukePC Two-Column Catalog Workspace on Desktop + Bottom Sheet on Mobile */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Desktop Sticky Filter Sidebar */}
        <aside
          aria-label="Catalogue category and technical specification filters"
          className="hidden space-y-5 rounded-2xl border border-border bg-surface p-5 shadow-xs lg:sticky lg:top-[88px] lg:block"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-foreground">Filters</h2>
            {hasFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-medium text-primary hover:underline"
              >
                Reset
              </button>
            ) : null}
          </div>

          {!lockedCategorySlug && categories.length > 0 ? (
            <div className="space-y-2 border-t border-border pt-4">
              <p className="text-xs font-semibold text-foreground">Hardware Categories</p>
              <nav
                aria-label="Component categories"
                className="max-h-60 space-y-1 overflow-y-auto pr-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    setCategory("");
                    void runFilter({ page: 1, category: "" });
                  }}
                  className={`flex min-h-11 w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                    category === ""
                      ? "border-primary bg-primary font-semibold text-on-primary"
                      : "border-transparent text-secondary-foreground hover:bg-surface-elevated hover:text-foreground"
                  }`}
                >
                  <span>All Categories</span>
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategory(cat.slug);
                      void runFilter({ page: 1, category: cat.slug });
                    }}
                    className={`flex min-h-11 w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                      category === cat.slug
                        ? "border-primary bg-primary font-semibold text-on-primary"
                        : "border-transparent text-secondary-foreground hover:bg-surface-elevated hover:text-foreground"
                    }`}
                  >
                    <span>{cat.name}</span>
                  </button>
                ))}
              </nav>
            </div>
          ) : null}

          <div className="space-y-2.5 border-t border-border pt-4">
            <p className="text-xs font-semibold text-foreground">Technical Specifications</p>
            <Input
              aria-label="Filter by manufacturer"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Manufacturer (AMD, ASUS…)"
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                aria-label="Filter by CPU socket"
                value={socket}
                onChange={(e) => setSocket(e.target.value)}
                placeholder="Socket"
                className="px-2.5"
              />
              <Input
                aria-label="Filter by DDR generation"
                value={ddr}
                onChange={(e) => setDdr(e.target.value)}
                placeholder="DDR Gen"
                className="px-2.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input
                aria-label="Filter by form factor"
                value={formFactor}
                onChange={(e) => setFormFactor(e.target.value)}
                placeholder="Form Factor"
                className="px-2.5"
              />
              <Input
                aria-label="Filter by chipset"
                value={chipset}
                onChange={(e) => setChipset(e.target.value)}
                placeholder="Chipset"
                className="px-2.5"
              />
            </div>
            <Input
              aria-label="Minimum wattage rating"
              type="number"
              min={0}
              value={minWattage}
              onChange={(e) => setMinWattage(e.target.value)}
              placeholder="Min Wattage (e.g. 650)"
            />
            <Button
              type="button"
              size="sm"
              loading={loading}
              onClick={() => void runFilter({ page: 1 })}
              className="w-full"
            >
              Apply Spec Filters
            </Button>
          </div>
        </aside>

        {/* Right Main Grid Area */}
        <div className="min-w-0 space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runFilter({ page: 1 });
            }}
            className="space-y-2.5"
          >
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-1 gap-2">
                <Input
                  aria-label="Search component model, brand, chipset, or SKU"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search Ryzen 7, B650, RTX 4070, NVMe…"
                  className="min-w-0 flex-1 rounded-xl"
                />
                <Button type="submit" loading={loading} aria-label="Apply catalogue filters">
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only">Search</span>
                </Button>
                <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                  <SheetTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      className="lg:hidden"
                      aria-label="Open mobile component filters"
                    >
                      <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                      <span className="sr-only sm:not-sr-only">Filters</span>
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="bottom">
                    <SheetHeader>
                      <SheetTitle>Filter &amp; Sort Components</SheetTitle>
                      <SheetDescription>
                        Narrow hardware by brand, socket, DDR generation, chipset, capacity, or
                        wattage.
                      </SheetDescription>
                    </SheetHeader>
                    <div className="grid grid-cols-1 gap-3 overflow-y-auto p-1">
                      {!lockedCategorySlug ? (
                        <select
                          aria-label="Mobile category filter"
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          className="min-h-11 rounded-lg border border-border bg-surface px-3 py-2 text-base"
                        >
                          <option value="">All Hardware Categories</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.slug}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      ) : null}
                      <Input
                        aria-label="Mobile manufacturer filter"
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        placeholder="Manufacturer (AMD, Intel, ASUS)"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          aria-label="Mobile socket filter"
                          value={socket}
                          onChange={(e) => setSocket(e.target.value)}
                          placeholder="Socket (AM5)"
                        />
                        <Input
                          aria-label="Mobile DDR filter"
                          value={ddr}
                          onChange={(e) => setDdr(e.target.value)}
                          placeholder="DDR (DDR5)"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          aria-label="Mobile form factor filter"
                          value={formFactor}
                          onChange={(e) => setFormFactor(e.target.value)}
                          placeholder="Form Factor (ATX)"
                        />
                        <Input
                          aria-label="Mobile chipset filter"
                          value={chipset}
                          onChange={(e) => setChipset(e.target.value)}
                          placeholder="Chipset (B650)"
                        />
                      </div>
                      <select
                        aria-label="Mobile technical sort"
                        value={sort}
                        onChange={(e) =>
                          setSort(e.target.value as (typeof PUBLIC_COMPONENT_SORT_OPTIONS)[number])
                        }
                        className="min-h-11 rounded-lg border border-border bg-surface px-3 py-2 text-base"
                      >
                        {PUBLIC_COMPONENT_SORT_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {SORT_LABELS[opt]}
                          </option>
                        ))}
                      </select>
                      <div className="flex gap-2 pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="flex-1"
                          onClick={handleResetFilters}
                        >
                          Reset
                        </Button>
                        <Button
                          type="button"
                          className="flex-1"
                          onClick={() => {
                            setSheetOpen(false);
                            void runFilter({ page: 1 });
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
                  {result.pagination.total}{" "}
                  {result.pagination.total === 1 ? "component" : "components"}
                </span>
                <select
                  aria-label="Sort components"
                  value={sort}
                  onChange={(e) => {
                    const val = e.target.value as (typeof PUBLIC_COMPONENT_SORT_OPTIONS)[number];
                    setSort(val);
                    void runFilter({ page: 1, sort: val });
                  }}
                  className="min-h-11 rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
                >
                  {PUBLIC_COMPONENT_SORT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      Sort: {SORT_LABELS[opt]}
                    </option>
                  ))}
                </select>
                {hasFilters ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={handleResetFilters}
                    aria-label="Clear filters"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </Button>
                ) : null}
              </div>
            </div>
          </form>

          {compareSelection.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/35 bg-surface p-3.5 text-xs shadow-xs">
              <div className="flex flex-wrap items-center gap-2">
                <GitCompare className="h-4 w-4 text-primary" aria-hidden="true" />
                <span className="font-semibold">
                  Compare ({compareSelection.length}/4 &middot; {compareSelection[0]?.category.name}
                  ):
                </span>
                {compareSelection.map((c) => (
                  <Badge key={c.id} variant="primary">
                    {c.brand} {c.modelName}
                  </Badge>
                ))}
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setCompareSelection([])}
                >
                  Clear
                </Button>
                {compareSelection.length >= 2 ? (
                  <Button size="sm" asChild>
                    <Link
                      href={`/compare?category=${compareSelection[0]!.category.slug}&ids=${compareSelection.map((c) => c.id).join(",")}${effectiveShop?.slug ? `&shop=${effectiveShop.slug}` : ""}`}
                    >
                      Compare Now
                    </Link>
                  </Button>
                ) : (
                  <span className="self-center text-muted-foreground">
                    Select 1 more to compare
                  </span>
                )}
              </div>
            </div>
          ) : null}

          {loading ? (
            <div
              aria-busy="true"
              aria-label="Loading components"
              className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3"
            >
              {[1, 2, 3].map((idx) => (
                <Card key={idx} className="rounded-2xl">
                  <CardHeader className="space-y-2">
                    <Skeleton className="h-32 w-full rounded-xl" />
                    <Skeleton className="h-5 w-44" />
                    <Skeleton className="h-4 w-28" />
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Skeleton className="h-8 w-full" />
                    <Skeleton className="h-11 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : result.items.length === 0 ? (
            <Card className="rounded-2xl">
              <CardContent className="space-y-3 p-8 text-center">
                <p className="text-sm text-muted-foreground">
                  {hasFilters
                    ? "No published components match your current technical search or shop availability filters."
                    : "No published components are available in this view yet."}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {hasFilters ? (
                    <Button type="button" onClick={handleResetFilters}>
                      Clear Applied Filters
                    </Button>
                  ) : null}
                  <Button variant="outline" asChild>
                    <Link href="/shops">Browse Approved Shops</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {result.items.map((comp) => {
                const specPills = formatCompactCardSpecs(comp);
                return (
                  <Card
                    key={comp.id}
                    className="flex flex-col justify-between rounded-2xl border-border transition-colors duration-200 hover:border-primary/45 hover:shadow-md"
                  >
                    <CardHeader className="space-y-3 pb-3">
                      {/* Studio Visual Tray Header */}
                      <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-xl border border-border/60 bg-surface-elevated/75 p-4">
                        <div className="absolute left-2.5 top-2.5 z-10 flex flex-wrap gap-1">
                          <Badge variant="neutral">{comp.category.name}</Badge>
                        </div>
                        <div className="absolute right-2.5 top-2.5 z-10">
                          {renderAvailabilityBadge(comp.shopAvailability)}
                        </div>
                        {comp.primaryImageUrl?.trim() ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={comp.primaryImageUrl}
                            alt={`${comp.brand} ${comp.modelName}`}
                            loading="lazy"
                            className="max-h-24 w-auto object-contain"
                          />
                        ) : (
                          <div
                            className="flex h-16 w-16 items-center justify-center rounded-2xl border border-border bg-surface text-muted-foreground shadow-xs"
                            aria-hidden="true"
                          >
                            <Cpu className="h-7 w-7 text-primary/80" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <p className="text-xs font-semibold text-primary">
                          {comp.brand} &middot; {comp.skuCode}
                        </p>
                        <CardTitle className="line-clamp-2 text-base">
                          {comp.brand} {comp.modelName}
                        </CardTitle>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-3 border-t border-border/70 pt-3 text-xs">
                      <div className="flex flex-wrap gap-1.5">
                        {specPills.map((pill) => (
                          <Badge key={pill} variant="primary">
                            {pill}
                          </Badge>
                        ))}
                      </div>
                      {comp.shortSpecSummary ? (
                        <p className="line-clamp-2 leading-relaxed text-muted-foreground">
                          {comp.shortSpecSummary}
                        </p>
                      ) : null}
                      <div className="flex flex-wrap items-stretch gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          asChild
                          className="min-h-11 min-w-[120px] flex-1"
                        >
                          <Link href={`/components/${comp.slug}`}>View Details</Link>
                        </Button>
                        <SelectComponentButton
                          componentId={comp.id}
                          componentName={`${comp.brand} ${comp.modelName}`}
                          activeShopSlug={effectiveShop?.slug ?? null}
                          shopAvailability={comp.shopAvailability}
                        />
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          compareSelection.some((c) => c.id === comp.id) ? "secondary" : "ghost"
                        }
                        onClick={() => toggleCompareItem(comp)}
                        className="min-h-10 w-full"
                      >
                        <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {compareSelection.some((c) => c.id === comp.id)
                            ? "Selected for Compare"
                            : "Add to Compare"}
                        </span>
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {result.pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Page {result.pagination.page} of {result.pagination.totalPages} (
                {result.pagination.total} parts)
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={result.pagination.page <= 1 || loading}
                  onClick={() => void runFilter({ page: result.pagination.page - 1 })}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={result.pagination.page >= result.pagination.totalPages || loading}
                  onClick={() => void runFilter({ page: result.pagination.page + 1 })}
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
