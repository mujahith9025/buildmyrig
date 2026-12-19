"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ChevronDown } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import {
  evaluateBuilderConfiguration,
  type BuilderSelectedSlotItem,
} from "@/lib/builder/compatibility";
import { resolveCategoryBuilderRules, type PcBuildPurpose } from "@/lib/builder/selection-rules";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
  const [wizardShopSlug, setWizardShopSlug] = useState<string>(
    initialWorkspace.selectedShop?.slug ?? "",
  );
  const [wizardStepKind, setWizardStepKind] = useState<
    "purpose" | "core" | "category" | "storage" | "case-power" | "summary"
  >("purpose");

  const handleStepChange = useCallback(
    (info: {
      stepIndex: number;
      stepKind: "purpose" | "core" | "category" | "storage" | "case-power" | "summary";
    }) => {
      setWizardStepKind(info.stepKind);
    },
    [],
  );

  const [syncError, setSyncError] = useState<string | null>(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  const selectedShop = initialWorkspace.selectedShop;
  const activeShopSlug = wizardShopSlug || selectedShop?.slug || "";
  const isFinalWizardStep = wizardStepKind === "summary";
  const evaluation = useMemo(() => evaluateBuilderConfiguration(items, purpose), [items, purpose]);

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
    setSaveSuccessMsg(null);
    void syncDraftToServer(nextItems);
  }

  function handleRemoveComponent(componentId: string) {
    const nextItems = items.filter((entry) => entry.component.id !== componentId);
    setItems(nextItems);
    setSaveSuccessMsg(null);
    void syncDraftToServer(nextItems);
  }

  function handleRemoveComponents(componentIds: string[]) {
    const removeSet = new Set(componentIds);
    const nextItems = items.filter((entry) => !removeSet.has(entry.component.id));
    setItems(nextItems);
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
      setSaveSuccessMsg("Configuration saved to your account. Re-open anytime under My Builds.");
    } catch {
      setSyncError("Network error while saving build configuration.");
    }
  }

  function handleReplaceAllItems(nextItems: BuilderSelectedSlotItem[], nextBuildName?: string) {
    setItems(nextItems);
    const resolvedName = nextBuildName ?? buildName;
    if (nextBuildName) {
      setBuildName(nextBuildName);
    }
    setSaveSuccessMsg(null);
    void syncDraftToServer(nextItems, resolvedName, purpose, purposeNotes);
  }

  return (
    <div className="space-y-6 pb-28">
      <BuildNowWizard
        buildName={buildName}
        onBuildNameChange={(next) => {
          setBuildName(next);
        }}
        purpose={purpose}
        onPurposeChange={(next) => {
          setPurpose(next);
          void syncDraftToServer(items, buildName, next, purposeNotes);
        }}
        purposeNotes={purposeNotes}
        onPurposeNotesChange={(next) => {
          setPurposeNotes(next);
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
        onReplaceAllItems={handleReplaceAllItems}
        onRemoveComponent={handleRemoveComponent}
        onRemoveComponents={handleRemoveComponents}
        onShopSlugChange={(slug) => setWizardShopSlug(slug)}
        onStepChange={handleStepChange}
        onSaveBuild={handleSaveBuildToAccount}
      />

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

      {isFinalWizardStep && items.length > 0 ? (
        <details className="rounded-2xl border border-border bg-surface p-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-foreground">
            <span>Optional: Check Smart Upgrade Ideas for This Rig</span>
            <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </summary>
          <div className="mt-4">
            <BuilderRecommendationsPanel
              buildId={buildId}
              purpose={purpose}
              shopSlug={activeShopSlug || null}
              items={items}
              isCustomerAuthenticated={isCustomerAuthenticated}
              onApplyComponent={applyRecommendedComponent}
            />
          </div>
        </details>
      ) : null}
    </div>
  );
}
