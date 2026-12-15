"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Cpu,
  GitCompare,
  Layers,
  Plus,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BUILD_WORKFLOW_STATUS_LABELS } from "@/lib/builder/selection-rules";
import type { BuildComparisonReport, ComponentComparisonResult } from "@/lib/comparison/engine";
import type { SavedBuildListItemDto } from "@/services/builder.service";
import type { PublicComponentDto } from "@/services/catalogue.service";
import type { CategoryDto } from "@/services/category.service";
import type { SavedComparisonDto } from "@/services/comparison.service";

interface CompareWorkspaceClientProps {
  categories: CategoryDto[];
  savedBuilds: SavedBuildListItemDto[];
  isCustomerAuthenticated: boolean;
  activeShop: { slug: string; name: string } | null;
  initialTab: "components" | "builds";
  initialCategorySlug: string;
  initialCatalogItems: PublicComponentDto[];
  initialComponentReport: ComponentComparisonResult | null;
  initialBuildReport: BuildComparisonReport | null;
  initialSavedComparisons: SavedComparisonDto[];
  initialError?: string | null;
}

export function CompareWorkspaceClient({
  categories,
  savedBuilds,
  isCustomerAuthenticated,
  activeShop,
  initialTab,
  initialCategorySlug,
  initialCatalogItems,
  initialComponentReport,
  initialBuildReport,
  initialSavedComparisons,
  initialError = null,
}: CompareWorkspaceClientProps) {
  const [activeTab, setActiveTab] = useState<"components" | "builds">(initialTab);
  const [categorySlug, setCategorySlug] = useState(
    initialCategorySlug || categories[0]?.slug || "processor",
  );
  const [catalogOptions, setCatalogOptions] = useState<PublicComponentDto[]>(initialCatalogItems);
  const [selectedCompIds, setSelectedCompIds] = useState<string[]>(
    initialComponentReport?.items.map((i) => i.component.id) ?? [],
  );
  const [componentReport, setComponentReport] = useState<ComponentComparisonResult | null>(
    initialComponentReport,
  );
  const [diffOnly, setDiffOnly] = useState(false);

  const [selectedBuildIds, setSelectedBuildIds] = useState<string[]>(
    initialBuildReport?.builds.map((b) => b.id) ?? [],
  );
  const [buildReport, setBuildReport] = useState<BuildComparisonReport | null>(initialBuildReport);

  const [savedComparisons, setSavedComparisons] =
    useState<SavedComparisonDto[]>(initialSavedComparisons);
  const [saveTitle, setSaveTitle] = useState("");
  const compResultsRef = useRef<HTMLDivElement | null>(null);
  const buildResultsRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);

  async function loadCategoryOptions(nextSlug: string) {
    setCategorySlug(nextSlug);
    setSelectedCompIds([]);
    setComponentReport(null);
    setErrorMsg(null);
    setLoading(true);
    try {
      const params = new URLSearchParams({ category: nextSlug, pageSize: "24" });
      if (activeShop?.slug) params.set("shop", activeShop.slug);
      const res = await fetch(`/api/v1/components?${params.toString()}`, { cache: "no-store" });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { items: PublicComponentDto[] };
      };
      if (res.ok && json.ok && json.data) {
        setCatalogOptions(json.data.items);
      }
    } finally {
      setLoading(false);
    }
  }

  function toggleComponentSelection(compId: string) {
    setErrorMsg(null);
    setSelectedCompIds((prev) => {
      if (prev.includes(compId)) {
        return prev.filter((id) => id !== compId);
      }
      if (prev.length >= 4) {
        setErrorMsg("You can compare up to 4 components side by side.");
        return prev;
      }
      return [...prev, compId];
    });
  }

  async function runComponentComparison(ids = selectedCompIds) {
    if (ids.length < 2) {
      setErrorMsg("Select at least 2 components from the same category to compare.");
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const params = new URLSearchParams({ ids: ids.join(",") });
      if (activeShop?.slug) params.set("shop", activeShop.slug);
      const res = await fetch(`/api/v1/compare/components?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: ComponentComparisonResult;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Unable to compare selected components.");
        return;
      }
      setComponentReport(json.data);
      window.requestAnimationFrame(() => {
        compResultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } finally {
      setLoading(false);
    }
  }

  function toggleBuildSelection(buildId: string) {
    setErrorMsg(null);
    setSelectedBuildIds((prev) => {
      if (prev.includes(buildId)) {
        return prev.filter((id) => id !== buildId);
      }
      if (prev.length >= 4) {
        setErrorMsg("You can compare up to 4 saved builds at once.");
        return prev;
      }
      return [...prev, buildId];
    });
  }

  async function runBuildComparison(ids = selectedBuildIds) {
    if (ids.length < 2) {
      setErrorMsg("Select at least 2 saved PC builds to compare.");
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/compare/builds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ buildIds: ids }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: BuildComparisonReport;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Unable to compare selected builds.");
        return;
      }
      setBuildReport(json.data);
      window.requestAnimationFrame(() => {
        buildResultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveComparison() {
    const ids = activeTab === "components" ? selectedCompIds : selectedBuildIds;
    if (ids.length < 2) return;
    const defaultTitle =
      activeTab === "components"
        ? `${componentReport?.category.name ?? categorySlug} Comparison`
        : "Saved PC Builds Comparison";
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/compare/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          comparisonType: activeTab === "components" ? "COMPONENTS" : "BUILDS",
          title: saveTitle.trim() || defaultTitle,
          categorySlug: activeTab === "components" ? categorySlug : null,
          itemIds: ids,
          shopSlug: activeShop?.slug ?? null,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: SavedComparisonDto;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Unable to save comparison.");
        return;
      }
      setSavedComparisons((prev) => [json.data!, ...prev]);
      setSaveTitle("");
      setStatusMsg(`Saved comparison "${json.data.title}".`);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSaved(id: string) {
    const res = await fetch(`/api/v1/compare/saved/${id}`, { method: "DELETE" });
    if (res.ok) {
      setSavedComparisons((prev) => prev.filter((item) => item.id !== id));
    }
  }

  const displayedSpecRows = componentReport
    ? diffOnly
      ? componentReport.rows.filter((r) => r.hasDifference)
      : componentReport.rows
    : [];

  return (
    <div className="min-w-0 space-y-6">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">
            <GitCompare className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
            Side-by-Side Comparison
          </Badge>
          {activeShop ? <Badge variant="info">Shop Stock: {activeShop.name}</Badge> : null}
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
          Hardware &amp; PC Build Comparison
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Compare verified hardware specifications side by side or evaluate multiple saved PC
          configurations for shared slots, compatibility, PSU headroom, and availability — with zero
          pricing noise or unverified benchmarks.
        </p>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Comparison workspace mode">
        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === "components"}
          variant={activeTab === "components" ? "primary" : "outline"}
          className="min-h-11"
          onClick={() => {
            setActiveTab("components");
            setErrorMsg(null);
          }}
        >
          <Cpu className="h-4 w-4" aria-hidden="true" />
          <span>Compare Components</span>
        </Button>
        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === "builds"}
          variant={activeTab === "builds" ? "primary" : "outline"}
          className="min-h-11"
          onClick={() => {
            setActiveTab("builds");
            setErrorMsg(null);
          }}
        >
          <Layers className="h-4 w-4" aria-hidden="true" />
          <span>Compare Saved Builds ({savedBuilds.length})</span>
        </Button>
      </div>

      {errorMsg ? (
        <Alert variant="error">
          <AlertTitle>Comparison Error</AlertTitle>
          <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
        </Alert>
      ) : null}

      {statusMsg ? (
        <Alert variant="success">
          <AlertTitle>Saved</AlertTitle>
          <AlertDescription className="text-xs">{statusMsg}</AlertDescription>
        </Alert>
      ) : null}

      {/* TAB 1: COMPONENT COMPARISON */}
      {activeTab === "components" ? (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Select Category &amp; 2–4 Components</CardTitle>
              <CardDescription>
                Components must belong to the same hardware category for accurate specification
                alignment.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <select
                  aria-label="Select component category to compare"
                  value={categorySlug}
                  onChange={(e) => void loadCategoryOptions(e.target.value)}
                  className="min-h-11 rounded-lg border border-border bg-surface px-3 text-sm sm:max-w-xs"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    loading={loading}
                    disabled={selectedCompIds.length < 2}
                    onClick={() => void runComponentComparison()}
                    className="min-h-11"
                  >
                    Compare Selected ({selectedCompIds.length})
                  </Button>
                  {selectedCompIds.length > 0 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-11"
                      onClick={() => {
                        setSelectedCompIds([]);
                        setComponentReport(null);
                      }}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      <span>Clear</span>
                    </Button>
                  ) : null}
                </div>
              </div>

              {catalogOptions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No approved master components loaded in this category yet. Browse{" "}
                  <Link href="/components" className="text-primary underline">
                    Components Catalogue
                  </Link>{" "}
                  or link Supabase to load hardware.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {catalogOptions.map((item) => {
                    const checked = selectedCompIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleComponentSelection(item.id)}
                        className={`flex min-h-12 items-center justify-between gap-2 rounded-xl border p-3 text-left text-xs transition-colors ${
                          checked
                            ? "border-primary bg-primary/10"
                            : "border-border bg-surface-elevated hover:border-primary/40"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">
                            {item.brand} {item.modelName}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {item.shortSpecSummary ?? item.skuCode}
                          </p>
                        </div>
                        <Badge variant={checked ? "primary" : "neutral"}>
                          {checked ? "Selected" : "Add"}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {componentReport ? (
            <div ref={compResultsRef} className="scroll-mt-24 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="primary">{componentReport.category.name}</Badge>
                  <label className="flex min-h-10 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={diffOnly}
                      onChange={(e) => setDiffOnly(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>Show Differences Only</span>
                  </label>
                </div>

                {isCustomerAuthenticated ? (
                  <div className="flex flex-wrap gap-2">
                    <Input
                      aria-label="Title for saved comparison"
                      value={saveTitle}
                      onChange={(e) => setSaveTitle(e.target.value)}
                      placeholder="Save comparison name…"
                      className="h-10 sm:w-52"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      loading={saving}
                      onClick={() => void handleSaveComparison()}
                      className="min-h-10"
                    >
                      <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save</span>
                    </Button>
                  </div>
                ) : null}
              </div>

              {componentReport.technicalHighlights.length > 0 ? (
                <Alert variant="info">
                  <AlertTitle>Verified Technical Differences</AlertTitle>
                  <AlertDescription>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
                      {componentReport.technicalHighlights.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              ) : null}

              {/* Component Header Summary Cards */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {componentReport.items.map((entry) => (
                  <Card key={entry.component.id}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">
                        {entry.component.brand} {entry.component.modelName}
                      </CardTitle>
                      <CardDescription className="font-mono text-[11px]">
                        {entry.component.skuCode}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2 text-xs">
                      <div className="flex flex-wrap gap-1">
                        {entry.component.shopAvailability ? (
                          <Badge
                            variant={
                              entry.component.shopAvailability.selectable ? "success" : "warning"
                            }
                          >
                            {entry.component.shopAvailability.status.replace(/_/g, " ")}
                          </Badge>
                        ) : null}
                        {entry.missingSpecCount > 0 ? (
                          <Badge variant="warning">{entry.missingSpecCount} missing spec(s)</Badge>
                        ) : null}
                      </div>
                      <Button variant="outline" size="sm" asChild className="min-h-10 w-full">
                        <Link href={`/components/${entry.component.slug}`}>Inspect Full Specs</Link>
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Mobile-First Stacked Specification Comparison Cards */}
              <div className="space-y-2.5">
                {displayedSpecRows.map((row) => (
                  <Card
                    key={row.key}
                    className={row.hasDifference ? "border-primary/40" : undefined}
                  >
                    <CardContent className="space-y-2 p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">{row.label}</span>
                        <div className="flex gap-1.5">
                          {row.hasDifference ? <Badge variant="primary">Differs</Badge> : null}
                          {row.missingCount > 0 ? (
                            <Badge variant="neutral">Missing data</Badge>
                          ) : null}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        {row.values.map((val) => {
                          const comp = componentReport.items.find(
                            (i) => i.component.id === val.componentId,
                          )?.component;
                          return (
                            <div
                              key={val.componentId}
                              className="rounded-lg border border-border bg-surface-elevated p-2.5"
                            >
                              <p className="truncate text-[11px] text-muted-foreground">
                                {comp ? `${comp.brand} ${comp.modelName}` : "Component"}
                              </p>
                              <p
                                className={`mt-0.5 font-mono text-xs font-semibold ${
                                  val.isMissing ? "text-muted-foreground italic" : "text-foreground"
                                }`}
                              >
                                {val.display}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <p className="text-[11px] text-muted-foreground">
                {componentReport.limitationsNotice}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* TAB 2: COMPLETE PC BUILD COMPARISON */}
      {activeTab === "builds" ? (
        <div className="space-y-5">
          {!isCustomerAuthenticated ? (
            <Alert variant="info">
              <AlertTitle>Customer Sign-In Required</AlertTitle>
              <AlertDescription className="flex flex-wrap items-center gap-3 text-xs">
                <span>
                  Sign in to your customer account to compare saved PC builds side by side.
                </span>
                <Button size="sm" asChild>
                  <Link href="/login">Customer Sign In</Link>
                </Button>
              </AlertDescription>
            </Alert>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Select 2–4 Saved Builds to Compare</CardTitle>
                <CardDescription>
                  Compare shared hardware, differing parts, PSU load estimates, compatibility, and
                  shop stock status.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {savedBuilds.length < 2 ? (
                  <p className="text-xs text-muted-foreground">
                    Save at least 2 configurations in the{" "}
                    <Link href="/builder" className="text-primary underline">
                      PC Builder
                    </Link>{" "}
                    to compare complete builds side by side.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {savedBuilds.map((b) => {
                        const checked = selectedBuildIds.includes(b.id);
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => toggleBuildSelection(b.id)}
                            className={`flex min-h-14 items-center justify-between gap-2 rounded-xl border p-3 text-left text-xs transition-colors ${
                              checked
                                ? "border-primary bg-primary/10"
                                : "border-border bg-surface-elevated hover:border-primary/40"
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-foreground">
                                {b.name}
                              </p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {b.itemCount} parts &middot; {b.estimatedLoadWatts}W est. &middot;{" "}
                                {BUILD_WORKFLOW_STATUS_LABELS[b.workflowStatus]}
                              </p>
                            </div>
                            <Badge variant={checked ? "primary" : "neutral"}>
                              {checked ? "Selected" : "Add"}
                            </Badge>
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        loading={loading}
                        disabled={selectedBuildIds.length < 2}
                        onClick={() => void runBuildComparison()}
                        className="min-h-11"
                      >
                        Compare Selected Builds ({selectedBuildIds.length})
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {buildReport ? (
            <div ref={buildResultsRef} className="scroll-mt-24 space-y-4">
              <Alert variant="info">
                <AlertTitle>Build Comparison Summary</AlertTitle>
                <AlertDescription className="text-xs">
                  {buildReport.summaryHighlights.join(" ")}
                </AlertDescription>
              </Alert>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {buildReport.builds.map((b) => (
                  <Card key={b.id}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">{b.name}</CardTitle>
                      <CardDescription className="text-xs">
                        {b.purposeLabel}
                        {b.shopName ? ` · ${b.shopName}` : ""}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2.5 text-xs">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge
                          variant={
                            b.evaluation.overallOutcome === "COMPATIBLE"
                              ? "success"
                              : b.evaluation.overallOutcome === "INCOMPATIBLE"
                                ? "error"
                                : "warning"
                          }
                        >
                          {b.evaluation.overallOutcome === "COMPATIBLE" ? (
                            <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
                          )}
                          {b.evaluation.overallOutcome.replace(/_/g, " ")}
                        </Badge>
                        <Badge variant="neutral">
                          <Zap className="mr-1 h-3 w-3 text-primary" aria-hidden="true" />
                          {b.evaluation.estimatedLoadWatts}W / Rec{" "}
                          {b.evaluation.recommendedPsuWatts}
                          W+
                        </Badge>
                      </div>
                      {b.evaluation.progress.missingRequiredLabels.length > 0 ? (
                        <p className="text-warning-fg">
                          Missing core: {b.evaluation.progress.missingRequiredLabels.join(", ")}
                        </p>
                      ) : null}
                      {b.unavailableItems.length > 0 ? (
                        <p className="text-error-fg">
                          Stock alerts: {b.unavailableItems.join(", ")}
                        </p>
                      ) : null}
                      <Button variant="outline" size="sm" asChild className="min-h-10 w-full">
                        <Link href={`/builder?buildId=${b.id}`}>
                          <span>Open in PC Builder</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="space-y-2.5">
                {buildReport.slotDiffs.map((slot) => (
                  <Card
                    key={slot.categorySlug}
                    className={slot.status === "DIFFERENT" ? "border-primary/40" : undefined}
                  >
                    <CardContent className="space-y-2 p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">{slot.categoryName}</span>
                        <Badge
                          variant={
                            slot.status === "SHARED"
                              ? "success"
                              : slot.status === "PARTIAL_MISSING"
                                ? "warning"
                                : "primary"
                          }
                        >
                          {slot.status === "SHARED"
                            ? "Shared Component"
                            : slot.status === "PARTIAL_MISSING"
                              ? "Missing in Some"
                              : "Differs Across Builds"}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {slot.entries.map((entry) => {
                          const bName =
                            buildReport.builds.find((b) => b.id === entry.buildId)?.name ?? "Build";
                          return (
                            <div
                              key={entry.buildId}
                              className="rounded-lg border border-border bg-surface-elevated p-2.5"
                            >
                              <p className="truncate text-[11px] text-muted-foreground">{bName}</p>
                              <p className="mt-0.5 font-medium text-foreground">{entry.label}</p>
                            </div>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">{buildReport.limitationsNotice}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* SAVED COMPARISONS REVISIT LIST */}
      {isCustomerAuthenticated && savedComparisons.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Saved Comparisons</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {savedComparisons.map((sc) => (
              <div
                key={sc.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-elevated p-3"
              >
                <div>
                  <p className="font-semibold text-foreground">{sc.title}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {sc.comparisonType} &middot; {sc.itemIds.length} items &middot;{" "}
                    {new Date(sc.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (sc.comparisonType === "COMPONENTS") {
                        setActiveTab("components");
                        setSelectedCompIds(sc.itemIds);
                        void runComponentComparison(sc.itemIds);
                      } else {
                        setActiveTab("builds");
                        setSelectedBuildIds(sc.itemIds);
                        void runBuildComparison(sc.itemIds);
                      }
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Load</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete saved comparison ${sc.title}`}
                    onClick={() => void handleDeleteSaved(sc.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-error-fg" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
