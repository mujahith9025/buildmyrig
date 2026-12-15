"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDashed,
  Cpu,
  FileWarning,
  Minus,
  Plus,
  RefreshCw,
  Save,
  Search,
  Store,
  Trash2,
  XCircle,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  evaluateBuilderConfiguration,
  type BuilderSelectedSlotItem,
  type BuilderVisualState,
} from "@/lib/builder/compatibility";
import {
  BUILD_WORKFLOW_STATUS_LABELS,
  PC_BUILD_PURPOSES,
  PC_BUILD_PURPOSE_LABELS,
  resolveBuildWorkflowStatus,
  resolveCategoryBuilderRules,
  type PcBuildPurpose,
} from "@/lib/builder/selection-rules";
import { formatCompactCardSpecs } from "@/lib/catalogue/spec-sections";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { CompatibilityReportPanel } from "@/components/customer/compatibility-report-panel";
import { BuilderRecommendationsPanel } from "@/components/customer/builder-recommendations-panel";
import { BuildNowWizard } from "@/components/customer/build-now-wizard";
import { ComponentVisualMedia } from "@/components/customer/brand-visuals";
import type { HydratedBuilderWorkspaceDto } from "@/services/builder.service";
import type { WizardApprovedShopOption } from "@/services/builder-wizard.service";
import type { PublicComponentDto } from "@/services/catalogue.service";
import type { CategoryDto } from "@/services/category.service";
import type { CustomerEnquiryAutofillDto } from "@/services/profile.service";

interface PcBuilderWorkspaceProps {
  initialWorkspace: HydratedBuilderWorkspaceDto;
  isCustomerAuthenticated: boolean;
  approvedShops?: WizardApprovedShopOption[];
  totalCatalogueCount?: number | null;
  initialAutofill?: CustomerEnquiryAutofillDto | null;
  initialPurpose?: PcBuildPurpose | null;
  defaultViewMode?: "wizard" | "workspace";
}

function renderCompatibilityBanner(state: BuilderVisualState) {
  switch (state) {
    case "COMPATIBLE":
      return {
        variant: "success" as const,
        icon: CheckCircle2,
        label: "Compatible",
        message: "All selected components satisfy checked compatibility and power headroom rules.",
      };
    case "INCOMPATIBLE":
      return {
        variant: "error" as const,
        icon: XCircle,
        label: "Incompatible",
        message: "Blocking hardware conflict detected. Replace the highlighted component below.",
      };
    case "INCOMPLETE_SPECS":
      return {
        variant: "warning" as const,
        icon: FileWarning,
        label: "Incomplete Specs",
        message:
          "Some selected parts are missing master compatibility attributes—verify physical fit with your shop.",
      };
    case "COMPATIBLE_WITH_WARNINGS":
      return {
        variant: "warning" as const,
        icon: AlertTriangle,
        label: "Needs Review",
        message: "Review advisory notices (power headroom, cooling, or display output) below.",
      };
    default:
      return {
        variant: "neutral" as const,
        icon: CircleDashed,
        label: "Incomplete Build",
        message: "Add remaining required core categories to verify full system compatibility.",
      };
  }
}

export function PcBuilderWorkspace({
  initialWorkspace,
  isCustomerAuthenticated,
  approvedShops = [],
  totalCatalogueCount = null,
  initialAutofill = null,
  initialPurpose = null,
  defaultViewMode = "wizard",
}: PcBuilderWorkspaceProps) {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<"wizard" | "workspace">(defaultViewMode);
  const [buildId, setBuildId] = useState<string | null>(initialWorkspace.buildId);
  const [buildName, setBuildName] = useState(initialWorkspace.buildName);
  const [buildStatus, setBuildStatus] = useState(initialWorkspace.buildStatus);
  const [buildVersion, setBuildVersion] = useState(initialWorkspace.version ?? 1);
  const [purpose, setPurpose] = useState<PcBuildPurpose | null>(
    initialWorkspace.purpose ?? initialPurpose ?? null,
  );
  const [purposeNotes, setPurposeNotes] = useState(initialWorkspace.purposeNotes ?? "");
  const [items, setItems] = useState<BuilderSelectedSlotItem[]>(initialWorkspace.items);
  const [dirty, setDirty] = useState(false);

  const [optionalExpanded, setOptionalExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Component Picker Sheet State
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerCategory, setPickerCategory] = useState<CategoryDto | null>(null);
  const [replaceTargetComponentId, setReplaceTargetComponentId] = useState<string | null>(null);
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerAvailOnly, setPickerAvailOnly] = useState(true);
  const [pickerResults, setPickerResults] = useState<PublicComponentDto[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerError, setPickerError] = useState<string | null>(null);

  const selectedShop = initialWorkspace.selectedShop;
  const evaluation = useMemo(() => evaluateBuilderConfiguration(items, purpose), [items, purpose]);
  const hasUnavailableItems = items.some((entry) =>
    Boolean(entry.component.shopAvailability && !entry.component.shopAvailability.selectable),
  );
  const workflowStatus = resolveBuildWorkflowStatus({
    itemCount: items.length,
    isCoreComplete: evaluation.progress.isCoreComplete,
    visualState: evaluation.visualState,
    hasUnavailableItems,
  });
  const compatBanner = renderCompatibilityBanner(evaluation.visualState);
  const CompatIcon = compatBanner.icon;

  const coreCategories = useMemo(
    () => initialWorkspace.categories.filter((c) => resolveCategoryBuilderRules(c).isCoreSlot),
    [initialWorkspace.categories],
  );
  const optionalCategories = useMemo(
    () => initialWorkspace.categories.filter((c) => !resolveCategoryBuilderRules(c).isCoreSlot),
    [initialWorkspace.categories],
  );

  const itemsByCategoryId = useMemo(() => {
    const map = new Map<string, BuilderSelectedSlotItem[]>();
    for (const item of items) {
      const list = map.get(item.component.category.id) ?? [];
      list.push(item);
      map.set(item.component.category.id, list);
    }
    return map;
  }, [items]);

  async function syncDraftToServer(
    nextItems: BuilderSelectedSlotItem[],
    nextName = buildName,
    nextPurpose = purpose,
    nextPurposeNotes = purposeNotes,
  ) {
    if (!selectedShop) return;
    setSyncError(null);
    try {
      const res = await fetch("/api/v1/builder/draft", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopSlug: selectedShop.slug,
          buildId,
          name: nextName.trim() || "Untitled Custom Build",
          purpose: nextPurpose,
          purposeNotes: nextPurposeNotes.trim() || null,
          items: nextItems.map((i) => ({ componentId: i.component.id, quantity: i.quantity })),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
        data?: HydratedBuilderWorkspaceDto;
      };
      if (!res.ok || !json.ok) {
        setSyncError(json.error?.message ?? "Unable to sync builder draft.");
        return;
      }
      if (json.data) {
        setItems(json.data.items);
      }
    } catch {
      setSyncError("Network error while syncing draft state.");
    }
  }

  async function loadPickerComponents(
    cat: CategoryDto,
    query = pickerSearch,
    availOnly = pickerAvailOnly,
  ) {
    setPickerLoading(true);
    setPickerError(null);
    try {
      const params = new URLSearchParams({
        category: cat.slug,
        page: "1",
        pageSize: "24",
      });
      if (selectedShop) {
        params.set("shop", selectedShop.slug);
        if (availOnly) params.set("availability", "AVAILABLE_ONLY");
      }
      if (query.trim()) params.set("q", query.trim());

      const res = await fetch(`/api/v1/components?${params.toString()}`, { cache: "no-store" });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
        data?: { items: PublicComponentDto[] };
      };
      if (!res.ok || !json.ok || !json.data) {
        setPickerError(json.error?.message ?? "Unable to load components for this category.");
        return;
      }
      setPickerResults(json.data.items);
    } catch {
      setPickerError("Network error while loading hardware components.");
    } finally {
      setPickerLoading(false);
    }
  }

  function openCategoryPicker(cat: CategoryDto, replaceComponentId: string | null = null) {
    setPickerCategory(cat);
    setReplaceTargetComponentId(replaceComponentId);
    setPickerSearch("");
    setPickerAvailOnly(true);
    setPickerOpen(true);
    void loadPickerComponents(cat, "", true);
  }

  function handleSelectComponentFromPicker(comp: PublicComponentDto) {
    if (!pickerCategory) return;
    if (comp.shopAvailability && !comp.shopAvailability.selectable) {
      return;
    }

    const rules = resolveCategoryBuilderRules(pickerCategory);
    let nextItems: BuilderSelectedSlotItem[];

    if (replaceTargetComponentId) {
      // Replace targeted slot cleanly while preserving all other selections
      nextItems = items.map((entry) =>
        entry.component.id === replaceTargetComponentId ? { component: comp, quantity: 1 } : entry,
      );
    } else if (!rules.allowMultiple) {
      // Single-item category replaces any prior component in the same category
      nextItems = [
        ...items.filter((entry) => entry.component.category.id !== pickerCategory.id),
        { component: comp, quantity: 1 },
      ];
    } else {
      // Multi-item category increments existing matching item or appends up to maxQuantity
      const existingIdx = items.findIndex((entry) => entry.component.id === comp.id);
      if (existingIdx >= 0) {
        const currentTotalCatQty = items
          .filter((i) => i.component.category.id === pickerCategory.id)
          .reduce((sum, i) => sum + i.quantity, 0);
        if (currentTotalCatQty >= rules.maxQuantity) {
          setPickerError(`Maximum ${rules.maxQuantity} units allowed for ${pickerCategory.name}.`);
          return;
        }
        nextItems = items.map((entry, idx) =>
          idx === existingIdx ? { ...entry, quantity: entry.quantity + 1 } : entry,
        );
      } else {
        nextItems = [...items, { component: comp, quantity: 1 }];
      }
    }

    setItems(nextItems);
    setDirty(true);
    setSaveSuccessMsg(null);
    setPickerOpen(false);
    void syncDraftToServer(nextItems);
  }

  function applyRecommendedComponent(comp: PublicComponentDto, replaceComponentId?: string | null) {
    const catMeta = initialWorkspace.categories.find(
      (c) => c.id === comp.category.id || c.slug === comp.category.slug,
    );
    const rules = catMeta
      ? resolveCategoryBuilderRules(catMeta)
      : { allowMultiple: false, maxQuantity: 1 };

    let nextItems: BuilderSelectedSlotItem[];
    if (replaceComponentId) {
      nextItems = items.map((entry) =>
        entry.component.id === replaceComponentId ? { component: comp, quantity: 1 } : entry,
      );
    } else if (!rules.allowMultiple) {
      nextItems = [
        ...items.filter((entry) => entry.component.category.slug !== comp.category.slug),
        { component: comp, quantity: 1 },
      ];
    } else {
      nextItems = [...items, { component: comp, quantity: 1 }];
    }

    setItems(nextItems);
    setDirty(true);
    setSaveSuccessMsg(null);
    void syncDraftToServer(nextItems);
  }

  function handleQuantityChange(componentId: string, category: CategoryDto, delta: number) {
    const rules = resolveCategoryBuilderRules(category);
    const catTotal = items
      .filter((i) => i.component.category.id === category.id)
      .reduce((sum, i) => sum + i.quantity, 0);

    if (delta > 0 && catTotal + delta > rules.maxQuantity) {
      setSyncError(`Maximum ${rules.maxQuantity} total units allowed for ${category.name}.`);
      return;
    }

    const nextItems = items.map((entry) => {
      if (entry.component.id !== componentId) return entry;
      const nextQty = Math.min(Math.max(entry.quantity + delta, 1), rules.maxQuantity);
      return { ...entry, quantity: nextQty };
    });
    setItems(nextItems);
    setDirty(true);
    setSaveSuccessMsg(null);
    void syncDraftToServer(nextItems);
  }

  function handleRemoveComponent(componentId: string) {
    const nextItems = items.filter((entry) => entry.component.id !== componentId);
    setItems(nextItems);
    setDirty(true);
    setSaveSuccessMsg(null);
    void syncDraftToServer(nextItems);
  }

  async function handleSaveBuildToAccount() {
    if (!selectedShop) {
      router.push("/shops");
      return;
    }
    if (!isCustomerAuthenticated) {
      await syncDraftToServer(items);
      router.push("/login?next=/builder");
      return;
    }
    if (items.length === 0) {
      setSyncError("Add at least one component before saving your PC build.");
      return;
    }

    setSaving(true);
    setSyncError(null);
    setSaveSuccessMsg(null);
    try {
      const res = await fetch("/api/v1/builder/builds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buildId,
          shopSlug: selectedShop.slug,
          name: buildName.trim() || "Untitled Custom Build",
          purpose,
          purposeNotes: purposeNotes.trim() || null,
          buildStatus: "SAVED",
          items: items.map((i) => ({ componentId: i.component.id, quantity: i.quantity })),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
        data?: { id: string; buildStatus: "DRAFT" | "SAVED"; version?: number };
      };
      if (!res.ok || !json.ok || !json.data) {
        setSyncError(json.error?.message ?? "Unable to save build configuration.");
        return;
      }
      setBuildId(json.data.id);
      setBuildStatus(json.data.buildStatus);
      if (json.data.version) setBuildVersion(json.data.version);
      setDirty(false);
      setSaveSuccessMsg("Configuration saved to your account. Re-open anytime under My Builds.");
    } catch {
      setSyncError("Network error while saving build configuration.");
    } finally {
      setSaving(false);
    }
  }

  const progressPct = Math.round(
    (evaluation.progress.completedCoreSteps / evaluation.progress.totalCoreSteps) * 100,
  );

  function renderCategorySlot(cat: CategoryDto) {
    const rules = resolveCategoryBuilderRules(cat);
    const slotItems = itemsByCategoryId.get(cat.id) ?? [];
    const totalSlotQty = slotItems.reduce((sum, i) => sum + i.quantity, 0);

    return (
      <Card
        key={cat.id}
        className={
          slotItems.length > 0
            ? "rounded-2xl border-primary/40 bg-surface shadow-xs transition-colors"
            : "rounded-2xl border-dashed border-border-strong bg-surface-elevated/40 transition-colors hover:border-primary/40"
        }
      >
        <CardHeader className="space-y-2 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-base">{cat.name}</CardTitle>
              {rules.isRequiredSlot ? (
                <Badge variant={slotItems.length > 0 ? "success" : "warning"}>
                  {slotItems.length > 0 ? "Selected" : "Required"}
                </Badge>
              ) : (
                <Badge variant="neutral">Optional</Badge>
              )}
              {rules.allowMultiple ? (
                <Badge variant="neutral">Max {rules.maxQuantity}</Badge>
              ) : null}
            </div>

            {slotItems.length === 0 ? (
              <Button
                type="button"
                size="sm"
                onClick={() => openCategoryPicker(cat, null)}
                aria-label={`Add ${cat.name}`}
                className="min-h-11"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add {cat.name}</span>
              </Button>
            ) : rules.allowMultiple && totalSlotQty < rules.maxQuantity ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openCategoryPicker(cat, null)}
                aria-label={`Add another ${cat.name}`}
                className="min-h-11"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Another</span>
              </Button>
            ) : null}
          </div>
          {cat.description && slotItems.length === 0 ? (
            <CardDescription className="text-xs">{cat.description}</CardDescription>
          ) : null}
        </CardHeader>

        {slotItems.length > 0 ? (
          <CardContent className="space-y-3 pt-0">
            {slotItems.map(({ component, quantity }) => {
              const specs = formatCompactCardSpecs(component);
              return (
                <div
                  key={component.id}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-surface-elevated p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    {component.primaryImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={component.primaryImageUrl}
                        alt={`${component.brand} ${component.modelName}`}
                        width={48}
                        height={48}
                        loading="lazy"
                        decoding="async"
                        className="h-12 w-12 shrink-0 rounded-lg border border-border bg-surface object-cover"
                      />
                    ) : (
                      <div
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground"
                        aria-hidden="true"
                      >
                        <Cpu className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {component.brand} {component.modelName}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {component.shopAvailability ? (
                          <Badge
                            variant={
                              !component.shopAvailability.selectable
                                ? "error"
                                : component.shopAvailability.status === "LIMITED"
                                  ? "warning"
                                  : "success"
                            }
                          >
                            {!component.shopAvailability.selectable
                              ? `${component.shopAvailability.status.replace(/_/g, " ")} — Replace`
                              : component.shopAvailability.status === "LIMITED"
                                ? "Limited Stock"
                                : "Available"}
                          </Badge>
                        ) : null}
                        {specs.slice(0, 3).map((s) => (
                          <Badge key={s} variant="neutral">
                            {s}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {rules.allowMultiple ? (
                      <div className="flex items-center rounded-lg border border-border bg-surface">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={quantity <= 1}
                          onClick={() => handleQuantityChange(component.id, cat, -1)}
                          aria-label={`Decrease quantity for ${component.modelName}`}
                          className="h-10 w-10"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <span
                          className="min-w-8 text-center font-mono text-xs font-semibold tabular-nums"
                          aria-label="Quantity"
                        >
                          {quantity}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={totalSlotQty >= rules.maxQuantity}
                          onClick={() => handleQuantityChange(component.id, cat, 1)}
                          aria-label={`Increase quantity for ${component.modelName}`}
                          className="h-10 w-10"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    ) : null}

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openCategoryPicker(cat, component.id)}
                      className="min-h-10"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Change</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveComponent(component.id)}
                      aria-label={`Remove ${component.modelName}`}
                      className="min-h-10 min-w-10 text-error-fg hover:bg-error-bg"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        ) : null}
      </Card>
    );
  }

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      {/* Mode Switcher: Guided Build Now Wizard vs Classic Full Slot Workspace */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-2 sm:px-4">
        <p className="text-xs font-medium text-muted-foreground">
          Choose how to configure your PC:
        </p>
        <div
          role="tablist"
          aria-label="Builder interaction mode"
          className="inline-flex rounded-full border border-border bg-surface-elevated p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "wizard"}
            onClick={() => setViewMode("wizard")}
            className={`min-h-11 rounded-full px-4 text-xs font-semibold transition-colors ${
              viewMode === "wizard"
                ? "bg-primary text-on-primary shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Guided Build Now Wizard
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "workspace"}
            onClick={() => setViewMode("workspace")}
            className={`min-h-11 rounded-full px-4 text-xs font-semibold transition-colors ${
              viewMode === "workspace"
                ? "bg-primary text-on-primary shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Full Slot Workspace
          </button>
        </div>
      </div>

      {viewMode === "wizard" ? (
        <BuildNowWizard
          buildName={buildName}
          onBuildNameChange={(next) => {
            setBuildName(next);
            setDirty(true);
          }}
          purpose={purpose}
          onPurposeChange={(next) => {
            setPurpose(next);
            setDirty(true);
            void syncDraftToServer(items, buildName, next, purposeNotes);
          }}
          purposeNotes={purposeNotes}
          onPurposeNotesChange={(next) => {
            setPurposeNotes(next);
            setDirty(true);
          }}
          items={items}
          categories={initialWorkspace.categories}
          evaluation={evaluation}
          selectedShop={selectedShop}
          approvedShops={approvedShops}
          totalCatalogueCount={totalCatalogueCount}
          initialAutofill={initialAutofill}
          isCustomerAuthenticated={isCustomerAuthenticated}
          onSelectComponent={(comp, replaceId) => applyRecommendedComponent(comp, replaceId)}
          onRemoveComponent={handleRemoveComponent}
          onSaveBuild={handleSaveBuildToAccount}
          saving={saving}
        />
      ) : null}

      {viewMode === "wizard" ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-6">
          <div>
            <h2 className="font-display text-base font-bold text-foreground sm:text-lg">
              Build Diagnostics, PSU Verification &amp; 3D Tools
            </h2>
            <p className="text-xs text-muted-foreground">
              Synced live with your Guided Build Now progress above.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setViewMode("workspace")}
            className="min-h-10 rounded-full"
          >
            <span>Open 18-Slot Workspace Grid</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      ) : null}

      {/* A. Builder Command Header */}
      <Card className="rounded-2xl border-border-strong bg-surface shadow-xs">
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={dirty ? "warning" : buildId ? "success" : "neutral"}>
                  {dirty ? "Unsaved Changes" : buildStatus}
                </Badge>
                <Badge variant="neutral">{BUILD_WORKFLOW_STATUS_LABELS[workflowStatus]}</Badge>
                {buildId ? (
                  <Badge variant="neutral" className="font-mono">
                    v{buildVersion}
                  </Badge>
                ) : null}
                {selectedShop ? (
                  <Badge variant="primary">
                    <Store className="h-3 w-3" aria-hidden="true" />
                    <span>Shop: {selectedShop.name}</span>
                  </Badge>
                ) : (
                  <Badge variant="warning">No Shop Selected</Badge>
                )}
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="builder-name-input"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Custom Build Name
                </label>
                <Input
                  id="builder-name-input"
                  value={buildName}
                  maxLength={140}
                  onChange={(e) => {
                    setBuildName(e.target.value);
                    setDirty(true);
                  }}
                  onBlur={() => void syncDraftToServer(items, buildName)}
                  placeholder="Enter a name for your PC build…"
                  className="font-display text-lg font-semibold sm:max-w-lg"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" asChild className="min-h-11">
                <Link href="#build-summary">Build Summary</Link>
              </Button>
              <Button
                type="button"
                loading={saving}
                onClick={() => void handleSaveBuildToAccount()}
                className="min-h-11"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{isCustomerAuthenticated ? "Save Build" : "Sign In to Save"}</span>
              </Button>
            </div>
          </div>

          {/* Customer Build Purpose Selector */}
          <div className="space-y-2 border-t border-border pt-4">
            <p className="text-xs font-medium text-muted-foreground">
              Intended PC Purpose (Optional, tunes advisories)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PC_BUILD_PURPOSES.map((code) => {
                const active = purpose === code;
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      const next = active ? null : code;
                      setPurpose(next);
                      setDirty(true);
                      void syncDraftToServer(items, buildName, next, purposeNotes);
                    }}
                    className={`min-h-11 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active
                        ? "border-primary bg-primary font-semibold text-on-primary shadow-xs"
                        : "border-border bg-surface text-secondary-foreground hover:border-primary hover:text-primary"
                    }`}
                  >
                    {PC_BUILD_PURPOSE_LABELS[code]}
                  </button>
                );
              })}
            </div>
            <Input
              aria-label="Custom PC purpose or workload description"
              value={purposeNotes}
              maxLength={400}
              onChange={(e) => {
                setPurposeNotes(e.target.value);
                setDirty(true);
              }}
              onBlur={() => void syncDraftToServer(items, buildName, purpose, purposeNotes)}
              placeholder="Optional workload notes (e.g. 1440p 144Hz FPS, Blender Cycles, dual 4K display)…"
              className="text-sm sm:max-w-xl"
            />
          </div>
        </CardHeader>
      </Card>

      {initialWorkspace.unavailableRemoved.length > 0 ? (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>
            {buildId
              ? "Unavailable Items Flagged (Original Configuration Preserved)"
              : "Out-of-Stock Items Cleared on Revalidation"}
          </AlertTitle>
          <AlertDescription>
            {initialWorkspace.unavailableRemoved
              .map((u) => `${u.brand} ${u.modelName} (${u.reason})`)
              .join(", ")}{" "}
            (removed because they are unavailable at {selectedShop?.name}).
          </AlertDescription>
        </Alert>
      ) : null}

      {syncError ? (
        <Alert variant="error">
          <AlertTitle>Builder Update Issue</AlertTitle>
          <AlertDescription>{syncError}</AlertDescription>
        </Alert>
      ) : null}

      {saveSuccessMsg ? (
        <Alert variant="success">
          <AlertTitle>Build Saved</AlertTitle>
          <AlertDescription className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{saveSuccessMsg}</span>
            <Button size="sm" variant="outline" asChild>
              <Link href="/my-builds">View Saved Builds</Link>
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Progress Bar Card */}
      <Card className="rounded-2xl border-border bg-surface shadow-xs">
        <CardContent className="space-y-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-display font-semibold">
              Core Hardware Progress: {evaluation.progress.completedCoreSteps} of{" "}
              {evaluation.progress.totalCoreSteps} ({progressPct}%)
            </span>
            <span className="text-xs font-medium text-muted-foreground">
              {evaluation.progress.optionalCategoriesSelected} optional / peripheral category(ies)
              added
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-elevated">
            <div
              className="h-full rounded-full bg-primary transition-colors duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {evaluation.progress.missingRequiredLabels.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-muted-foreground">Missing core parts:</span>
              {evaluation.progress.missingRequiredLabels.map((lbl) => (
                <Badge key={lbl} variant="warning">
                  {lbl}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-xs font-medium text-success-fg">
              All core PC configuration slots are filled.
            </p>
          )}
        </CardContent>
      </Card>

      {!initialWorkspace.configured ? (
        <Alert variant="info">
          <AlertTitle>Catalogue Synchronization Pending</AlertTitle>
          <AlertDescription>
            Dynamic component categories and shop inventory synchronize directly from Supabase once{" "}
            <code className="font-mono text-xs">.env.local</code> and migrations (
            <code className="font-mono text-xs">0001</code> through{" "}
            <code className="font-mono text-xs">0007</code>) are applied.
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Main Responsive Split: Left Component Slots / Right Overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-4 lg:col-span-8">
          {viewMode === "workspace" ? (
            <>
              <h2 className="font-display text-lg font-bold">Core PC Components</h2>
              {coreCategories.length === 0 ? (
                <Card>
                  <CardContent className="p-6 text-sm text-muted-foreground">
                    No active hardware categories loaded yet. Link Supabase and run Phase 15 through
                    19 migrations to populate component slots.
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">{coreCategories.map(renderCategorySlot)}</div>
              )}

              {optionalCategories.length > 0 ? (
                <div className="space-y-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOptionalExpanded((v) => !v)}
                    className="flex h-auto min-h-11 w-full justify-between py-2.5 text-left whitespace-normal"
                  >
                    <span className="min-w-0 pr-2">
                      Optional Hardware &amp; Peripherals ({optionalCategories.length} categories)
                    </span>
                    {optionalExpanded ? (
                      <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                  </Button>
                  {optionalExpanded ? (
                    <div className="space-y-3">{optionalCategories.map(renderCategorySlot)}</div>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : null}

          {/* Detailed Phase 21 Compatibility Verification & PSU Calculator */}
          <CompatibilityReportPanel evaluation={evaluation} />

          {/* Phase 31 Smart Recommendations & Compatible Alternatives */}
          <BuilderRecommendationsPanel
            buildId={buildId}
            purpose={purpose}
            shopSlug={selectedShop?.slug ?? null}
            items={items}
            isCustomerAuthenticated={isCustomerAuthenticated}
            onApplyComponent={applyRecommendedComponent}
          />
        </div>

        {/* Configuration Overview & Compatibility Column */}
        <aside id="build-summary" className="space-y-4 lg:col-span-4">
          <Card className="rounded-2xl border-border-strong bg-surface shadow-xs lg:sticky lg:top-22">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-lg">Configuration Summary</CardTitle>
                <Badge variant={compatBanner.variant}>
                  <CompatIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{compatBanner.label}</span>
                </Badge>
              </div>
              <CardDescription>{compatBanner.message}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-border bg-surface-elevated p-3">
                  <p className="text-muted-foreground">Estimated Load</p>
                  <p className="mt-1 flex items-center gap-1 font-mono text-base font-bold tabular-nums">
                    <Zap className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>{evaluation.estimatedLoadWatts} W</span>
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-surface-elevated p-3">
                  <p className="text-muted-foreground">Recommended PSU</p>
                  <p className="mt-1 font-mono text-base font-bold text-primary tabular-nums">
                    {evaluation.recommendedPsuWatts} W+
                  </p>
                </div>
              </div>

              {evaluation.errors.length > 0 ? (
                <Alert variant="error">
                  <AlertTitle>Blocking Conflicts</AlertTitle>
                  <AlertDescription>
                    <ul className="mt-1 list-disc space-y-1 pl-4">
                      {evaluation.errors.map((err) => (
                        <li key={err}>{err}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              ) : null}

              {evaluation.warnings.length > 0 ? (
                <Alert variant="warning">
                  <AlertTitle>Compatibility Advisories</AlertTitle>
                  <AlertDescription>
                    <ul className="mt-1 list-disc space-y-1 pl-4">
                      {evaluation.warnings.map((warn) => (
                        <li key={warn}>{warn}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              ) : null}

              <div className="space-y-2 border-t border-border pt-3">
                <p className="font-semibold text-foreground">
                  Selected Components ({items.reduce((s, i) => s + i.quantity, 0)})
                </p>
                {items.length === 0 ? (
                  <p className="text-muted-foreground">
                    No hardware selected yet. Tap Add on any category to begin assembling your rig.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {items.map(({ component, quantity }) => (
                      <li
                        key={component.id}
                        className="flex items-start justify-between gap-2 rounded-lg border border-border bg-surface-elevated px-2.5 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-muted-foreground">
                            {component.category.name}
                          </p>
                          <p className="truncate font-semibold text-foreground">
                            {component.brand} {component.modelName}
                          </p>
                        </div>
                        <Badge variant="neutral" className="shrink-0 font-mono">
                          x{quantity}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-2 pt-2">
                <Button
                  type="button"
                  loading={saving}
                  onClick={() => void handleSaveBuildToAccount()}
                  className="min-h-11 w-full"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>{isCustomerAuthenticated ? "Save Build Progress" : "Sign In to Save"}</span>
                </Button>
                {buildId && !dirty ? (
                  <Button asChild className="min-h-11 w-full">
                    <Link href={`/my-builds/${buildId}/summary`}>
                      <span>Final Summary &amp; Enquiry Prep</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                ) : null}
                <Button variant="outline" asChild className="min-h-11 w-full">
                  <Link
                    href={
                      buildId
                        ? `/visualizer?buildId=${buildId}`
                        : selectedShop
                          ? `/visualizer?shop=${selectedShop.slug}`
                          : "/visualizer"
                    }
                  >
                    <Box className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>3D Cabinet Preview</span>
                  </Link>
                </Button>
                <Button variant="outline" asChild className="min-h-11 w-full">
                  <Link href="#compatibility-report">
                    <span>Detailed Rule &amp; PSU Report</span>
                    <Zap className="h-4 w-4 text-primary" aria-hidden="true" />
                  </Link>
                </Button>
                <Button variant="outline" asChild className="min-h-11 w-full">
                  <Link href="/my-builds">
                    <span>My Saved Builds</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Sticky Mobile Bottom Action Bar (Classic Workspace mode only; Wizard has its own Sticky Command Dock) */}
      {viewMode === "workspace" ? (
        <div className="fixed inset-x-3 bottom-[98px] z-30 rounded-2xl border border-border bg-surface/95 px-4 py-2.5 shadow-lg backdrop-blur-md sm:bottom-4 md:hidden">
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground">
                Core {evaluation.progress.completedCoreSteps}/{evaluation.progress.totalCoreSteps}{" "}
                &middot; {compatBanner.label}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Rec. PSU: {evaluation.recommendedPsuWatts}W+
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              loading={saving}
              onClick={() => void handleSaveBuildToAccount()}
              className="min-h-11 shrink-0"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Save Build</span>
            </Button>
          </div>
        </div>
      ) : null}

      {/* Component Picker Bottom Sheet */}
      <Sheet open={pickerOpen} onOpenChange={setPickerOpen}>
        <SheetContent side="bottom" className="max-h-[88dvh]">
          <SheetHeader>
            <SheetTitle>
              {replaceTargetComponentId ? "Replace" : "Select"}{" "}
              {pickerCategory?.name ?? "Component"}
            </SheetTitle>
            <SheetDescription>
              {selectedShop
                ? `Showing hardware availability for ${selectedShop.name}. Only in-stock / limited items can be added.`
                : "Select an approved shop first to unlock live shop stock validation."}
            </SheetDescription>
          </SheetHeader>

          <div className="flex min-w-0 flex-col gap-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (pickerCategory) void loadPickerComponents(pickerCategory);
              }}
              className="flex min-w-0 gap-2"
            >
              <Input
                aria-label="Search components in category"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder={`Search ${pickerCategory?.name ?? "part"} brand, model, or specs...`}
                className="min-w-0 flex-1"
              />
              <Button type="submit" loading={pickerLoading} aria-label="Search category components">
                <Search className="h-4 w-4" aria-hidden="true" />
              </Button>
            </form>

            {selectedShop ? (
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  {pickerAvailOnly
                    ? `Filtered to stocked parts at ${selectedShop.name}`
                    : "Showing all approved master parts (including unstocked)"}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const next = !pickerAvailOnly;
                    setPickerAvailOnly(next);
                    if (pickerCategory)
                      void loadPickerComponents(pickerCategory, pickerSearch, next);
                  }}
                >
                  {pickerAvailOnly ? "Show All Master" : "Show Stocked Only"}
                </Button>
              </div>
            ) : null}
          </div>

          <div className="mt-2 max-h-[55dvh] space-y-2.5 overflow-y-auto pr-1">
            {pickerError ? (
              <Alert variant="error">
                <AlertDescription>{pickerError}</AlertDescription>
              </Alert>
            ) : null}

            {pickerLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-20 w-full rounded-xl" />
                <Skeleton className="h-20 w-full rounded-xl" />
              </div>
            ) : pickerResults.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No matching components available in this category for the current filter.
              </div>
            ) : (
              pickerResults.map((comp) => {
                const selectable = comp.shopAvailability ? comp.shopAvailability.selectable : false;
                const specs = formatCompactCardSpecs(comp);
                return (
                  <div
                    key={comp.id}
                    className="flex flex-col gap-3 rounded-xl border border-border bg-surface-elevated p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <ComponentVisualMedia
                        brand={comp.brand}
                        categorySlug={comp.category.slug}
                        modelName={comp.modelName}
                        primaryImageUrl={comp.primaryImageUrl}
                        size="sm"
                      />
                      <div className="min-w-0 space-y-1">
                        <p className="truncate text-sm font-semibold">
                          {comp.brand} {comp.modelName}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {comp.shopAvailability ? (
                            <Badge variant={selectable ? "success" : "neutral"}>
                              {comp.shopAvailability.status === "AVAILABLE"
                                ? "Available"
                                : comp.shopAvailability.status === "LIMITED"
                                  ? "Limited Stock"
                                  : comp.shopAvailability.status.replace(/_/g, " ")}
                            </Badge>
                          ) : null}
                          {specs.slice(0, 3).map((s) => (
                            <Badge key={s} variant="primary">
                              {s}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" asChild className="min-h-10">
                        <Link href={`/components/${comp.slug}`}>Specs</Link>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={Boolean(selectedShop) && !selectable}
                        onClick={() => handleSelectComponentFromPicker(comp)}
                        className="min-h-10"
                      >
                        {replaceTargetComponentId ? "Replace" : "Select"}
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
