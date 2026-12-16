"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Box,
  CheckCircle2,
  CircleDashed,
  FileWarning,
  Save,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import {
  evaluateBuilderConfiguration,
  type BuilderSelectedSlotItem,
  type BuilderVisualState,
} from "@/lib/builder/compatibility";
import { resolveCategoryBuilderRules, type PcBuildPurpose } from "@/lib/builder/selection-rules";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CompatibilityReportPanel } from "@/components/customer/compatibility-report-panel";
import { BuilderRecommendationsPanel } from "@/components/customer/builder-recommendations-panel";
import { BuildNowWizard } from "@/components/customer/build-now-wizard";
import type { HydratedBuilderWorkspaceDto } from "@/services/builder.service";
import type { WizardApprovedShopOption } from "@/services/builder-wizard.service";
import type { PublicComponentDto } from "@/services/catalogue.service";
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
        message: "All selected components satisfy checked hardware compatibility rules.",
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
        message: "Review advisory notices (cooling or display output) below.",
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
}: PcBuilderWorkspaceProps) {
  const router = useRouter();
  const [buildId, setBuildId] = useState<string | null>(initialWorkspace.buildId);
  const [buildName, setBuildName] = useState(initialWorkspace.buildName);
  const [purpose, setPurpose] = useState<PcBuildPurpose | null>(
    initialWorkspace.purpose ?? initialPurpose ?? null,
  );
  const [purposeNotes, setPurposeNotes] = useState(initialWorkspace.purposeNotes ?? "");
  const [items, setItems] = useState<BuilderSelectedSlotItem[]>(initialWorkspace.items);
  const [dirty, setDirty] = useState(false);
  const [wizardShopSlug, setWizardShopSlug] = useState<string>(
    initialWorkspace.selectedShop?.slug ?? "",
  );
  const [wizardStepKind, setWizardStepKind] = useState<
    "contact" | "purpose" | "category" | "storage" | "peripherals" | "summary"
  >("contact");

  const handleStepChange = useCallback(
    (info: {
      stepIndex: number;
      stepKind: "contact" | "purpose" | "category" | "storage" | "peripherals" | "summary";
    }) => {
      setWizardStepKind(info.stepKind);
    },
    [],
  );

  const [saving, setSaving] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  const selectedShop = initialWorkspace.selectedShop;
  const activeShopSlug = wizardShopSlug || selectedShop?.slug || "";
  const hasProcessorSelected = items.some((i) => i.component.category.slug === "processor");
  const isFinalWizardStep = wizardStepKind === "summary";
  const showCompatibilitySection = hasProcessorSelected;
  const showFinalStepInsights = isFinalWizardStep;
  const evaluation = useMemo(() => evaluateBuilderConfiguration(items, purpose), [items, purpose]);
  const compatBanner = renderCompatibilityBanner(evaluation.visualState);
  const CompatIcon = compatBanner.icon;

  async function syncDraftToServer(
    nextItems: BuilderSelectedSlotItem[],
    nextName = buildName,
    nextPurpose = purpose,
    nextPurposeNotes = purposeNotes,
    shopSlugOverride?: string,
  ) {
    const targetSlug = shopSlugOverride ?? activeShopSlug;
    if (!targetSlug) return;
    setSyncError(null);
    try {
      const res = await fetch("/api/v1/builder/draft", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopSlug: targetSlug,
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

  function handleRemoveComponent(componentId: string) {
    const nextItems = items.filter((entry) => entry.component.id !== componentId);
    setItems(nextItems);
    setDirty(true);
    setSaveSuccessMsg(null);
    void syncDraftToServer(nextItems);
  }

  async function handleSaveBuildToAccount(shopSlugOverride?: string) {
    const targetSlug = shopSlugOverride || activeShopSlug;
    if (!targetSlug) {
      setSyncError(
        "Select an approved local shop at the final step of Build Now before saving your build.",
      );
      return;
    }
    if (!isCustomerAuthenticated) {
      await syncDraftToServer(items, buildName, purpose, purposeNotes, targetSlug);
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
          shopSlug: targetSlug,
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
      setDirty(false);
      setSaveSuccessMsg("Configuration saved to your account. Re-open anytime under My Builds.");
    } catch {
      setSyncError("Network error while saving build configuration.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 pb-20 md:pb-0">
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
        onShopSlugChange={(slug) => setWizardShopSlug(slug)}
        onStepChange={handleStepChange}
        onSaveBuild={handleSaveBuildToAccount}
        saving={saving}
      />

      {showCompatibilitySection || showFinalStepInsights ? (
        <div className="space-y-1 border-t border-border pt-6">
          <h2 className="font-display text-base font-bold text-foreground sm:text-lg">
            {showFinalStepInsights
              ? "Compatibility Verification, Smart Upgrades & Build Summary"
              : "Processor-Anchored Hardware Compatibility Verification"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {showFinalStepInsights
              ? "Review rule-by-rule compatibility, smart upgrades, and save/3D preview actions."
              : "Live compatibility checks update automatically from your selected Processor across Motherboard, RAM, Storage, Graphics, Cooler, and Cabinet."}
          </p>
        </div>
      ) : null}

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

      {showCompatibilitySection || showFinalStepInsights ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div
            className={
              showFinalStepInsights
                ? "min-w-0 space-y-4 lg:col-span-8"
                : "min-w-0 space-y-4 lg:col-span-12"
            }
          >
            {showCompatibilitySection ? <CompatibilityReportPanel evaluation={evaluation} /> : null}

            {showFinalStepInsights ? (
              <BuilderRecommendationsPanel
                buildId={buildId}
                purpose={purpose}
                shopSlug={activeShopSlug || null}
                items={items}
                isCustomerAuthenticated={isCustomerAuthenticated}
                onApplyComponent={applyRecommendedComponent}
              />
            ) : null}
          </div>

          {showFinalStepInsights ? (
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
                      <p className="text-muted-foreground">Core Slots</p>
                      <p className="mt-1 font-mono text-base font-bold text-foreground tabular-nums">
                        {evaluation.progress.completedCoreSteps} /{" "}
                        {evaluation.progress.totalCoreSteps}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-surface-elevated p-3">
                      <p className="text-muted-foreground">Selected Parts</p>
                      <p className="mt-1 font-mono text-base font-bold text-primary tabular-nums">
                        {items.length} {items.length === 1 ? "part" : "parts"}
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
                        No hardware selected yet. Use the Build Now steps above to assemble your
                        rig.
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
                      <span>
                        {isCustomerAuthenticated ? "Save Build Progress" : "Sign In to Save"}
                      </span>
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
                            : activeShopSlug
                              ? `/visualizer?shop=${activeShopSlug}`
                              : "/visualizer"
                        }
                      >
                        <Box className="h-4 w-4 text-primary" aria-hidden="true" />
                        <span>3D Cabinet Preview</span>
                      </Link>
                    </Button>
                    <Button variant="outline" asChild className="min-h-11 w-full">
                      <Link href="#compatibility-report">
                        <span>Detailed Compatibility Report</span>
                        <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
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
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
