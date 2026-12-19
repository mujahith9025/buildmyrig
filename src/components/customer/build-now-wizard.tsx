"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Code2,
  Cpu,
  FileText,
  Film,
  Gamepad2,
  Grid3X3,
  HardDrive,
  Laptop,
  Layers,
  MapPin,
  MessageCircle,
  Radio,
  Search,
  Send,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Store,
  Trash2,
  User,
  Wand2,
  Wrench,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { BrandSquareCard, ComponentVisualMedia } from "@/components/customer/brand-visuals";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  PC_BUILD_PURPOSES,
  PC_BUILD_PURPOSE_LABELS,
  type PcBuildPurpose,
} from "@/lib/builder/selection-rules";
import type {
  BuilderCompatibilityEvaluation,
  BuilderSelectedSlotItem,
} from "@/lib/builder/compatibility";
import { getBrandVisualProfile } from "@/lib/catalogue/brand-registry";
import type { EngineCapacityTier, WizardStepCandidateItem } from "@/lib/recommendations/engine";
import { cn } from "@/lib/utils";
import type { SmartBuildTier } from "@/lib/validation/builder-wizard";
import type {
  SmartAutoBuildResponseDto,
  WizardApprovedShopOption,
  WizardStepPicksResponseDto,
} from "@/services/builder-wizard.service";
import type { PublicComponentDto } from "@/services/catalogue.service";
import type { CategoryDto } from "@/services/category.service";
import type { CustomerEnquiryAutofillDto } from "@/services/profile.service";
import type { PublicShopDetailDto } from "@/services/public-shop.service";

export interface WizardCustomerDetails {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  timeline?: string | null;
}

interface BuildNowWizardProps {
  buildName: string;
  onBuildNameChange: (name: string) => void;
  purpose: PcBuildPurpose | null;
  onPurposeChange: (purpose: PcBuildPurpose) => void;
  purposeNotes: string;
  onPurposeNotesChange: (notes: string) => void;
  items: BuilderSelectedSlotItem[];
  categories: CategoryDto[];
  evaluation: BuilderCompatibilityEvaluation;
  selectedShop: PublicShopDetailDto | null;
  approvedShops: WizardApprovedShopOption[];
  totalCatalogueCount?: number | null;
  initialAutofill: CustomerEnquiryAutofillDto | null;
  isCustomerAuthenticated: boolean;
  onSelectComponent: (component: PublicComponentDto, replaceComponentId?: string | null) => void;
  onReplaceAllItems?: (nextItems: BuilderSelectedSlotItem[], nextBuildName?: string) => void;
  onRemoveComponent: (componentId: string) => void;
  onRemoveComponents?: (componentIds: string[]) => void;
  onShopSlugChange?: (shopSlug: string) => void;
  onStepChange?: (info: {
    stepIndex: number;
    stepKind: "purpose" | "core" | "category" | "storage" | "case-power" | "summary";
  }) => void;
  onSaveBuild?: (shopSlugOverride?: string) => Promise<void>;
}

interface WizardStepDef {
  id: string;
  shortLabel: string;
  questionTitle: string;
  questionSubtitle: string;
  kind: "purpose" | "core" | "category" | "storage" | "case-power" | "summary";
  categorySlug?: string;
  optional?: boolean;
}

const WIZARD_STEPS: readonly WizardStepDef[] = [
  {
    id: "purpose",
    shortLabel: "Use & Auto-Build",
    questionTitle: "What will you use this PC for?",
    questionSubtitle:
      "Pick your usage and level, then build everything in 1 click or customize step by step.",
    kind: "purpose",
  },
  {
    id: "core",
    shortLabel: "CPU & Memory",
    questionTitle: "Choose Processor & Memory (RAM)",
    questionSubtitle:
      "Pick Intel or AMD and your RAM size. Your Motherboard automatically matches your CPU.",
    kind: "core",
  },
  {
    id: "gpu",
    shortLabel: "Graphics",
    questionTitle: "Need a Graphics Card (GPU)?",
    questionSubtitle:
      "Recommended for 3D gaming, editing & AI. For office, coding or web work, tap Skip.",
    kind: "category",
    categorySlug: "gpu",
    optional: true,
  },
  {
    id: "storage",
    shortLabel: "Storage",
    questionTitle: "Choose Your Storage",
    questionSubtitle:
      "Pick fast SSD (recommended for Windows & apps) or Hard Disk, then pick your size.",
    kind: "storage",
  },
  {
    id: "case-power",
    shortLabel: "Case & Extras",
    questionTitle: "Pick Your PC Case, Cooling & Add-ons",
    questionSubtitle:
      "Every case fits your parts. Power Supply is safely matched for your rig automatically.",
    kind: "case-power",
  },
  {
    id: "summary",
    shortLabel: "Send to Shop",
    questionTitle: "Your Details & Send to Shop",
    questionSubtitle:
      "Enter your contact info, pick a verified shop, and tap Send to Shop to deliver your PDF on WhatsApp.",
    kind: "summary",
  },
];

const SMART_TIERS: ReadonlyArray<{
  tier: SmartBuildTier;
  label: string;
  badge?: string;
  hint: string;
}> = [
  {
    tier: "STARTER",
    label: "Starter",
    hint: "Everyday speed, study & smooth 1080p essentials.",
  },
  {
    tier: "BALANCED",
    label: "Balanced",
    badge: "Recommended",
    hint: "Best sweet-spot for gaming, work & longevity.",
  },
  {
    tier: "PRO",
    label: "Pro",
    hint: "High-core compute, large memory & flagship headroom.",
  },
];

const RAM_SIZE_OPTIONS: ReadonlyArray<{
  tier: EngineCapacityTier;
  label: string;
  badge?: string;
  hint: string;
}> = [
  { tier: "4GB", label: "4 GB", hint: "Basic billing & browsing" },
  { tier: "8GB", label: "8 GB", hint: "Office, study & daily tasks" },
  { tier: "16GB", label: "16 GB", badge: "Recommended", hint: "Smooth gaming & multitasking" },
  { tier: "32GB", label: "32 GB", hint: "4K editing, 3D & heavy apps" },
];

const STORAGE_TYPE_OPTIONS: ReadonlyArray<{
  type: "ssd" | "hdd";
  title: string;
  badge?: string;
  hint: string;
}> = [
  {
    type: "ssd",
    title: "SSD (Solid State)",
    badge: "Fast & Recommended",
    hint: "Boots Windows in seconds & loads apps smoothly.",
  },
  {
    type: "hdd",
    title: "Hard Disk (HDD)",
    hint: "High-capacity archive storage for movies & backups (1 TB+).",
  },
];

const STORAGE_SIZE_OPTIONS: ReadonlyArray<{
  tier: EngineCapacityTier;
  label: string;
  badge?: string;
  hint: string;
  hddHint?: string;
  secondaryOnly?: boolean;
}> = [
  {
    tier: "256GB",
    label: "256 GB",
    hint: "Windows & essential apps (SSD)",
    hddHint: "HDD starts at 1 TB — use SSD for 256 GB",
  },
  {
    tier: "512GB",
    label: "512 GB",
    badge: "Popular",
    hint: "OS + daily apps & 4–6 games (SSD)",
    hddHint: "HDD starts at 1 TB — use SSD for 512 GB",
  },
  { tier: "1TB", label: "1 TB", badge: "Balanced", hint: "Plenty of space for games & files" },
  { tier: "2TB", label: "2 TB", hint: "Large library or 4K video projects" },
  { tier: "4TB+", label: "4 TB+", hint: "Massive archive & backup space", secondaryOnly: true },
];

const PERIPHERAL_TABS: ReadonlyArray<{ slug: string; label: string }> = [
  { slug: "monitor", label: "Monitor" },
  { slug: "case-fans", label: "Case Fans" },
  { slug: "keyboard", label: "Keyboard" },
  { slug: "mouse", label: "Mouse" },
  { slug: "headset", label: "Headset" },
  { slug: "wifi-adapter", label: "Wi-Fi" },
  { slug: "bluetooth-adapter", label: "Bluetooth" },
  { slug: "ups", label: "UPS" },
  { slug: "os", label: "OS" },
  { slug: "accessories", label: "Accessories" },
];

const PURPOSE_META: Record<
  PcBuildPurpose,
  { icon: typeof Gamepad2; badge: string; detail: string }
> = {
  GAMING: {
    icon: Gamepad2,
    badge: "Smooth High-FPS",
    detail: "Fast graphics, responsive CPU boost & cool airflow.",
  },
  STREAMING: {
    icon: Radio,
    badge: "Game + Live Stream",
    detail: "Multi-core headroom with quiet cooling & clean encoding.",
  },
  VIDEO_EDITING: {
    icon: Film,
    badge: "4K / Reels Editing",
    detail: "Roomy RAM, fast NVMe storage & strong GPU acceleration.",
  },
  RENDERING_3D: {
    icon: Box,
    badge: "3D & Blender",
    detail: "High multi-core CPU & VRAM compute for 3D renders.",
  },
  PROGRAMMING_DEV: {
    icon: Code2,
    badge: "Coding & Apps",
    detail: "Quick compiles, roomy RAM for containers & fast SSD.",
  },
  OFFICE_PRODUCTIVITY: {
    icon: Laptop,
    badge: "Work & Study",
    detail: "Quiet, reliable everyday hardware with zero bloat.",
  },
  GENERAL_USE: {
    icon: Sparkles,
    badge: "Home & Media",
    detail: "Balanced PC for browsing, movies, school & upgrades.",
  },
  OTHER: {
    icon: Wrench,
    badge: "Custom Setup",
    detail: "Specify your apps or workflow in optional notes.",
  },
};

function getBeginnerHighlights(comp: PublicComponentDto): string[] {
  const s = comp.specs ?? {};
  const slug = comp.category.slug;
  const out: string[] = [];

  if (slug === "processor") {
    if (s.cores) out.push(`${String(s.cores)} Cores`);
    if (s.boostClockGhz) out.push(`Up to ${String(s.boostClockGhz)} GHz`);
    else if (comp.socket) out.push(`${comp.socket} Platform`);
  } else if (slug === "motherboard") {
    if (comp.socket) out.push(`${comp.socket} Ready`);
    if (comp.ddrGeneration) out.push(`${comp.ddrGeneration} Memory`);
    else if (comp.formFactor) out.push(comp.formFactor);
  } else if (slug === "ram") {
    const cap = s.totalCapacityGb ?? comp.shortSpecSummary;
    if (cap) out.push(typeof cap === "number" ? `${cap} GB Memory` : String(cap));
    if (comp.ddrGeneration) out.push(comp.ddrGeneration);
  } else if (slug === "ssd" || slug === "hdd") {
    if (typeof s.capacityGb === "number") {
      out.push(
        s.capacityGb >= 960
          ? `${(s.capacityGb / 1000).toFixed(s.capacityGb % 1000 === 0 ? 0 : 1)} TB`
          : `${s.capacityGb} GB`,
      );
    }
    if (typeof s.interface === "string") {
      out.push(
        s.interface.includes("PCIe")
          ? "Fast NVMe SSD"
          : s.interface.includes("SATA")
            ? slug === "ssd"
              ? "SATA SSD"
              : "SATA Hard Disk"
            : s.interface,
      );
    }
  } else if (slug === "gpu") {
    if (s.vramGb) out.push(`${String(s.vramGb)} GB Graphics Memory`);
    if (s.chipset) out.push(String(s.chipset));
  } else if (slug === "psu") {
    if (comp.wattageRating) out.push(`${comp.wattageRating}W Safe Power`);
    if (s.efficiencyRating) out.push(String(s.efficiencyRating));
  } else if (slug === "cabinet") {
    if (s.maxGpuLengthMm) out.push(`Fits ${String(s.maxGpuLengthMm)}mm GPU`);
    if (comp.formFactor) out.push(`${comp.formFactor} Case`);
  } else if (slug === "cpu-cooler") {
    if (s.coolerType) {
      out.push(
        s.coolerType === "AIO" ? `${String(s.radiatorSizeMm ?? 240)}mm Liquid` : "Quiet Air Cooler",
      );
    }
  } else if (comp.shortSpecSummary) {
    out.push(comp.shortSpecSummary);
  }

  return Array.from(new Set(out.filter(Boolean))).slice(0, 2);
}

function getStepIndexForCategory(slug: string): number {
  if (slug === "processor" || slug === "motherboard" || slug === "ram") return 1;
  if (slug === "gpu") return 2;
  if (slug === "ssd" || slug === "hdd") return 3;
  return 4;
}

export function BuildNowWizard({
  buildName,
  onBuildNameChange,
  purpose,
  onPurposeChange,
  purposeNotes,
  onPurposeNotesChange,
  items,
  evaluation,
  selectedShop,
  approvedShops,
  initialAutofill,
  isCustomerAuthenticated,
  onSelectComponent,
  onReplaceAllItems,
  onRemoveComponent,
  onRemoveComponents,
  onShopSlugChange,
  onStepChange,
  onSaveBuild,
}: BuildNowWizardProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [smartTier, setSmartTier] = useState<SmartBuildTier>("BALANCED");
  const [autoBuilding, setAutoBuilding] = useState(false);
  const [showOptionalNotes, setShowOptionalNotes] = useState(false);
  const [rigDrawerOpen, setRigDrawerOpen] = useState(false);

  // Sub-tabs inside compact steps 2 (CPU/RAM/Mobo), 4 (Primary/Secondary Storage), 5 (Case/Cooler/PSU/Peripherals)
  const [coreTab, setCoreTab] = useState<"processor" | "ram" | "motherboard">("processor");
  const [storageSlot, setStorageSlot] = useState<"primary" | "secondary">("primary");
  const [showSecondaryToggle, setShowSecondaryToggle] = useState(false);
  const [caseTab, setCaseTab] = useState<"cabinet" | "cpu-cooler" | "psu" | "peripherals">(
    "cabinet",
  );

  // Contact details (placed at Final Step to eliminate Step 1 friction)
  const [customer, setCustomer] = useState<WizardCustomerDetails>(() => ({
    fullName: initialAutofill?.fullName ?? "",
    email: initialAutofill?.email ?? "",
    phone: initialAutofill?.phone ?? "",
    location: initialAutofill?.city ?? "",
    timeline: null,
  }));
  const [contactError, setContactError] = useState<string | null>(null);
  const [purposeError, setPurposeError] = useState<string | null>(null);

  // Target shop selected at final step (all approved shops carry the full master catalogue)
  const [chosenShopSlug, setChosenShopSlug] = useState<string>(selectedShop?.slug ?? "");
  const [shopSelectionError, setShopSelectionError] = useState<string | null>(null);

  // Active category picker state
  const wizardTopRef = useRef<HTMLElement | null>(null);
  const brandCarouselRef = useRef<HTMLDivElement | null>(null);
  const [activePeripheralSlug, setActivePeripheralSlug] = useState<string>("monitor");
  const [selectedBrandKey, setSelectedBrandKey] = useState<string | null>(null);
  const [selectedRamTier, setSelectedRamTier] = useState<EngineCapacityTier | null>(null);
  const [primaryStorageType, setPrimaryStorageType] = useState<"ssd" | "hdd">("ssd");
  const [primaryStorageTier, setPrimaryStorageTier] = useState<EngineCapacityTier | null>("1TB");
  const [secondaryStorageType, setSecondaryStorageType] = useState<"ssd" | "hdd" | null>(null);
  const [secondaryStorageTier, setSecondaryStorageTier] = useState<EngineCapacityTier | null>(null);
  const [primaryStorageId, setPrimaryStorageId] = useState<string | null>(null);
  const [secondaryStorageId, setSecondaryStorageId] = useState<string | null>(null);
  const [stepSearch, setStepSearch] = useState("");
  const compatibleOnly = true;
  const [stepPage, setStepPage] = useState(1);
  const [showAllModels, setShowAllModels] = useState(false);
  const [expandedSpecsIds, setExpandedSpecsIds] = useState<Record<string, boolean>>({});
  const [stepLoading, setStepLoading] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [stepData, setStepData] = useState<WizardStepPicksResponseDto | null>(null);
  const [loadedFetchKey, setLoadedFetchKey] = useState<string | null>(null);

  // Single-Action Send-to-Shop State
  const [sendingToShop, setSendingToShop] = useState(false);
  const [sentConfirmation, setSentConfirmation] = useState<{
    shopName: string;
    referenceCode: string;
    hasPdfLink: boolean;
  } | null>(null);
  const [reportRef] = useState(
    () =>
      `BMR-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`,
  );

  const currentStep = WIZARD_STEPS[stepIndex]!;
  const selectedCpu =
    items.find((i) => i.component.category.slug === "processor")?.component ?? null;
  const selectedMobo =
    items.find((i) => i.component.category.slug === "motherboard")?.component ?? null;
  const selectedRam = items.find((i) => i.component.category.slug === "ram")?.component ?? null;
  const selectedGpu = items.find((i) => i.component.category.slug === "gpu")?.component ?? null;
  const selectedPsu = items.find((i) => i.component.category.slug === "psu")?.component ?? null;
  const selectedCase =
    items.find((i) => i.component.category.slug === "cabinet")?.component ?? null;
  const hasBlockingConflict = evaluation.errors.length > 0;

  const conflictingPartIds = useMemo(() => {
    const ids = new Set<string>();
    for (const finding of evaluation.incompatibleFindings) {
      for (const comp of finding.componentsInvolved) {
        if (comp.id !== selectedCpu?.id) {
          ids.add(comp.id);
        }
      }
    }
    return Array.from(ids);
  }, [evaluation.incompatibleFindings, selectedCpu?.id]);

  function handleClearConflictingParts() {
    if (conflictingPartIds.length === 0) return;
    if (onRemoveComponents) {
      onRemoveComponents(conflictingPartIds);
    } else {
      conflictingPartIds.forEach((id) => onRemoveComponent(id));
    }
    toast.success("Cleared conflicting hardware. Pick matching parts below.");
  }

  useEffect(() => {
    onStepChange?.({ stepIndex, stepKind: currentStep.kind });
  }, [currentStep.kind, onStepChange, stepIndex]);

  const isStorageStep = currentStep.kind === "storage";
  const isPrimaryStorage = isStorageStep && storageSlot === "primary";
  const isSecondaryStorage = isStorageStep && storageSlot === "secondary";

  const activeCategorySlug: string | null =
    currentStep.kind === "core"
      ? coreTab
      : currentStep.kind === "category"
        ? currentStep.categorySlug!
        : isPrimaryStorage
          ? primaryStorageTier || stepSearch.trim()
            ? primaryStorageType
            : null
          : isSecondaryStorage
            ? secondaryStorageType && (secondaryStorageTier || stepSearch.trim())
              ? secondaryStorageType
              : null
            : currentStep.kind === "case-power"
              ? caseTab === "peripherals"
                ? activePeripheralSlug
                : caseTab
              : null;

  const activeCapacityTier: EngineCapacityTier | null =
    activeCategorySlug === "ram"
      ? selectedRamTier
      : isPrimaryStorage
        ? primaryStorageTier
        : isSecondaryStorage
          ? secondaryStorageTier
          : null;

  const activeHddSmallTierConflict = Boolean(
    isStorageStep &&
    (isPrimaryStorage ? primaryStorageType : secondaryStorageType) === "hdd" &&
    (activeCapacityTier === "256GB" || activeCapacityTier === "512GB"),
  );

  const activeShopOption = useMemo(() => {
    if (selectedShop && (!chosenShopSlug || chosenShopSlug === selectedShop.slug)) {
      return {
        id: selectedShop.id,
        slug: selectedShop.slug,
        name: selectedShop.name,
        city: selectedShop.city,
        state: selectedShop.state,
        contactPhone: selectedShop.contactPhone,
        contactEmail: selectedShop.contactEmail,
        whatsappDisplay: selectedShop.whatsappNumber,
        whatsappDigits: selectedShop.whatsappNumber.replace(/[^\d]/g, ""),
      };
    }
    return approvedShops.find((s) => s.slug === chosenShopSlug) ?? null;
  }, [approvedShops, chosenShopSlug, selectedShop]);

  const selectedIdsSignature = items.map((i) => `${i.component.id}:${i.quantity}`).join(",");

  const requireBrandGate = Boolean(activeCategorySlug === "processor");
  const requireRamGate = Boolean(activeCategorySlug === "ram");

  const currentFetchKey =
    activeCategorySlug &&
    !activeHddSmallTierConflict &&
    !(requireRamGate && !activeCapacityTier && !stepSearch.trim())
      ? `${activeCategorySlug}|${selectedBrandKey ?? ""}|${activeCapacityTier ?? ""}|${stepSearch.trim()}|${compatibleOnly ? 1 : 0}|${stepPage}|${activeShopOption?.slug ?? ""}`
      : null;

  function scrollWizardToTop() {
    if (typeof window === "undefined") return;
    window.requestAnimationFrame(() => {
      wizardTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function resetCategoryQueryState() {
    setSelectedBrandKey(null);
    setStepSearch("");
    setStepPage(1);
    setShowAllModels(false);
    setStepData(null);
    setLoadedFetchKey(null);
    setStepError(null);
    brandCarouselRef.current?.scrollTo({ left: 0 });
  }

  function goToStep(nextIndex: number) {
    const clamped = Math.max(0, Math.min(WIZARD_STEPS.length - 1, nextIndex));
    setStepIndex(clamped);
    setRigDrawerOpen(false);
    resetCategoryQueryState();
    scrollWizardToTop();
  }

  function selectCoreTab(tab: "processor" | "ram" | "motherboard") {
    setCoreTab(tab);
    resetCategoryQueryState();
  }

  function selectCaseTab(tab: "cabinet" | "cpu-cooler" | "psu" | "peripherals") {
    setCaseTab(tab);
    resetCategoryQueryState();
  }

  function selectPeripheralTab(slug: string) {
    setActivePeripheralSlug(slug);
    resetCategoryQueryState();
  }

  // Sync active selections for seamless /visualizer 3D preview
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (items.length === 0) {
        window.sessionStorage.removeItem("buildmyrig_wizard_3d_preview");
        return;
      }
      window.sessionStorage.setItem(
        "buildmyrig_wizard_3d_preview",
        JSON.stringify({
          buildName: buildName.trim() || "Custom PC Configuration",
          purpose,
          items,
          savedAt: Date.now(),
        }),
      );
    } catch {
      // Ignore storage quota restrictions
    }
  }, [items, buildName, purpose]);

  // Fetch brands, Top 3 picks, and paginated items for the active hardware view
  useEffect(() => {
    if (!currentFetchKey || !activeCategorySlug) {
      return;
    }

    const controller = new AbortController();
    const requestKey = currentFetchKey;

    const timer = window.setTimeout(async () => {
      setStepLoading(true);
      setStepError(null);
      try {
        const res = await fetch("/api/v1/builder/step-picks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            categorySlug: activeCategorySlug,
            brand: selectedBrandKey,
            capacityTier: activeCapacityTier,
            q: stepSearch,
            purpose,
            shopSlug: activeShopOption?.slug || null,
            selectedItems: items.map((i) => ({
              componentId: i.component.id,
              quantity: i.quantity,
            })),
            compatibleOnly,
            page: stepPage,
            pageSize: 9,
          }),
        });
        const json = (await res.json()) as {
          ok: boolean;
          data?: WizardStepPicksResponseDto;
          error?: { message?: string };
        };
        if (controller.signal.aborted) return;
        if (!res.ok || !json.ok || !json.data) {
          setStepError(json.error?.message ?? "Unable to load hardware choices.");
          return;
        }
        setStepData(json.data);
        setLoadedFetchKey(requestKey);
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setStepError("Network error loading components.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setStepLoading(false);
        }
      }
    }, 100);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFetchKey, purpose, selectedIdsSignature]);

  // Helper: quietly auto-match Motherboard after CPU pick, or safe PSU before Final Step
  async function autoMatchDependentPart(
    categorySlug: "motherboard" | "psu",
    currentBuild: BuilderSelectedSlotItem[],
  ) {
    try {
      const res = await fetch("/api/v1/builder/step-picks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categorySlug,
          purpose,
          shopSlug: activeShopOption?.slug || null,
          selectedItems: currentBuild.map((i) => ({
            componentId: i.component.id,
            quantity: i.quantity,
          })),
          compatibleOnly: true,
          page: 1,
          pageSize: 3,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        data?: WizardStepPicksResponseDto;
      } | null;
      const topPick = json?.ok ? json.data?.topRecommendations?.[0]?.component : null;
      if (topPick) {
        onSelectComponent(topPick);
        toast.info(
          categorySlug === "motherboard"
            ? `Auto-matched Motherboard: ${topPick.brand} ${topPick.modelName}`
            : `Auto-matched safe Power Supply: ${topPick.brand} ${topPick.modelName}`,
        );
      }
    } catch {
      // Non-blocking best-effort helper
    }
  }

  // 1-Click Smart Auto-Build (Step 1)
  async function handleSmartAutoBuild(jumpToSummaryAfter = false) {
    const targetPurpose = purpose ?? "GAMING";
    if (!purpose) {
      onPurposeChange(targetPurpose);
    }
    setPurposeError(null);
    setAutoBuilding(true);
    try {
      const res = await fetch("/api/v1/builder/auto-build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purpose: targetPurpose,
          tier: smartTier,
          shopSlug: activeShopOption?.slug || null,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: { message?: string };
        data?: SmartAutoBuildResponseDto;
      } | null;

      if (!res.ok || !json?.ok || !json.data) {
        toast.error(json?.error?.message ?? "Unable to assemble auto-build right now.");
        return;
      }

      const nextItems: BuilderSelectedSlotItem[] = json.data.items.map((comp) => ({
        component: comp,
        quantity: 1,
      }));
      if (nextItems.length === 0) {
        toast.error("No components available to auto-build yet. Try customizing step by step.");
        return;
      }

      if (onReplaceAllItems) {
        onReplaceAllItems(nextItems, json.data.buildName);
      } else {
        nextItems.forEach((entry) => onSelectComponent(entry.component));
      }

      toast.success(`Built your ${json.data.buildName} (${nextItems.length} compatible parts)!`);
      if (jumpToSummaryAfter) {
        goToStep(WIZARD_STEPS.length - 1);
      }
    } catch {
      toast.error("Network error while creating your Smart Auto-Build.");
    } finally {
      setAutoBuilding(false);
    }
  }

  const progressPercent = Math.round(((stepIndex + 1) / WIZARD_STEPS.length) * 100);

  async function validateStepAndAdvance() {
    if (currentStep.kind === "purpose" && !purpose) {
      setPurposeError("Please select what you will use this PC for.");
      scrollWizardToTop();
      return;
    }
    setPurposeError(null);

    // Before entering Step 6 (summary), auto-match a safe Power Supply if CPU is selected & PSU missing
    if (currentStep.kind === "case-power" && selectedCpu && !selectedPsu) {
      await autoMatchDependentPart("psu", items);
    }

    goToStep(stepIndex + 1);
  }

  function handleSelectComponentForStep(
    comp: PublicComponentDto,
    advanceAfter: boolean,
    compatibilityOutcome?: "COMPATIBLE" | "NEEDS_REVIEW" | "INCOMPATIBLE",
  ) {
    if (compatibilityOutcome === "INCOMPATIBLE") {
      toast.error(
        `${comp.brand} ${comp.modelName} is incompatible with your current configuration.`,
      );
      return;
    }

    const profile = getBrandVisualProfile(comp.brand);
    if (isPrimaryStorage) {
      const replaceTarget =
        primaryStorageId && items.some((i) => i.component.id === primaryStorageId)
          ? primaryStorageId
          : null;
      setPrimaryStorageId(comp.id);
      onSelectComponent(comp, replaceTarget);
    } else if (isSecondaryStorage) {
      const replaceTarget =
        secondaryStorageId && items.some((i) => i.component.id === secondaryStorageId)
          ? secondaryStorageId
          : null;
      setSecondaryStorageId(comp.id);
      onSelectComponent(comp, replaceTarget);
    } else if (activeCategorySlug === "ram") {
      onSelectComponent(comp, selectedRam?.id ?? null);
    } else {
      onSelectComponent(comp);
    }

    toast.success(`${profile.displayName} ${comp.modelName} selected.`);

    // If user just selected a Processor and has no Motherboard (or an incompatible one), auto-match one
    if (comp.category.slug === "processor") {
      const simulatedWithCpu = [
        ...items.filter((i) => i.component.category.slug !== "processor"),
        { component: comp, quantity: 1 },
      ];
      const needsMoboMatch =
        !selectedMobo ||
        (selectedMobo.socket && comp.socket && selectedMobo.socket !== comp.socket);
      if (needsMoboMatch) {
        void autoMatchDependentPart("motherboard", simulatedWithCpu);
      }
      if (advanceAfter) {
        // Inside Step 2, moving after CPU pick smoothly switches to RAM tab if RAM isn't picked yet!
        if (!selectedRam) {
          selectCoreTab("ram");
          scrollWizardToTop();
          return;
        }
      }
    }

    if (
      advanceAfter &&
      activeCategorySlug === "ram" &&
      currentStep.kind === "core" &&
      stepIndex < WIZARD_STEPS.length - 1
    ) {
      goToStep(stepIndex + 1);
      return;
    }

    if (
      advanceAfter &&
      currentStep.kind !== "case-power" &&
      currentStep.kind !== "core" &&
      stepIndex < WIZARD_STEPS.length - 1
    ) {
      goToStep(stepIndex + 1);
    } else if (advanceAfter && currentStep.kind === "case-power" && caseTab === "cabinet") {
      // On Case & Extras, after picking Cabinet smoothly advance to Step 6 (auto-matching PSU if needed)
      void validateStepAndAdvance();
    }
  }

  function handleBack() {
    setContactError(null);
    setPurposeError(null);
    goToStep(stepIndex - 1);
  }

  const storageDriveItems = useMemo(
    () =>
      items.filter(
        (i) => i.component.category.slug === "ssd" || i.component.category.slug === "hdd",
      ),
    [items],
  );
  const primaryStorageItem =
    (primaryStorageId
      ? storageDriveItems.find((i) => i.component.id === primaryStorageId)
      : null) ??
    storageDriveItems[0] ??
    null;
  const secondaryStorageItem =
    (secondaryStorageId
      ? storageDriveItems.find((i) => i.component.id === secondaryStorageId)
      : null) ??
    (primaryStorageItem
      ? (storageDriveItems.find((i) => i.component.id !== primaryStorageItem.component.id) ?? null)
      : null);

  const activeStepSelectedItems = useMemo(() => {
    if (isPrimaryStorage) return primaryStorageItem ? [primaryStorageItem] : [];
    if (isSecondaryStorage) return secondaryStorageItem ? [secondaryStorageItem] : [];
    if (!activeCategorySlug) return [];
    return items.filter((i) => i.component.category.slug === activeCategorySlug);
  }, [
    activeCategorySlug,
    isPrimaryStorage,
    isSecondaryStorage,
    items,
    primaryStorageItem,
    secondaryStorageItem,
  ]);

  const currentPdfPayload = useMemo(
    () => ({
      buildName: buildName.trim() || "BuildMyRig Custom PC",
      purpose,
      purposeNotes: purposeNotes.trim() || null,
      shopSlug: activeShopOption?.slug || null,
      referenceCode: reportRef,
      customer: {
        fullName: customer.fullName.trim(),
        email: customer.email.trim(),
        phone: customer.phone.trim(),
        location: customer.location.trim() || null,
        timeline: null,
        notes: purposeNotes.trim() || null,
      },
      items: items.map((i) => ({
        componentId: i.component.id,
        quantity: i.quantity,
      })),
    }),
    [activeShopOption?.slug, buildName, customer, items, purpose, purposeNotes, reportRef],
  );

  function handleSelectFinalShop(slug: string) {
    setChosenShopSlug(slug);
    setShopSelectionError(null);
    setSentConfirmation(null);
    onShopSlugChange?.(slug);
    if (slug) {
      void fetch("/api/v1/shop-selection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopSlug: slug }),
      }).catch(() => undefined);
    }
  }

  async function handleSendToShop() {
    if (sendingToShop) return;
    if (items.length === 0) {
      toast.error("Select at least one component or run Auto-Build first.");
      return;
    }
    if (hasBlockingConflict) {
      toast.error("Resolve the hardware compatibility conflict before sending to a shop.");
      return;
    }
    if (customer.fullName.trim().length < 2) {
      const msg = "Please enter your Full Name (at least 2 characters).";
      setContactError(msg);
      toast.error(msg);
      return;
    }
    if (!/^[+\d\s()-]{7,24}$/.test(customer.phone.trim())) {
      const msg = "Please enter a valid Phone / WhatsApp number.";
      setContactError(msg);
      toast.error(msg);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim())) {
      const msg = "Please enter a valid Email ID.";
      setContactError(msg);
      toast.error(msg);
      return;
    }
    setContactError(null);

    if (approvedShops.length === 0) {
      toast.error("No approved local shops are active right now.");
      return;
    }
    if (!activeShopOption) {
      const msg = "Please select an approved local shop below before sending.";
      setShopSelectionError(msg);
      toast.error(msg);
      return;
    }
    if (!activeShopOption.whatsappDigits) {
      const msg = "This shop has not published a verified WhatsApp number yet.";
      setShopSelectionError(msg);
      toast.error(msg);
      return;
    }

    // Reserve target tab synchronously inside click gesture to avoid browser popup blockers
    const waWindow = typeof window !== "undefined" ? window.open("", "_blank") : null;
    if (waWindow) {
      waWindow.opener = null;
    }

    setSendingToShop(true);
    setShopSelectionError(null);
    try {
      const res = await fetch("/api/v1/builder/send-to-shop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(currentPdfPayload),
      });

      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: { message?: string };
        data?: {
          referenceCode: string;
          fileName: string;
          pdfReportUrl: string | null;
          shopName: string;
          whatsAppUrl: string;
        };
      } | null;

      if (!res.ok || !json?.ok || !json.data?.whatsAppUrl) {
        waWindow?.close();
        toast.error(json?.error?.message ?? "Failed to generate PDF report and open WhatsApp.");
        return;
      }

      const payload = json.data;
      setSentConfirmation({
        shopName: payload.shopName,
        referenceCode: payload.referenceCode,
        hasPdfLink: Boolean(payload.pdfReportUrl),
      });

      if (isCustomerAuthenticated && onSaveBuild && activeShopOption.slug) {
        void onSaveBuild(activeShopOption.slug);
      }

      if (waWindow && !waWindow.closed) {
        waWindow.location.href = payload.whatsAppUrl;
      } else {
        window.location.assign(payload.whatsAppUrl);
      }

      toast.success(
        payload.pdfReportUrl
          ? `Branded PDF report ready & sent to ${payload.shopName} on WhatsApp!`
          : `Opening WhatsApp chat for ${payload.shopName}.`,
      );
    } catch {
      waWindow?.close();
      toast.error("Network error while preparing your PDF report for WhatsApp.");
    } finally {
      setSendingToShop(false);
    }
  }

  const showBrandGateOnStep = Boolean(requireBrandGate && !selectedBrandKey && !stepSearch.trim());
  const showRamSizeGate = Boolean(requireRamGate && !selectedRamTier && !stepSearch.trim());

  const isMatchingCategory = Boolean(
    activeCategorySlug && stepData?.categorySlug === activeCategorySlug,
  );
  const isFreshStepItems = Boolean(
    isMatchingCategory && currentFetchKey && loadedFetchKey === currentFetchKey,
  );
  const isPendingStepItems = Boolean(currentFetchKey && !isFreshStepItems && !stepError);

  const brandList = isMatchingCategory ? (stepData?.brands ?? []) : [];
  const topRecs = isFreshStepItems ? (stepData?.topRecommendations ?? []) : [];
  const listItems = isFreshStepItems ? (stepData?.items ?? []) : [];

  function scrollBrandsBy(direction: -1 | 1) {
    const el = brandCarouselRef.current;
    if (!el) return;
    const stepDistance = Math.max(240, Math.round(el.clientWidth * 0.75));
    el.scrollBy({ left: direction * stepDistance, behavior: "smooth" });
  }

  function renderCandidateCard(
    entry: WizardStepCandidateItem,
    rankBadge?: { label: string; highlight?: boolean },
  ) {
    const comp = entry.component;
    const isSelected = items.some((i) => i.component.id === comp.id);
    const profile = getBrandVisualProfile(comp.brand);
    const highlights = getBeginnerHighlights(comp);
    const specsExpanded = Boolean(expandedSpecsIds[comp.id]);

    return (
      <div
        key={comp.id}
        className={cn(
          "flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-[border-color,background-color,box-shadow]",
          isSelected
            ? "border-ember-bright bg-obsidian-surface shadow-[0_0_0_1px_#ff6a3d]"
            : rankBadge?.highlight
              ? "border-ember/50 bg-obsidian-panel hover:border-ember-bright"
              : "border-white/12 bg-obsidian-panel/90 hover:border-white/30",
        )}
      >
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {rankBadge ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-ember px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {rankBadge.label}
                </span>
              ) : null}
              <span
                className="inline-flex items-center gap-1 rounded-full border border-white/15 px-2 py-0.5 text-[11px] font-medium text-frost-muted"
                style={{ borderColor: `${profile.accentHex}55` }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: profile.accentHex }}
                />
                {profile.displayName}
              </span>
            </div>

            <Badge
              variant={
                entry.compatibilityOutcome === "COMPATIBLE"
                  ? "success"
                  : entry.compatibilityOutcome === "INCOMPATIBLE"
                    ? "error"
                    : "warning"
              }
            >
              {entry.compatibilityOutcome === "COMPATIBLE"
                ? "Fits Build"
                : entry.compatibilityOutcome === "INCOMPATIBLE"
                  ? "Incompatible"
                  : "Check Fit"}
            </Badge>
          </div>

          <div className="flex items-start gap-2.5">
            <ComponentVisualMedia
              brand={comp.brand}
              categorySlug={comp.category.slug}
              modelName={comp.modelName}
              primaryImageUrl={comp.primaryImageUrl}
              size="sm"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <h4 className="font-display text-sm font-semibold leading-snug text-frost break-words">
                {comp.modelName}
              </h4>
              {highlights.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {highlights.map((hl) => (
                    <span
                      key={hl}
                      className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] text-frost-muted"
                    >
                      {hl}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {comp.shortSpecSummary ? (
            <div>
              <button
                type="button"
                onClick={() =>
                  setExpandedSpecsIds((prev) => ({ ...prev, [comp.id]: !prev[comp.id] }))
                }
                className="inline-flex items-center gap-1 text-[11px] text-frost-subtle hover:text-frost-muted"
              >
                <span>{specsExpanded ? "Hide details" : "Details"}</span>
                {specsExpanded ? (
                  <ChevronUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
              {specsExpanded ? (
                <p className="mt-1 rounded-lg border border-white/10 bg-obsidian px-2.5 py-1.5 text-[11px] text-frost-muted">
                  {comp.shortSpecSummary}
                </p>
              ) : null}
            </div>
          ) : null}

          {entry.compatibilityOutcome === "INCOMPATIBLE" ? (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] leading-snug text-red-200">
              {entry.compatibilityNote}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
          {entry.availabilityStatus === "AVAILABLE" || entry.availabilityStatus === "LIMITED" ? (
            <span className="text-[11px] font-medium text-emerald-300">
              {entry.availabilityStatus === "AVAILABLE" ? "In Stock" : "Limited Stock"}
            </span>
          ) : (
            <span className="text-[11px] text-frost-muted">Verified</span>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            {isSelected ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onRemoveComponent(comp.id)}
                className="min-h-10 rounded-full border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Picked</span>
              </Button>
            ) : entry.compatibilityOutcome === "INCOMPATIBLE" ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled
                className="min-h-10 rounded-full border-red-500/40 bg-red-500/10 px-3 text-xs font-medium text-red-300 opacity-90"
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Incompatible</span>
              </Button>
            ) : currentStep.kind === "case-power" && caseTab === "peripherals" ? (
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  handleSelectComponentForStep(comp, false, entry.compatibilityOutcome)
                }
                className="bmr-cta-glow min-h-10 rounded-full bg-ember px-4 text-xs font-semibold text-white hover:bg-ember-hover"
              >
                <span>Add Part</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => handleSelectComponentForStep(comp, true, entry.compatibilityOutcome)}
                className="bmr-cta-glow min-h-10 rounded-full bg-ember px-4 text-xs font-semibold text-white hover:bg-ember-hover"
              >
                <span>Select</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Live Illuminated Rig Status Strip (Minimal 5-dot visual indicator replacing bulky sidebar)
  const rigStatusPills = [
    { label: "CPU", filled: Boolean(selectedCpu), step: 1, tab: "processor" as const },
    { label: "RAM", filled: Boolean(selectedRam), step: 1, tab: "ram" as const },
    { label: "GPU", filled: Boolean(selectedGpu), step: 2, tab: null },
    { label: "SSD", filled: Boolean(primaryStorageItem), step: 3, tab: null },
    { label: "Case", filled: Boolean(selectedCase), step: 4, tab: "cabinet" as const },
  ];

  const nextStepShortLabel =
    stepIndex < WIZARD_STEPS.length - 1 ? WIZARD_STEPS[stepIndex + 1]!.shortLabel : null;

  return (
    <section
      ref={wizardTopRef}
      aria-label="Guided Build Now Configurator"
      className="scroll-mt-20 relative rounded-3xl border border-white/12 bg-obsidian text-frost shadow-2xl"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
      >
        <div className="nk-halftone-fade absolute inset-0 opacity-45" />
        <div className="bmr-hero-glow-top absolute -top-24 right-[-10%] h-[360px] w-[360px] rounded-full blur-2xl" />
      </div>

      {/* Minimal Top Progress Header + Live Visual Rig Status Strip */}
      <div className="relative z-10 rounded-t-3xl border-b border-white/10 bg-obsidian-black/75 px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-ember-soft">
              <span className="inline-block h-2 w-2 rounded-full bg-ember-bright" />
              <span>
                Step {stepIndex + 1} of {WIZARD_STEPS.length} · {currentStep.shortLabel}
              </span>
            </div>
            <h1 className="font-display text-xl font-semibold tracking-tight text-frost sm:text-2xl">
              {currentStep.questionTitle}
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-frost-muted sm:text-sm">
              {currentStep.questionSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
            {rigStatusPills.map((pill) => (
              <button
                key={pill.label}
                type="button"
                onClick={() => {
                  if (pill.step === 1 && (pill.tab === "processor" || pill.tab === "ram")) {
                    setCoreTab(pill.tab);
                  } else if (pill.step === 4 && pill.tab === "cabinet") {
                    setCaseTab(pill.tab);
                  }
                  goToStep(pill.step);
                }}
                title={`Jump to ${pill.label}`}
                className={cn(
                  "inline-flex min-h-9 items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[11px] transition-colors",
                  pill.filled
                    ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-200"
                    : stepIndex === pill.step
                      ? "border-ember-bright bg-ember/20 text-frost"
                      : "border-white/15 bg-white/[0.04] text-frost-subtle hover:text-frost",
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    pill.filled ? "bg-emerald-400" : "bg-white/30",
                  )}
                />
                <span>{pill.label}</span>
              </button>
            ))}

            {items.length > 0 ? (
              <button
                type="button"
                onClick={() => setRigDrawerOpen((v) => !v)}
                aria-expanded={rigDrawerOpen}
                className="inline-flex min-h-9 items-center gap-1 rounded-full border border-ember/45 bg-ember/15 px-3 py-1 font-mono text-[11px] font-semibold text-ember-soft hover:bg-ember/25"
              >
                <span>My Rig ({items.length})</span>
                {rigDrawerOpen ? (
                  <ChevronUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
            ) : null}
          </div>
        </div>

        {/* Clean Progress Bar */}
        <div
          role="progressbar"
          aria-label="Build questionnaire progress"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-ember to-ember-bright transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Expandable Compact Rig Drawer (only visible when toggled) */}
        {rigDrawerOpen && items.length > 0 ? (
          <div className="mt-3 space-y-2 rounded-2xl border border-white/12 bg-obsidian-panel/95 p-3">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] uppercase tracking-wider text-ember-soft">
                Current Build ({items.length} parts)
              </p>
              <button
                type="button"
                onClick={() => goToStep(WIZARD_STEPS.length - 1)}
                className="text-xs font-semibold text-ember-soft hover:underline"
              >
                Jump to Send to Shop →
              </button>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((entry) => (
                <div
                  key={entry.component.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-obsidian px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-ember-soft">
                      {entry.component.category.name}
                    </p>
                    <p className="truncate font-medium text-frost">
                      {entry.component.brand} {entry.component.modelName}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${entry.component.modelName}`}
                    onClick={() => onRemoveComponent(entry.component.id)}
                    className="shrink-0 rounded-lg p-1.5 text-frost-subtle hover:bg-white/10 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* Main Focused Step Body */}
      <div className="relative z-10 p-4 pb-6 sm:p-6">
        {/* STEP 1: PURPOSE + LEVEL + 1-CLICK SMART AUTO-BUILD */}
        {currentStep.kind === "purpose" ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {PC_BUILD_PURPOSES.map((pKey, idx) => {
                const meta = PURPOSE_META[pKey];
                const Icon = meta.icon;
                const active = purpose === pKey;
                return (
                  <button
                    key={pKey}
                    type="button"
                    onClick={() => {
                      onPurposeChange(pKey);
                      setPurposeError(null);
                    }}
                    aria-pressed={active}
                    className={cn(
                      "flex flex-col justify-between gap-2.5 rounded-2xl border p-4 text-left transition-[border-color,background-color,box-shadow]",
                      active
                        ? "border-ember-bright bg-obsidian-surface shadow-[0_0_0_1px_#ff6a3d]"
                        : "border-white/12 bg-obsidian-panel/90 hover:border-white/30",
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-ember-soft">0{idx + 1}</span>
                      <span
                        className={cn(
                          "flex h-9 w-9 items-center justify-center rounded-xl border",
                          active
                            ? "border-ember-bright bg-ember text-white"
                            : "border-white/15 bg-white/[0.05] text-ember-bright",
                        )}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>
                    <div className="space-y-1">
                      <p className="font-display text-sm font-semibold text-frost">
                        {PC_BUILD_PURPOSE_LABELS[pKey]}
                      </p>
                      <p className="text-[11px] font-medium text-ember-soft">{meta.badge}</p>
                      <p className="text-xs leading-snug text-frost-muted">{meta.detail}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* 1-Click Smart Auto-Build Card */}
            <div className="rounded-2xl border border-ember/45 bg-obsidian-surface/95 p-4 sm:p-5 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-ember/20 px-2.5 py-0.5 text-[11px] font-semibold text-ember-soft">
                    <Wand2 className="h-3 w-3" aria-hidden="true" />
                    Fast Beginner Mode
                  </span>
                  <h2 className="font-display text-base font-semibold text-frost sm:text-lg">
                    1-Click Smart Auto-Build
                  </h2>
                  <p className="text-xs text-frost-muted">
                    Pick your level below and let BuildMyRig assemble a 100% compatible rig in one
                    tap—you can still swap any part afterward.
                  </p>
                </div>

                <Button
                  type="button"
                  disabled={autoBuilding}
                  onClick={() => void handleSmartAutoBuild(false)}
                  className="bmr-cta-glow min-h-12 shrink-0 gap-2 rounded-xl bg-ember px-5 text-sm font-semibold text-white hover:bg-ember-hover"
                >
                  <Wand2 className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {autoBuilding
                      ? "Assembling Compatible Rig…"
                      : `Auto-Build ${purpose ? PC_BUILD_PURPOSE_LABELS[purpose] : "My PC"}`}
                  </span>
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {SMART_TIERS.map((t) => {
                  const active = smartTier === t.tier;
                  return (
                    <button
                      key={t.tier}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSmartTier(t.tier)}
                      className={cn(
                        "flex flex-col gap-1 rounded-xl border p-3 text-left transition-colors",
                        active
                          ? "border-ember-bright bg-obsidian text-frost shadow-[0_0_0_1px_#ff6a3d]"
                          : "border-white/12 bg-obsidian-panel text-frost-muted hover:border-white/30 hover:text-frost",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-semibold text-frost">
                          {t.label}
                        </span>
                        {t.badge ? (
                          <span className="rounded-full bg-ember px-2 py-0.5 text-[10px] font-semibold text-white">
                            {t.badge}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[11px] leading-snug text-frost-muted">{t.hint}</p>
                    </button>
                  );
                })}
              </div>

              {items.length >= 4 ? (
                <div className="flex flex-col gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/12 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2 text-xs text-emerald-100">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-emerald-300"
                      aria-hidden="true"
                    />
                    <span>
                      <strong>{buildName || "Your PC Rig"}</strong> is ready with{" "}
                      <strong>{items.length} compatible parts</strong>.
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => goToStep(WIZARD_STEPS.length - 1)}
                      className="min-h-9 rounded-full bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      <span>Review &amp; Send to Shop</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Optional Build Name & Notes (Collapsed by default to keep Step 1 minimal) */}
            <div>
              <button
                type="button"
                onClick={() => setShowOptionalNotes((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-frost-muted hover:text-frost"
              >
                <span>
                  {showOptionalNotes
                    ? "Hide build name & software notes"
                    : "Add custom build name or specific apps (optional)"}
                </span>
                {showOptionalNotes ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              {showOptionalNotes ? (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="wizard-build-name"
                      className="text-xs font-medium text-frost-muted"
                    >
                      Custom Build Name
                    </label>
                    <Input
                      id="wizard-build-name"
                      value={buildName}
                      onChange={(e) => onBuildNameChange(e.target.value)}
                      placeholder="e.g. Studio Ryzen 4K Editing Rig"
                      className="border-white/15 bg-obsidian-panel text-frost placeholder:text-frost-subtle"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="wizard-purpose-notes"
                      className="text-xs font-medium text-frost-muted"
                    >
                      Apps, Games or Notes (Optional)
                    </label>
                    <Input
                      id="wizard-purpose-notes"
                      value={purposeNotes}
                      onChange={(e) => onPurposeNotesChange(e.target.value)}
                      placeholder="e.g. Valorant 240Hz, Blender Cycles, DaVinci Resolve"
                      className="border-white/15 bg-obsidian-panel text-frost placeholder:text-frost-subtle"
                    />
                  </div>
                </div>
              ) : null}
            </div>

            {purposeError ? (
              <p
                role="alert"
                className="rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs font-medium text-red-200"
              >
                {purposeError}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* STEPS 2–5: HARDWARE SELECTION WITH CLEAN SUB-TABS & HORIZONTAL BRAND SWIPE */}
        {currentStep.kind !== "purpose" && currentStep.kind !== "summary" ? (
          <div className="space-y-5">
            {/* Sub-Tabs for Compact Step 2 (CPU / RAM / Motherboard) */}
            {currentStep.kind === "core" ? (
              <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3.5">
                {[
                  {
                    id: "processor" as const,
                    label: "1. Processor (CPU)",
                    filled: Boolean(selectedCpu),
                  },
                  { id: "ram" as const, label: "2. Memory (RAM)", filled: Boolean(selectedRam) },
                  {
                    id: "motherboard" as const,
                    label: selectedMobo ? "Motherboard (Auto-Matched ✓)" : "3. Motherboard",
                    filled: Boolean(selectedMobo),
                  },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectCoreTab(t.id)}
                    className={cn(
                      "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                      coreTab === t.id
                        ? "border-ember-bright bg-ember text-white"
                        : t.filled
                          ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                          : "border-white/15 bg-obsidian-panel text-frost-muted hover:text-frost",
                    )}
                  >
                    <span>{t.label}</span>
                    {t.filled && coreTab !== t.id ? (
                      <Check className="h-3 w-3" aria-hidden="true" />
                    ) : null}
                  </button>
                ))}
              </div>
            ) : null}

            {/* Sub-Tabs for Compact Step 5 (PC Case / CPU Cooler / Power Supply / Monitor & Add-ons) */}
            {currentStep.kind === "case-power" ? (
              <div className="space-y-3 border-b border-white/10 pb-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    {
                      id: "cabinet" as const,
                      label: "PC Case (Cabinet)",
                      filled: Boolean(selectedCase),
                    },
                    {
                      id: "cpu-cooler" as const,
                      label: "CPU Cooler (Optional)",
                      filled: items.some((i) => i.component.category.slug === "cpu-cooler"),
                    },
                    {
                      id: "psu" as const,
                      label: selectedPsu ? "Power Supply (Matched ✓)" : "Power Supply (Auto)",
                      filled: Boolean(selectedPsu),
                    },
                    {
                      id: "peripherals" as const,
                      label: "Monitor & Add-ons",
                      filled: items.some((i) =>
                        PERIPHERAL_TABS.some((p) => p.slug === i.component.category.slug),
                      ),
                    },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => selectCaseTab(t.id)}
                      className={cn(
                        "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                        caseTab === t.id
                          ? "border-ember-bright bg-ember text-white"
                          : t.filled
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                            : "border-white/15 bg-obsidian-panel text-frost-muted hover:text-frost",
                      )}
                    >
                      <span>{t.label}</span>
                      {t.filled && caseTab !== t.id ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : null}
                    </button>
                  ))}
                </div>

                {caseTab === "peripherals" ? (
                  <div className="flex flex-wrap gap-1.5">
                    {PERIPHERAL_TABS.map((tab) => {
                      const hasPicked = items.some((i) => i.component.category.slug === tab.slug);
                      return (
                        <button
                          key={tab.slug}
                          type="button"
                          onClick={() => selectPeripheralTab(tab.slug)}
                          className={cn(
                            "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                            activePeripheralSlug === tab.slug
                              ? "border-ember-bright bg-white/15 text-frost"
                              : hasPicked
                                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                                : "border-white/12 bg-obsidian text-frost-muted hover:text-frost",
                          )}
                        >
                          <span>{tab.label}</span>
                          {hasPicked ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Live Matched Platform Pill (compact single line) */}
            {selectedCpu ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-100">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                  <span className="font-semibold text-emerald-200">Matched to:</span>
                  <span className="truncate font-medium text-frost">
                    {selectedCpu.brand} {selectedCpu.modelName}
                  </span>
                  {selectedMobo && activeCategorySlug !== "motherboard" ? (
                    <span className="truncate text-emerald-200/80">
                      · {selectedMobo.brand} {selectedMobo.modelName}
                    </span>
                  ) : null}
                </div>
                <span className="shrink-0 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
                  Compatible Only
                </span>
              </div>
            ) : activeCategorySlug !== "processor" ? (
              <div className="flex flex-col gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-100 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Tip: Pick your <strong>Processor</strong> first so every part is guaranteed
                  compatible.
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    selectCoreTab("processor");
                    goToStep(1);
                  }}
                  className="min-h-9 shrink-0 rounded-full border-amber-400/50 bg-obsidian text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
                >
                  Pick Processor
                </Button>
              </div>
            ) : null}

            {hasBlockingConflict ? (
              <div
                role="alert"
                className="flex flex-col gap-2.5 rounded-2xl border border-red-500/45 bg-red-500/15 p-3.5 text-xs text-red-100 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <p className="flex items-center gap-1.5 font-semibold text-red-200">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Incompatible Component Detected</span>
                  </p>
                  <ul className="list-disc space-y-0.5 pl-5 text-red-100/90">
                    {evaluation.errors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
                {conflictingPartIds.length > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleClearConflictingParts}
                    className="min-h-10 shrink-0 rounded-full border-red-400/60 bg-obsidian text-xs font-semibold text-red-200 hover:bg-red-500/20"
                  >
                    Clear Conflict
                  </Button>
                ) : null}
              </div>
            ) : null}

            {/* RAM SIZE SUB-QUESTION (inside Step 2 -> RAM tab) */}
            {activeCategorySlug === "ram" ? (
              <div className="space-y-3 rounded-2xl border border-white/12 bg-obsidian-panel/75 p-4">
                <div>
                  <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-ember-soft">
                    1. Pick Memory Size
                  </h3>
                  <p className="text-xs text-frost-muted">
                    Choose how much RAM you need—we&apos;ll show matching DDR brands right below.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {RAM_SIZE_OPTIONS.map((opt) => {
                    const active = selectedRamTier === opt.tier;
                    return (
                      <button
                        key={opt.tier}
                        type="button"
                        onClick={() => {
                          setSelectedRamTier(opt.tier);
                          setSelectedBrandKey(null);
                          setStepPage(1);
                          setShowAllModels(false);
                        }}
                        aria-pressed={active}
                        className={cn(
                          "flex flex-col justify-between gap-1.5 rounded-2xl border p-3.5 text-left transition-[border-color,background-color,box-shadow]",
                          active
                            ? "border-ember-bright bg-obsidian-surface shadow-[0_0_0_1px_#ff6a3d]"
                            : "border-white/15 bg-obsidian text-frost hover:border-ember-bright/60",
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-display text-lg font-bold text-frost">
                            {opt.label}
                          </span>
                          {opt.badge ? (
                            <span className="rounded-full bg-ember px-2 py-0.5 text-[10px] font-semibold text-white">
                              {opt.badge}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-[11px] leading-snug text-frost-muted">{opt.hint}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* STORAGE STEP (Primary + Optional inline 2nd Drive toggle inside Step 4) */}
            {isStorageStep ? (
              <div className="space-y-4 rounded-2xl border border-white/12 bg-obsidian-panel/75 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStorageSlot("primary");
                        resetCategoryQueryState();
                      }}
                      className={cn(
                        "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold",
                        storageSlot === "primary"
                          ? "border-ember-bright bg-ember text-white"
                          : "border-white/15 bg-obsidian text-frost-muted hover:text-frost",
                      )}
                    >
                      <span>Main Drive</span>
                      {primaryStorageItem ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                    </button>

                    {showSecondaryToggle || secondaryStorageItem ? (
                      <button
                        type="button"
                        onClick={() => {
                          setStorageSlot("secondary");
                          if (!secondaryStorageType) setSecondaryStorageType("hdd");
                          resetCategoryQueryState();
                        }}
                        className={cn(
                          "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold",
                          storageSlot === "secondary"
                            ? "border-ember-bright bg-ember text-white"
                            : "border-white/15 bg-obsidian text-frost-muted hover:text-frost",
                        )}
                      >
                        <span>2nd Drive (Optional)</span>
                        {secondaryStorageItem ? (
                          <Check className="h-3 w-3" aria-hidden="true" />
                        ) : null}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setShowSecondaryToggle(true);
                          setStorageSlot("secondary");
                          setSecondaryStorageType("hdd");
                          setSecondaryStorageTier("1TB");
                          resetCategoryQueryState();
                        }}
                        className="inline-flex min-h-9 items-center gap-1 rounded-full border border-dashed border-white/25 px-3.5 text-xs text-frost-muted hover:border-ember-bright hover:text-frost"
                      >
                        <span>+ Add 2nd Drive (Optional)</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Drive Type */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {STORAGE_TYPE_OPTIONS.map((opt) => {
                    const currentType = isPrimaryStorage
                      ? primaryStorageType
                      : secondaryStorageType;
                    const active = currentType === opt.type;
                    return (
                      <button
                        key={opt.type}
                        type="button"
                        onClick={() => {
                          if (isPrimaryStorage) setPrimaryStorageType(opt.type);
                          else setSecondaryStorageType(opt.type);
                          resetCategoryQueryState();
                        }}
                        aria-pressed={active}
                        className={cn(
                          "flex flex-col justify-between gap-1.5 rounded-2xl border p-3.5 text-left transition-[border-color,background-color,box-shadow]",
                          active
                            ? "border-ember-bright bg-obsidian-surface shadow-[0_0_0_1px_#ff6a3d]"
                            : "border-white/15 bg-obsidian text-frost hover:border-ember-bright/60",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 font-display text-base font-semibold text-frost">
                            <HardDrive className="h-4 w-4 text-ember-bright" aria-hidden="true" />
                            {opt.title}
                          </span>
                          {opt.badge ? (
                            <span className="rounded-full bg-ember px-2 py-0.5 text-[10px] font-semibold text-white">
                              {opt.badge}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs leading-snug text-frost-muted">{opt.hint}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Storage Size */}
                {isPrimaryStorage || secondaryStorageType ? (
                  <div className="space-y-2 border-t border-white/10 pt-3">
                    <h4 className="font-display text-xs font-semibold uppercase tracking-wider text-frost">
                      Choose Storage Size
                    </h4>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
                      {STORAGE_SIZE_OPTIONS.filter(
                        (opt) => !opt.secondaryOnly || isSecondaryStorage,
                      ).map((opt) => {
                        const activeType = isPrimaryStorage
                          ? primaryStorageType
                          : secondaryStorageType;
                        const activeTier = isPrimaryStorage
                          ? primaryStorageTier
                          : secondaryStorageTier;
                        const active = activeTier === opt.tier;
                        const displayHint =
                          activeType === "hdd" && opt.hddHint ? opt.hddHint : opt.hint;
                        return (
                          <button
                            key={opt.tier}
                            type="button"
                            onClick={() => {
                              if (isPrimaryStorage) setPrimaryStorageTier(opt.tier);
                              else setSecondaryStorageTier(opt.tier);
                              resetCategoryQueryState();
                            }}
                            aria-pressed={active}
                            className={cn(
                              "flex flex-col justify-between gap-1 rounded-2xl border p-3 text-left transition-[border-color,background-color,box-shadow]",
                              active
                                ? "border-ember-bright bg-obsidian-surface shadow-[0_0_0_1px_#ff6a3d]"
                                : "border-white/15 bg-obsidian text-frost hover:border-ember-bright/60",
                            )}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-display text-base font-bold text-frost">
                                {opt.label}
                              </span>
                              {opt.badge ? (
                                <span className="rounded-full bg-ember px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                  {opt.badge}
                                </span>
                              ) : null}
                            </div>
                            <p className="text-[11px] leading-snug text-frost-muted">
                              {displayHint}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Active Selection Banner */}
            {activeStepSelectedItems.length > 0 ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <ComponentVisualMedia
                    brand={activeStepSelectedItems[0]!.component.brand}
                    categorySlug={activeStepSelectedItems[0]!.component.category.slug}
                    modelName={activeStepSelectedItems[0]!.component.modelName}
                    primaryImageUrl={activeStepSelectedItems[0]!.component.primaryImageUrl}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-emerald-300">Selected</p>
                    <p className="truncate font-display text-sm font-semibold text-frost">
                      {activeStepSelectedItems[0]!.component.brand}{" "}
                      {activeStepSelectedItems[0]!.component.modelName}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-3 py-1 text-[11px] font-semibold text-emerald-200">
                  Picked ✓
                </span>
              </div>
            ) : null}

            {/* Gates or Horizontal Brand Strip + Best 3 Picks */}
            {showRamSizeGate ? (
              <div className="rounded-2xl border border-dashed border-ember/50 bg-obsidian-panel/70 p-6 text-center">
                <Layers className="mx-auto h-7 w-7 text-ember-bright" aria-hidden="true" />
                <h3 className="mt-2 font-display text-base font-semibold text-frost">
                  Pick 4 GB, 8 GB, 16 GB or 32 GB Above
                </h3>
                <p className="mx-auto mt-1 max-w-md text-xs text-frost-muted">
                  We&apos;ll immediately show compatible RAM brands and our Best 3 options.
                </p>
              </div>
            ) : isStorageStep && !activeCategorySlug ? (
              <div className="rounded-2xl border border-dashed border-ember/50 bg-obsidian-panel/70 p-6 text-center">
                <HardDrive className="mx-auto h-7 w-7 text-ember-bright" aria-hidden="true" />
                <h3 className="mt-2 font-display text-base font-semibold text-frost">
                  Choose Drive Type &amp; Capacity Above
                </h3>
              </div>
            ) : activeHddSmallTierConflict ? (
              <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-5 text-center space-y-3">
                <p className="font-display text-sm font-semibold text-frost">
                  Hard Disks (HDD) start at 1 TB capacity
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      if (isPrimaryStorage) setPrimaryStorageType("ssd");
                      else setSecondaryStorageType("ssd");
                    }}
                    className="min-h-10 rounded-full bg-ember px-4 text-xs font-semibold text-white hover:bg-ember-hover"
                  >
                    Switch to {activeCapacityTier} SSD (Fast)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (isPrimaryStorage) setPrimaryStorageTier("1TB");
                      else setSecondaryStorageTier("1TB");
                    }}
                    className="min-h-10 rounded-full border-white/25 bg-obsidian px-4 text-xs text-frost hover:bg-white/12"
                  >
                    Use 1 TB Hard Disk
                  </Button>
                </div>
              </div>
            ) : activeCategorySlug ? (
              <>
                {/* HORIZONTAL LEFT-TO-RIGHT SWIPE BRAND LOGO STRIP */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-ember-soft">
                        {requireBrandGate
                          ? "Choose Processor Brand"
                          : "Swipe & Filter by Brand (Optional)"}
                      </h3>
                      <p className="text-xs text-frost-muted">
                        {selectedBrandKey
                          ? `Showing ${getBrandVisualProfile(selectedBrandKey).displayName}. Tap again to view all.`
                          : "Swipe left or right to filter brands, or pick from Best 3 below."}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedBrandKey ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedBrandKey(null);
                            setStepPage(1);
                          }}
                          className="min-h-10 rounded-full border-white/20 bg-white/[0.06] text-xs text-frost hover:bg-white/15"
                        >
                          All Brands ({brandList.length})
                        </Button>
                      ) : null}
                      {brandList.length > 2 ? (
                        <div className="hidden items-center gap-1.5 sm:flex">
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            aria-label="Scroll brands left"
                            onClick={() => scrollBrandsBy(-1)}
                            className="min-h-10 min-w-10 rounded-full border-white/20 bg-obsidian-panel text-frost hover:bg-white/12"
                          >
                            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            aria-label="Scroll brands right"
                            onClick={() => scrollBrandsBy(1)}
                            className="min-h-10 min-w-10 rounded-full border-white/20 bg-obsidian-panel text-frost hover:bg-white/12"
                          >
                            <ChevronRight className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {stepLoading && brandList.length === 0 ? (
                    <div className="flex flex-nowrap gap-2.5 overflow-x-auto pb-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {Array.from({ length: 6 }).map((_, idx) => (
                        <div
                          key={idx}
                          className="aspect-square w-[116px] shrink-0 animate-pulse rounded-2xl border border-white/10 bg-obsidian-panel sm:w-[132px]"
                        />
                      ))}
                    </div>
                  ) : brandList.length === 0 ? (
                    <div className="rounded-2xl border border-white/12 bg-obsidian-panel/70 p-4 text-xs text-frost-muted">
                      {activeCategorySlug === "ram" && selectedRamTier === "4GB" ? (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <span>
                            4 GB kits use DDR4, while your CPU/Motherboard requires DDR5 (8 GB+).
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => setSelectedRamTier("16GB")}
                            className="min-h-10 shrink-0 rounded-full bg-ember px-4 text-xs font-semibold text-white hover:bg-ember-hover"
                          >
                            Switch to 16 GB (Recommended)
                          </Button>
                        </div>
                      ) : (
                        "No matching compatible brands found for this exact filter."
                      )}
                    </div>
                  ) : (
                    <div
                      ref={brandCarouselRef}
                      role="region"
                      aria-label="Compatible brand logos"
                      className="flex flex-nowrap gap-2.5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                      {brandList.map((br) => (
                        <BrandSquareCard
                          key={br.brandKey}
                          brand={br.brandLabel}
                          totalCount={br.totalCount}
                          compatibleCount={br.compatibleCount}
                          stockedCount={br.stockedCount}
                          selected={selectedBrandKey === br.brandKey}
                          className="w-[116px] shrink-0 snap-start sm:w-[132px]"
                          onClick={() => {
                            setSelectedBrandKey((prev) =>
                              prev === br.brandKey ? null : br.brandKey,
                            );
                            setStepPage(1);
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <span className="nk-rule" aria-hidden="true" />

                {/* BEST 3 PICKS OR SEARCH ALL MODELS */}
                {showBrandGateOnStep ? (
                  <div className="rounded-2xl border border-dashed border-ember/50 bg-obsidian-panel/70 p-6 text-center">
                    <Cpu className="mx-auto h-8 w-8 text-ember-bright" aria-hidden="true" />
                    <h3 className="mt-2 font-display text-base font-semibold text-frost">
                      Tap Intel or AMD Above to Unlock Top 3 CPUs
                    </h3>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {stepError ? (
                      <p
                        role="alert"
                        className="rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200"
                      >
                        {stepError}
                      </p>
                    ) : null}

                    {/* Compact Switcher + Search */}
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="inline-flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setShowAllModels(false);
                            setStepSearch("");
                          }}
                          className={cn(
                            "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                            !showAllModels && !stepSearch.trim()
                              ? "border-ember-bright bg-ember text-white"
                              : "border-white/15 bg-obsidian-panel text-frost-muted hover:text-frost",
                          )}
                        >
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Best 3 Picks</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowAllModels(true)}
                          className={cn(
                            "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                            showAllModels || stepSearch.trim().length > 0
                              ? "border-ember-bright bg-ember text-white"
                              : "border-white/15 bg-obsidian-panel text-frost-muted hover:text-frost",
                          )}
                        >
                          <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>All ({stepData?.pagination.total ?? listItems.length})</span>
                        </button>
                      </div>

                      <div className="relative min-w-0 flex-1 sm:max-w-xs">
                        <Search
                          className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-frost-subtle"
                          aria-hidden="true"
                        />
                        <input
                          type="search"
                          value={stepSearch}
                          onChange={(e) => {
                            setStepSearch(e.target.value);
                            setStepPage(1);
                            if (e.target.value.trim()) setShowAllModels(true);
                          }}
                          placeholder="Search model name…"
                          aria-label="Search hardware model or specification"
                          className="min-h-9 w-full rounded-full border border-white/15 bg-obsidian pl-8 pr-3 text-xs text-frost placeholder:text-frost-subtle focus-visible:border-ember-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-bright"
                        />
                      </div>
                    </div>

                    {!showAllModels && !stepSearch.trim() ? (
                      stepLoading || isPendingStepItems ? (
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                          {Array.from({ length: 3 }).map((_, idx) => (
                            <div
                              key={idx}
                              className="h-44 animate-pulse rounded-2xl border border-white/10 bg-obsidian-panel"
                            />
                          ))}
                        </div>
                      ) : topRecs.length > 0 ? (
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                          {topRecs.map((entry, idx) =>
                            renderCandidateCard(entry, {
                              label:
                                idx === 0
                                  ? "#1 Best Match"
                                  : idx === 1
                                    ? "#2 Balanced Pick"
                                    : "#3 Value Pick",
                              highlight: idx === 0,
                            }),
                          )}
                        </div>
                      ) : null
                    ) : (
                      <div className="space-y-3">
                        {stepLoading || isPendingStepItems ? (
                          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                            {Array.from({ length: 6 }).map((_, idx) => (
                              <div
                                key={idx}
                                className="h-40 animate-pulse rounded-2xl border border-white/10 bg-obsidian-panel"
                              />
                            ))}
                          </div>
                        ) : listItems.length === 0 ? (
                          <div className="rounded-2xl border border-white/12 bg-obsidian-panel/70 p-6 text-center space-y-1.5">
                            <p className="text-sm font-medium text-frost">
                              No compatible models found for this filter.
                            </p>
                            <p className="text-xs text-frost-muted">
                              Clear the brand filter or search above to view more models.
                            </p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                            {listItems.map((entry) => renderCandidateCard(entry))}
                          </div>
                        )}

                        {stepData && stepData.pagination.totalPages > 1 ? (
                          <div className="flex items-center justify-between pt-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={stepPage <= 1 || stepLoading}
                              onClick={() => {
                                setStepPage((p) => Math.max(1, p - 1));
                                scrollWizardToTop();
                              }}
                              className="min-h-10 rounded-full border-white/20 bg-obsidian-panel text-xs text-frost hover:bg-white/10"
                            >
                              Prev Page
                            </Button>
                            <span className="font-mono text-xs text-frost-muted tabular-nums">
                              Page {stepData.pagination.page} of {stepData.pagination.totalPages}
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={stepPage >= stepData.pagination.totalPages || stepLoading}
                              onClick={() => {
                                setStepPage((p) => p + 1);
                                scrollWizardToTop();
                              }}
                              className="min-h-10 rounded-full border-white/20 bg-obsidian-panel text-xs text-frost hover:bg-white/10"
                            >
                              Next Page
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : null}
          </div>
        ) : null}

        {/* STEP 6: SELECTED HARDWARE + CONTACT DETAILS + VERIFIED SHOP + SINGLE SEND TO SHOP */}
        {currentStep.kind === "summary" ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left 7 cols: Visual Build Summary & Hardware List with 1-Click Change */}
            <div className="space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ember/40 bg-obsidian-surface p-4">
                <div className="space-y-1">
                  <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-ember-soft">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    {purpose ? PC_BUILD_PURPOSE_LABELS[purpose] : "Custom Rig"} ·{" "}
                    {smartTier.charAt(0) + smartTier.slice(1).toLowerCase()}
                  </p>
                  <p className="font-display text-base font-semibold text-frost">
                    {buildName || "BuildMyRig Custom PC"}
                  </p>
                  <p className="text-xs text-frost-muted">
                    Compatibility:{" "}
                    <span className="font-semibold text-emerald-300">
                      {evaluation.findings.length > 0
                        ? `${evaluation.overallOutcome} (${evaluation.compatibleFindings.length} checks verified)`
                        : `${items.length} parts ready`}
                    </span>
                  </p>
                </div>

                <Link
                  href="/visualizer?from=wizard"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-ember/45 bg-obsidian px-3.5 text-xs font-semibold text-ember-soft hover:bg-ember/15"
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>3D Preview</span>
                </Link>
              </div>

              <div className="space-y-2">
                <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-frost-muted">
                  Your Selected Components ({items.length})
                </h2>

                {items.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/20 p-6 text-center space-y-3">
                    <p className="text-sm text-frost-muted">
                      No components selected yet. Use 1-Click Smart Auto-Build on Step 1 or pick
                      parts.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => goToStep(0)}
                      className="rounded-full bg-ember px-4 text-xs font-semibold text-white hover:bg-ember-hover"
                    >
                      Go to Step 1: Auto-Build
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {items.map((entry) => {
                      const targetStep = getStepIndexForCategory(entry.component.category.slug);
                      return (
                        <div
                          key={entry.component.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-obsidian-panel p-3"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <ComponentVisualMedia
                              brand={entry.component.brand}
                              categorySlug={entry.component.category.slug}
                              modelName={entry.component.modelName}
                              primaryImageUrl={entry.component.primaryImageUrl}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium uppercase tracking-wide text-ember-soft">
                                {entry.component.category.name}
                              </p>
                              <p className="truncate font-display text-sm font-semibold text-frost">
                                {entry.component.brand} {entry.component.modelName}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const slug = entry.component.category.slug;
                              if (
                                slug === "processor" ||
                                slug === "ram" ||
                                slug === "motherboard"
                              ) {
                                selectCoreTab(slug);
                              } else if (
                                slug === "cabinet" ||
                                slug === "cpu-cooler" ||
                                slug === "psu"
                              ) {
                                selectCaseTab(slug);
                              }
                              goToStep(targetStep);
                            }}
                            className="shrink-0 rounded-full border border-white/15 px-3 py-1 text-[11px] font-medium text-frost-muted hover:border-ember-bright hover:text-frost"
                          >
                            Change
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Right 5 cols: Contact Details + Verified Shop + Single Send to Shop */}
            <div className="space-y-4 rounded-2xl border border-ember/50 bg-obsidian-surface p-5 lg:col-span-5">
              {/* Contact Details */}
              <div className="space-y-3 border-b border-white/10 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-frost">
                    <User className="h-4 w-4 text-ember-bright" aria-hidden="true" />
                    Your Contact Details
                  </span>
                  {!isCustomerAuthenticated ? (
                    <Link
                      href="/login?next=/builder"
                      className="text-[11px] font-semibold text-ember-soft hover:text-ember-bright hover:underline"
                    >
                      Sign in to autofill saved details
                    </Link>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="wizard-full-name"
                      className="text-[11px] font-medium text-frost-muted"
                    >
                      Full Name <span className="text-ember-bright">*</span>
                    </label>
                    <Input
                      id="wizard-full-name"
                      value={customer.fullName}
                      onChange={(e) => setCustomer((c) => ({ ...c, fullName: e.target.value }))}
                      placeholder="e.g. Aarav Sharma"
                      className="border-white/15 bg-obsidian-panel text-xs text-frost placeholder:text-frost-subtle"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="wizard-phone"
                      className="text-[11px] font-medium text-frost-muted"
                    >
                      Phone / WhatsApp <span className="text-ember-bright">*</span>
                    </label>
                    <Input
                      id="wizard-phone"
                      type="tel"
                      value={customer.phone}
                      onChange={(e) => setCustomer((c) => ({ ...c, phone: e.target.value }))}
                      placeholder="e.g. +91 98765 43210"
                      className="border-white/15 bg-obsidian-panel text-xs text-frost placeholder:text-frost-subtle"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="wizard-email"
                      className="text-[11px] font-medium text-frost-muted"
                    >
                      Email ID <span className="text-ember-bright">*</span>
                    </label>
                    <Input
                      id="wizard-email"
                      type="email"
                      value={customer.email}
                      onChange={(e) => setCustomer((c) => ({ ...c, email: e.target.value }))}
                      placeholder="e.g. name@example.com"
                      className="border-white/15 bg-obsidian-panel text-xs text-frost placeholder:text-frost-subtle"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="wizard-location"
                      className="text-[11px] font-medium text-frost-muted"
                    >
                      City (Optional)
                    </label>
                    <div className="relative">
                      <MapPin
                        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-frost-subtle"
                        aria-hidden="true"
                      />
                      <Input
                        id="wizard-location"
                        value={customer.location}
                        onChange={(e) => setCustomer((c) => ({ ...c, location: e.target.value }))}
                        placeholder="e.g. Chennai"
                        className="border-white/15 bg-obsidian-panel pl-8 text-xs text-frost placeholder:text-frost-subtle"
                      />
                    </div>
                  </div>
                </div>

                {contactError ? (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs font-medium text-red-200"
                  >
                    {contactError}
                  </p>
                ) : null}
              </div>

              {/* Verified Approved Local Shop Selector */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-display text-sm font-semibold text-frost">
                    <Store className="h-4 w-4 text-ember-bright" aria-hidden="true" />
                    Approved Local Shop <span className="text-ember-bright">*</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    Verified Only
                  </span>
                </div>

                {approvedShops.length > 0 ? (
                  <div
                    role="radiogroup"
                    aria-label="Select approved local shop"
                    className="max-h-52 space-y-2 overflow-y-auto pr-1"
                  >
                    {approvedShops.map((shop) => {
                      const isSelected = activeShopOption?.slug === shop.slug;
                      return (
                        <button
                          key={shop.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => handleSelectFinalShop(shop.slug)}
                          className={cn(
                            "flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border p-3 text-left text-xs transition-colors",
                            isSelected
                              ? "border-ember-bright bg-obsidian text-frost shadow-xs"
                              : "border-white/12 bg-obsidian-panel text-frost-muted hover:border-white/35 hover:text-frost",
                          )}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate font-semibold text-frost">{shop.name}</p>
                              <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                Verified
                              </span>
                            </div>
                            <p className="truncate text-[11px] text-frost-subtle">
                              {shop.city}, {shop.state}
                              {shop.whatsappDisplay ? " · WhatsApp Ready" : ""}
                            </p>
                          </div>
                          {isSelected ? (
                            <CheckCircle2
                              className="h-4 w-4 shrink-0 text-ember-bright"
                              aria-hidden="true"
                            />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                    No approved shops are active right now.
                  </div>
                )}

                {shopSelectionError ? (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs font-medium text-red-200"
                  >
                    {shopSelectionError}
                  </p>
                ) : null}
              </div>

              {/* Single Primary Completion CTA: Send to Shop */}
              <div className="space-y-2.5 pt-1">
                {hasBlockingConflict ? (
                  <div
                    role="alert"
                    className="space-y-1.5 rounded-xl border border-red-500/45 bg-red-500/15 p-3 text-xs text-red-100"
                  >
                    <p className="flex items-center gap-1.5 font-semibold text-red-200">
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Resolve Compatibility Conflict First</span>
                    </p>
                    <ul className="list-disc space-y-0.5 pl-5">
                      {evaluation.errors.map((err) => (
                        <li key={err}>{err}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <Button
                  type="button"
                  disabled={sendingToShop || items.length === 0 || hasBlockingConflict}
                  onClick={handleSendToShop}
                  className="min-h-12 w-full justify-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-600 px-4 text-sm font-semibold text-white shadow-[0_12px_28px_-10px_rgba(16,185,129,0.55)] transition-colors hover:bg-emerald-500"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {sendingToShop
                      ? "Preparing PDF & Opening WhatsApp…"
                      : activeShopOption
                        ? `Send to Shop (${activeShopOption.name})`
                        : "Send to Shop"}
                  </span>
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>

                <p className="flex items-center justify-center gap-1.5 text-[11px] text-frost-subtle">
                  <FileText className="h-3 w-3 text-ember-soft" aria-hidden="true" />
                  <span>Generates your branded PDF report &amp; opens shop WhatsApp</span>
                </p>

                {sentConfirmation ? (
                  <p
                    role="status"
                    className="rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200"
                  >
                    {sentConfirmation.hasPdfLink
                      ? `Branded PDF (${sentConfirmation.referenceCode}) attached & sent to ${sentConfirmation.shopName} on WhatsApp.`
                      : `WhatsApp handoff opened for ${sentConfirmation.shopName} (${sentConfirmation.referenceCode}).`}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Viewport-Fixed Bottom Command Dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-6">
        <div className="pointer-events-auto mx-auto max-w-7xl rounded-2xl border border-ember/45 bg-[#0b0b0b]/95 px-3 py-2.5 text-frost shadow-[0_18px_40px_-12px_rgba(0,0,0,0.85)] backdrop-blur-md sm:px-5 sm:py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={stepIndex === 0}
              onClick={handleBack}
              className="min-h-11 rounded-full border-white/25 bg-obsidian-panel px-4 text-xs font-semibold text-frost hover:bg-white/12 sm:px-5"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </Button>

            <div className="hidden min-w-0 flex-1 flex-col items-center text-center md:flex">
              <p className="truncate text-xs font-semibold text-frost">
                Step {stepIndex + 1}/{WIZARD_STEPS.length}: {currentStep.shortLabel}
              </p>
              <p className="font-mono text-[11px] text-frost-muted tabular-nums">
                {items.length} {items.length === 1 ? "part" : "parts"} selected
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {currentStep.optional && stepIndex < WIZARD_STEPS.length - 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void validateStepAndAdvance()}
                  className="min-h-11 rounded-full border-white/25 bg-obsidian-panel px-3.5 text-xs font-medium text-frost hover:bg-white/12 sm:px-4"
                >
                  <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Skip</span>
                </Button>
              ) : null}

              {stepIndex < WIZARD_STEPS.length - 1 ? (
                <Button
                  type="button"
                  onClick={() => void validateStepAndAdvance()}
                  className="bmr-cta-glow min-h-11 rounded-full bg-ember px-4 text-xs font-semibold text-white hover:bg-ember-hover sm:px-6 sm:text-sm"
                >
                  <span className="sm:hidden">Next: {nextStepShortLabel}</span>
                  <span className="hidden sm:inline">
                    {currentStep.kind === "purpose"
                      ? "Customize Parts"
                      : `Next: ${nextStepShortLabel}`}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={sendingToShop || items.length === 0 || hasBlockingConflict}
                  onClick={handleSendToShop}
                  className="min-h-11 rounded-full border border-emerald-400/50 bg-emerald-600 px-4 text-xs font-semibold text-white shadow-[0_10px_24px_-8px_rgba(16,185,129,0.5)] hover:bg-emerald-500 sm:px-6 sm:text-sm"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>{sendingToShop ? "Sending…" : "Send to Shop"}</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
