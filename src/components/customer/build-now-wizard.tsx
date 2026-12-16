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
  Copy,
  Cpu,
  Download,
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
  Share2,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Store,
  User,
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
import { buildWhatsAppClickToChatUrl } from "@/lib/whatsapp/message-builder";
import type {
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
  onRemoveComponent: (componentId: string) => void;
  onRemoveComponents?: (componentIds: string[]) => void;
  onShopSlugChange?: (shopSlug: string) => void;
  onStepChange?: (info: {
    stepIndex: number;
    stepKind: "contact" | "purpose" | "category" | "storage" | "peripherals" | "summary";
  }) => void;
  onSaveBuild?: (shopSlugOverride?: string) => Promise<void>;
  saving?: boolean;
}

interface WizardStepDef {
  id: string;
  shortLabel: string;
  questionTitle: string;
  questionSubtitle: string;
  kind: "contact" | "purpose" | "category" | "storage" | "peripherals" | "summary";
  categorySlug?: string;
  storageSlot?: "primary" | "secondary";
  optional?: boolean;
  requireBrandFirst?: boolean;
  requireCapacityFirst?: boolean;
}

const WIZARD_STEPS: readonly WizardStepDef[] = [
  {
    id: "contact",
    shortLabel: "Details",
    questionTitle: "Where should we send your PC report?",
    questionSubtitle: "Enter your name, email, and phone to build your custom PDF & shop enquiry.",
    kind: "contact",
  },
  {
    id: "purpose",
    shortLabel: "Purpose",
    questionTitle: "What will you use this PC for?",
    questionSubtitle: "Pick one option so we suggest parts balanced for your daily tasks.",
    kind: "purpose",
  },
  {
    id: "processor",
    shortLabel: "Processor",
    questionTitle: "Pick Intel or AMD Processor",
    questionSubtitle: "Tap a brand logo below to unlock the Top 3 CPUs matched to your usage.",
    kind: "category",
    categorySlug: "processor",
    requireBrandFirst: true,
  },
  {
    id: "motherboard",
    shortLabel: "Motherboard",
    questionTitle: "Choose a matching Motherboard",
    questionSubtitle: "Pre-filtered to fit your CPU. Pick our #1 match or filter by brand logo.",
    kind: "category",
    categorySlug: "motherboard",
  },
  {
    id: "ram",
    shortLabel: "RAM",
    questionTitle: "How much RAM (Memory) do you need?",
    questionSubtitle: "Pick your memory size first (16 GB suits most PCs), then choose a brand.",
    kind: "category",
    categorySlug: "ram",
    requireCapacityFirst: true,
  },
  {
    id: "primary-storage",
    shortLabel: "Main Storage",
    questionTitle: "Choose your Primary Storage",
    questionSubtitle: "Pick SSD (fastest for Windows & apps) or Hard Disk, then pick your size.",
    kind: "storage",
    storageSlot: "primary",
  },
  {
    id: "secondary-storage",
    shortLabel: "Extra Storage",
    questionTitle: "Need Secondary Storage? (Optional)",
    questionSubtitle: "Add a second SSD or Hard Disk for extra games, photos & backups — or skip.",
    kind: "storage",
    storageSlot: "secondary",
    optional: true,
  },
  {
    id: "gpu",
    shortLabel: "Graphics",
    questionTitle: "Need a Graphics Card (GPU)?",
    questionSubtitle:
      "Great for gaming, 3D & video editing. Skip if you only do office or web work.",
    kind: "category",
    categorySlug: "gpu",
    optional: true,
  },
  {
    id: "cpu-cooler",
    shortLabel: "Cooler",
    questionTitle: "Add a CPU Cooler? (Optional)",
    questionSubtitle:
      "Keeps your processor cool and quiet. Skip if your CPU box already includes one.",
    kind: "category",
    categorySlug: "cpu-cooler",
    optional: true,
  },
  {
    id: "psu",
    shortLabel: "Power Supply",
    questionTitle: "Pick a safe Power Supply (SMPS)",
    questionSubtitle: "Pre-sized with extra power room so your PC stays stable and quiet.",
    kind: "category",
    categorySlug: "psu",
  },
  {
    id: "cabinet",
    shortLabel: "Cabinet",
    questionTitle: "Choose your PC Cabinet (Case)",
    questionSubtitle: "Pre-checked to make sure your motherboard and graphics card fit inside.",
    kind: "category",
    categorySlug: "cabinet",
  },
  {
    id: "peripherals",
    shortLabel: "Add-ons",
    questionTitle: "Add Monitor, Keyboard or Extras?",
    questionSubtitle: "Add any accessories you still need, or jump straight to your PDF report.",
    kind: "peripherals",
    optional: true,
  },
  {
    id: "summary",
    shortLabel: "Shop & PDF",
    questionTitle: "Select Shop & Export Your PC Report",
    questionSubtitle:
      "Choose an approved local shop below, download your branded PDF summary, and send it directly on WhatsApp.",
    kind: "summary",
  },
];

const RAM_SIZE_OPTIONS: ReadonlyArray<{
  tier: EngineCapacityTier;
  label: string;
  badge?: string;
  hint: string;
}> = [
  { tier: "4GB", label: "4 GB", hint: "Basic billing & simple browsing" },
  { tier: "8GB", label: "8 GB", hint: "Office, study & daily multitasking" },
  { tier: "16GB", label: "16 GB", badge: "Recommended", hint: "Smooth gaming, coding & work" },
  { tier: "32GB", label: "32 GB", hint: "4K editing, 3D & heavy multitasking" },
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
    hint: "Fast Windows boot, quick app loading & silent operation.",
  },
  {
    type: "hdd",
    title: "Hard Disk (HDD)",
    hint: "High-capacity storage for movies, backups & large files (from 1 TB).",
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
    hint: "Windows & basic apps (SSD)",
    hddHint: "HDDs start at 1 TB — switch to SSD above for 256 GB",
  },
  {
    tier: "512GB",
    label: "512 GB",
    badge: "Popular",
    hint: "OS + daily apps & 4–6 games (SSD)",
    hddHint: "HDDs start at 1 TB — switch to SSD above for 512 GB",
  },
  { tier: "1TB", label: "1 TB", hint: "Plenty of room for games & media" },
  { tier: "2TB", label: "2 TB", hint: "Large game library or 4K projects" },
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
    detail: "Focuses on fast graphics, high-boost CPUs & cool airflow.",
  },
  STREAMING: {
    icon: Radio,
    badge: "Game + Live Stream",
    detail: "Multi-core speed with quiet fans and clean video encoding.",
  },
  VIDEO_EDITING: {
    icon: Film,
    badge: "4K / Reels Editing",
    detail: "More RAM, high GPU memory & fast SSDs for timeline scrubbing.",
  },
  RENDERING_3D: {
    icon: Box,
    badge: "3D & Blender",
    detail: "Strong multi-core CPU & GPU compute for heavy 3D renders.",
  },
  PROGRAMMING_DEV: {
    icon: Code2,
    badge: "Coding & Apps",
    detail: "Quick compiles, roomy RAM for Docker & fast NVMe drives.",
  },
  OFFICE_PRODUCTIVITY: {
    icon: Laptop,
    badge: "Work & Study",
    detail: "Quiet, reliable everyday hardware without unnecessary parts.",
  },
  GENERAL_USE: {
    icon: Sparkles,
    badge: "Home & Media",
    detail: "Balanced PC for browsing, movies, school & future upgrades.",
  },
  OTHER: {
    icon: Wrench,
    badge: "Custom Setup",
    detail: "Write your exact software or workflow in the notes box.",
  },
};

function getBeginnerHighlights(comp: PublicComponentDto): string[] {
  const s = comp.specs ?? {};
  const slug = comp.category.slug;
  const out: string[] = [];

  if (slug === "processor") {
    if (s.cores) out.push(`${String(s.cores)} Cores`);
    if (s.boostClockGhz) out.push(`Up to ${String(s.boostClockGhz)} GHz`);
    else if (comp.socket) out.push(`${comp.socket} Socket`);
  } else if (slug === "motherboard") {
    if (comp.socket) out.push(comp.socket);
    if (comp.ddrGeneration) out.push(`${comp.ddrGeneration} RAM`);
    else if (comp.formFactor) out.push(comp.formFactor);
  } else if (slug === "ram") {
    const cap = s.totalCapacityGb ?? comp.shortSpecSummary;
    if (cap) out.push(typeof cap === "number" ? `${cap} GB Kit` : String(cap));
    if (comp.ddrGeneration || s.frequencyMhz) {
      out.push(
        [comp.ddrGeneration, s.frequencyMhz ? `${String(s.frequencyMhz)} MHz` : ""]
          .filter(Boolean)
          .join(" · "),
      );
    }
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
    if (s.vramGb) out.push(`${String(s.vramGb)} GB VRAM`);
    if (s.chipset) out.push(String(s.chipset));
  } else if (slug === "psu") {
    if (comp.wattageRating) out.push(`${comp.wattageRating}W Power`);
    if (s.efficiencyRating) out.push(String(s.efficiencyRating));
  } else if (slug === "cabinet") {
    if (s.maxGpuLengthMm) out.push(`Fits ${String(s.maxGpuLengthMm)}mm GPU`);
    if (comp.formFactor) out.push(comp.formFactor);
  } else if (slug === "cpu-cooler") {
    if (s.coolerType) {
      out.push(
        s.coolerType === "AIO" ? `${String(s.radiatorSizeMm ?? 240)}mm Liquid` : "Air Cooler",
      );
    }
  } else if (comp.shortSpecSummary) {
    out.push(comp.shortSpecSummary);
  }

  return Array.from(new Set(out.filter(Boolean))).slice(0, 2);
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
  onRemoveComponent,
  onRemoveComponents,
  onShopSlugChange,
  onStepChange,
  onSaveBuild,
  saving = false,
}: BuildNowWizardProps) {
  const [stepIndex, setStepIndex] = useState(0);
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

  // Active category picker state inside component steps
  const wizardTopRef = useRef<HTMLElement | null>(null);
  const brandCarouselRef = useRef<HTMLDivElement | null>(null);
  const [activePeripheralSlug, setActivePeripheralSlug] = useState<string>("monitor");
  const [selectedBrandKey, setSelectedBrandKey] = useState<string | null>(null);
  const [selectedRamTier, setSelectedRamTier] = useState<EngineCapacityTier | null>(null);
  const [primaryStorageType, setPrimaryStorageType] = useState<"ssd" | "hdd">("ssd");
  const [primaryStorageTier, setPrimaryStorageTier] = useState<EngineCapacityTier | null>(null);
  const [secondaryStorageType, setSecondaryStorageType] = useState<"ssd" | "hdd" | null>(null);
  const [secondaryStorageTier, setSecondaryStorageTier] = useState<EngineCapacityTier | null>(null);
  const [primaryStorageId, setPrimaryStorageId] = useState<string | null>(null);
  const [secondaryStorageId, setSecondaryStorageId] = useState<string | null>(null);
  const [stepSearch, setStepSearch] = useState("");
  const compatibleOnly = true;
  const [stepPage, setStepPage] = useState(1);
  const [showAllModels, setShowAllModels] = useState(false);
  const [mobileRigOpen, setMobileRigOpen] = useState(false);
  const [stepLoading, setStepLoading] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [stepData, setStepData] = useState<WizardStepPicksResponseDto | null>(null);
  const [loadedFetchKey, setLoadedFetchKey] = useState<string | null>(null);

  // PDF & WhatsApp Handoff State
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [lastPdfFile, setLastPdfFile] = useState<File | null>(null);
  const [lastPdfSignature, setLastPdfSignature] = useState<string | null>(null);
  const [reportRef] = useState(
    () =>
      `BMR-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`,
  );
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);

  const currentStep = WIZARD_STEPS[stepIndex]!;
  const selectedCpu =
    items.find((i) => i.component.category.slug === "processor")?.component ?? null;
  const selectedMobo =
    items.find((i) => i.component.category.slug === "motherboard")?.component ?? null;
  const hasProcessorSelected = Boolean(selectedCpu);
  const hasBlockingConflict = evaluation.errors.length > 0;
  const processorStepIndex = WIZARD_STEPS.findIndex((s) => s.id === "processor");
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
  const isPrimaryStorageStep =
    currentStep.kind === "storage" && currentStep.storageSlot === "primary";
  const isSecondaryStorageStep =
    currentStep.kind === "storage" && currentStep.storageSlot === "secondary";

  const activeCategorySlug =
    currentStep.kind === "category"
      ? currentStep.categorySlug!
      : isPrimaryStorageStep
        ? primaryStorageTier || stepSearch.trim()
          ? primaryStorageType
          : null
        : isSecondaryStorageStep
          ? secondaryStorageType && (secondaryStorageTier || stepSearch.trim())
            ? secondaryStorageType
            : null
          : currentStep.kind === "peripherals"
            ? activePeripheralSlug
            : null;

  const activeCapacityTier: EngineCapacityTier | null =
    currentStep.categorySlug === "ram"
      ? selectedRamTier
      : isPrimaryStorageStep
        ? primaryStorageTier
        : isSecondaryStorageStep
          ? secondaryStorageTier
          : null;

  const activeHddSmallTierConflict = Boolean(
    currentStep.kind === "storage" &&
    (isPrimaryStorageStep ? primaryStorageType : secondaryStorageType) === "hdd" &&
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

  const currentFetchKey =
    activeCategorySlug &&
    !activeHddSmallTierConflict &&
    !(currentStep.requireCapacityFirst && !activeCapacityTier && !stepSearch.trim())
      ? `${activeCategorySlug}|${selectedBrandKey ?? ""}|${activeCapacityTier ?? ""}|${stepSearch.trim()}|${compatibleOnly ? 1 : 0}|${stepPage}|${activeShopOption?.slug ?? ""}`
      : null;

  function scrollWizardToTop() {
    if (typeof window === "undefined") return;
    window.requestAnimationFrame(() => {
      wizardTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function scrollBrandsBy(direction: -1 | 1) {
    brandCarouselRef.current?.scrollBy({ left: direction * 340, behavior: "smooth" });
  }

  function goToStep(nextIndex: number) {
    const clamped = Math.max(0, Math.min(WIZARD_STEPS.length - 1, nextIndex));
    setStepIndex(clamped);
    setSelectedBrandKey(null);
    setStepSearch("");
    setStepPage(1);
    setShowAllModels(false);
    setMobileRigOpen(false);
    setStepData(null);
    setLoadedFetchKey(null);
    setStepError(null);
    brandCarouselRef.current?.scrollTo({ left: 0 });
    scrollWizardToTop();
  }

  function selectPeripheralTab(slug: string) {
    setActivePeripheralSlug(slug);
    setSelectedBrandKey(null);
    setStepSearch("");
    setStepPage(1);
    setShowAllModels(false);
    setStepData(null);
    setLoadedFetchKey(null);
    setStepError(null);
    brandCarouselRef.current?.scrollTo({ left: 0 });
  }

  // Sync active guest/logged-in selections for seamless /visualizer preview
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
      // Ignore storage quota / privacy mode restrictions
    }
  }, [items, buildName, purpose]);

  // Fetch brands, Top 3 picks, and paginated items for the active hardware step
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
    }, 120);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFetchKey, purpose, selectedIdsSignature]);

  const progressPercent = Math.round(((stepIndex + 1) / WIZARD_STEPS.length) * 100);

  function validateStepAndAdvance() {
    if (currentStep.kind === "contact") {
      if (customer.fullName.trim().length < 2) {
        setContactError("Please enter your full name (at least 2 characters).");
        scrollWizardToTop();
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim())) {
        setContactError("Please enter a valid email address.");
        scrollWizardToTop();
        return;
      }
      if (!/^[+\d\s()-]{7,24}$/.test(customer.phone.trim())) {
        setContactError("Please enter a valid phone number.");
        scrollWizardToTop();
        return;
      }
      setContactError(null);
    }

    if (currentStep.kind === "purpose" && !purpose) {
      setPurposeError("Please select your primary PC purpose to personalize recommendations.");
      scrollWizardToTop();
      return;
    }
    setPurposeError(null);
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
    if (isPrimaryStorageStep) {
      const replaceTarget =
        primaryStorageId && items.some((i) => i.component.id === primaryStorageId)
          ? primaryStorageId
          : null;
      setPrimaryStorageId(comp.id);
      onSelectComponent(comp, replaceTarget);
    } else if (isSecondaryStorageStep) {
      const replaceTarget =
        secondaryStorageId && items.some((i) => i.component.id === secondaryStorageId)
          ? secondaryStorageId
          : null;
      setSecondaryStorageId(comp.id);
      onSelectComponent(comp, replaceTarget);
    } else if (currentStep.categorySlug === "ram") {
      const existingRamId =
        items.find((i) => i.component.category.slug === "ram")?.component.id ?? null;
      onSelectComponent(comp, existingRamId);
    } else {
      onSelectComponent(comp);
    }

    toast.success(`${profile.displayName} ${comp.modelName} selected.`);
    if (advanceAfter && currentStep.kind !== "peripherals" && stepIndex < WIZARD_STEPS.length - 1) {
      goToStep(stepIndex + 1);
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
    if (isPrimaryStorageStep) return primaryStorageItem ? [primaryStorageItem] : [];
    if (isSecondaryStorageStep) return secondaryStorageItem ? [secondaryStorageItem] : [];
    if (!activeCategorySlug) return [];
    return items.filter((i) => i.component.category.slug === activeCategorySlug);
  }, [
    activeCategorySlug,
    isPrimaryStorageStep,
    isSecondaryStorageStep,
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
  const currentPdfSignature = useMemo(() => JSON.stringify(currentPdfPayload), [currentPdfPayload]);

  function handleSelectFinalShop(slug: string) {
    setChosenShopSlug(slug);
    setShopSelectionError(null);
    onShopSlugChange?.(slug);
    if (slug) {
      void fetch("/api/v1/shop-selection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopSlug: slug }),
      }).catch(() => undefined);
    }
  }

  async function buildPdfFile(): Promise<File | null> {
    if (items.length === 0) {
      toast.error("Add at least one component before exporting your PDF report.");
      return null;
    }
    if (hasBlockingConflict) {
      toast.error("Resolve the hardware compatibility conflict before exporting your PDF report.");
      return null;
    }
    if (approvedShops.length > 0 && !activeShopOption) {
      const msg = "Please select an approved local shop below before exporting your PDF report.";
      setShopSelectionError(msg);
      toast.error(msg);
      return null;
    }
    if (
      customer.fullName.trim().length < 2 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim()) ||
      !/^[+\d\s()-]{7,24}$/.test(customer.phone.trim())
    ) {
      toast.error("Please complete valid Name, Email, and Phone in Step 1 first.");
      goToStep(0);
      return null;
    }
    if (lastPdfFile && lastPdfSignature === currentPdfSignature) {
      return lastPdfFile;
    }

    setPdfGenerating(true);
    try {
      const res = await fetch("/api/v1/builder/report-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(currentPdfPayload),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        toast.error(errJson?.error?.message ?? "Failed to generate branded PDF report.");
        return null;
      }

      const blob = await res.blob();
      const fileName = `BuildMyRig-${reportRef}.pdf`;
      const file = new File([blob], fileName, { type: "application/pdf" });
      if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
      const url = URL.createObjectURL(blob);
      setPdfBlobUrl(url);
      setLastPdfFile(file);
      setLastPdfSignature(currentPdfSignature);
      return file;
    } catch {
      toast.error("Network error while generating your PDF report.");
      return null;
    } finally {
      setPdfGenerating(false);
    }
  }

  async function handleDownloadPdf() {
    const file = await buildPdfFile();
    if (!file) return;
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast.success("Premium BuildMyRig PDF report downloaded.");
  }

  async function handleNativeSharePdf() {
    const file = await buildPdfFile();
    if (!file) return;
    if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          title: `BuildMyRig PC Spec (${reportRef})`,
          text: whatsAppMessageText,
          files: [file],
        });
        return;
      } catch {
        // User cancelled or browser blocked native file share; fall back cleanly
      }
    }
    toast.info("Download the PDF and attach it inside WhatsApp, or use 'Open WhatsApp Chat'.");
  }

  const whatsAppMessageText = [
    `*BUILDMYRIG CUSTOM PC ENQUIRY*`,
    `Ref: ${reportRef}`,
    `Build: ${buildName || "Custom PC Configuration"}`,
    `Purpose: ${purpose ? PC_BUILD_PURPOSE_LABELS[purpose] : "Custom PC"}`,
    "",
    `*Customer Details*`,
    `Name: ${customer.fullName || "-"}`,
    `Phone: ${customer.phone || "-"}`,
    `Email: ${customer.email || "-"}`,
    ...(customer.location ? [`City: ${customer.location}`] : []),
    ...(activeShopOption
      ? [`Selected Shop: ${activeShopOption.name} (${activeShopOption.city})`]
      : []),
    "",
    `*Selected Components (${items.length})*`,
    ...items.map(
      (i, idx) =>
        `${idx + 1}. [${i.component.category.name}] ${i.component.brand} ${i.component.modelName} x${i.quantity}`,
    ),
    "",
    `Compatibility: ${evaluation.overallOutcome}`,
    ...(purposeNotes.trim() ? [`Notes: ${purposeNotes.trim()}`] : []),
    "",
    `Please review this specification (PDF report attached/downloaded) and share availability & quotation details.`,
  ].join("\n");

  const whatsAppUrl = activeShopOption?.whatsappDigits
    ? buildWhatsAppClickToChatUrl(activeShopOption.whatsappDigits, whatsAppMessageText)
    : null;

  const showBrandGateOnStep = Boolean(
    currentStep.requireBrandFirst && !selectedBrandKey && !stepSearch.trim(),
  );
  const showRamSizeGate = Boolean(
    currentStep.requireCapacityFirst && !selectedRamTier && !stepSearch.trim(),
  );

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

  function renderCandidateCard(
    entry: WizardStepCandidateItem,
    rankBadge?: { label: string; highlight?: boolean },
  ) {
    const comp = entry.component;
    const isSelected = items.some((i) => i.component.id === comp.id);
    const profile = getBrandVisualProfile(comp.brand);
    const highlights = getBeginnerHighlights(comp);

    return (
      <div
        key={comp.id}
        className={cn(
          "group flex flex-col justify-between gap-2.5 rounded-2xl border p-3.5 transition-[border-color,background-color,box-shadow] duration-200 motion-reduce:transition-none",
          isSelected
            ? "border-ember-bright bg-obsidian-surface shadow-[0_0_0_1px_#ff6a3d,0_14px_30px_-14px_rgba(255,106,61,0.55)]"
            : rankBadge?.highlight
              ? "border-ember/50 bg-obsidian-surface/90 hover:border-ember-bright"
              : "border-white/12 bg-obsidian-panel/90 hover:border-white/30",
        )}
      >
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2">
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
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onRemoveComponent(comp.id)}
                  className="min-h-10 rounded-full border-ember-bright bg-ember/20 text-frost hover:bg-ember/30"
                >
                  <Check className="h-3.5 w-3.5 text-ember-bright" aria-hidden="true" />
                  <span>Picked</span>
                </Button>
                {currentStep.kind !== "peripherals" && stepIndex < WIZARD_STEPS.length - 1 ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => goToStep(stepIndex + 1)}
                    className="bmr-cta-glow min-h-10 rounded-full bg-ember px-3.5 text-xs font-semibold text-white hover:bg-ember-hover"
                  >
                    <span>Next</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                ) : null}
              </>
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
            ) : currentStep.kind === "peripherals" ? (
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
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    handleSelectComponentForStep(comp, false, entry.compatibilityOutcome)
                  }
                  className="min-h-10 rounded-full border-white/25 bg-obsidian-panel px-3 text-xs font-medium text-frost hover:bg-white/12"
                >
                  <span>Pick</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    handleSelectComponentForStep(comp, true, entry.compatibilityOutcome)
                  }
                  className="bmr-cta-glow min-h-10 rounded-full bg-ember px-3.5 text-xs font-semibold text-white hover:bg-ember-hover"
                >
                  <span>Select &amp; Next</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const rigChecklistSlots = WIZARD_STEPS.map((st, idx) => ({
    step: st,
    idx,
    picked:
      st.storageSlot === "primary"
        ? primaryStorageItem
          ? [primaryStorageItem]
          : []
        : st.storageSlot === "secondary"
          ? secondaryStorageItem
            ? [secondaryStorageItem]
            : []
          : st.categorySlug
            ? items.filter((i) => i.component.category.slug === st.categorySlug)
            : st.kind === "peripherals"
              ? items.filter((i) =>
                  PERIPHERAL_TABS.some((t) => t.slug === i.component.category.slug),
                )
              : [],
  })).filter(
    (entry) =>
      entry.step.kind === "category" ||
      entry.step.kind === "storage" ||
      entry.step.kind === "peripherals",
  );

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

      {/* Top Studio Progress Header (NukePC Enquiry Cadence) */}
      <div className="relative z-10 rounded-t-3xl border-b border-white/10 bg-obsidian-black/75 px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-ember-soft">
              <span className="inline-block h-2 w-2 rounded-full bg-ember-bright" />
              <span>
                Step {stepIndex + 1} of {WIZARD_STEPS.length} · {progressPercent}% Complete
              </span>
            </div>
            <h1 className="font-display text-xl font-semibold tracking-tight text-frost sm:text-2xl">
              {currentStep.questionTitle}
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-frost-muted sm:text-sm">
              {currentStep.questionSubtitle}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">
            <span className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 font-mono text-xs text-frost-muted tabular-nums">
              {items.length} {items.length === 1 ? "part" : "parts"} selected
            </span>
          </div>
        </div>

        {/* Animated Ember Progress Bar */}
        <div
          role="progressbar"
          aria-label="Build questionnaire progress"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-ember to-ember-bright transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Clickable Step Rail */}
        <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {WIZARD_STEPS.map((st, idx) => {
            const isCurrent = idx === stepIndex;
            const hasPart =
              st.categorySlug && items.some((i) => i.component.category.slug === st.categorySlug);
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => goToStep(idx)}
                className={cn(
                  "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  isCurrent
                    ? "border-ember-bright bg-ember text-white"
                    : hasPart
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:border-emerald-400"
                      : idx < stepIndex
                        ? "border-white/20 bg-white/[0.06] text-frost hover:border-white/40"
                        : "border-white/10 bg-transparent text-frost-subtle hover:border-white/25 hover:text-frost",
                )}
              >
                <span className="font-mono text-[10px]">{idx + 1}.</span>
                <span>{st.shortLabel}</span>
                {hasPart && !isCurrent ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Step Body */}
      <div className="relative z-10 p-4 pb-6 sm:p-6">
        {/* STEP 1: CUSTOMER DETAILS ONLY */}
        {currentStep.kind === "contact" ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="wizard-full-name" className="text-xs font-medium text-frost-muted">
                  Full Name <span className="text-ember-bright">*</span>
                </label>
                <Input
                  id="wizard-full-name"
                  value={customer.fullName}
                  onChange={(e) => setCustomer((c) => ({ ...c, fullName: e.target.value }))}
                  placeholder="e.g. Aarav Sharma"
                  className="border-white/15 bg-obsidian-panel text-frost placeholder:text-frost-subtle"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="wizard-phone" className="text-xs font-medium text-frost-muted">
                  Phone / WhatsApp Number <span className="text-ember-bright">*</span>
                </label>
                <Input
                  id="wizard-phone"
                  type="tel"
                  value={customer.phone}
                  onChange={(e) => setCustomer((c) => ({ ...c, phone: e.target.value }))}
                  placeholder="e.g. +91 98765 43210"
                  className="border-white/15 bg-obsidian-panel text-frost placeholder:text-frost-subtle"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="wizard-email" className="text-xs font-medium text-frost-muted">
                  Email ID <span className="text-ember-bright">*</span>
                </label>
                <Input
                  id="wizard-email"
                  type="email"
                  value={customer.email}
                  onChange={(e) => setCustomer((c) => ({ ...c, email: e.target.value }))}
                  placeholder="e.g. name@example.com"
                  className="border-white/15 bg-obsidian-panel text-frost placeholder:text-frost-subtle"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="wizard-location" className="text-xs font-medium text-frost-muted">
                  City / Location (Optional)
                </label>
                <Input
                  id="wizard-location"
                  value={customer.location}
                  onChange={(e) => setCustomer((c) => ({ ...c, location: e.target.value }))}
                  placeholder="e.g. Bengaluru, Chennai, Mumbai"
                  className="border-white/15 bg-obsidian-panel text-frost placeholder:text-frost-subtle"
                />
              </div>
            </div>

            {!isCustomerAuthenticated ? (
              <p className="text-xs text-frost-muted">
                Have a BuildMyRig account?{" "}
                <Link
                  href="/login?next=/builder"
                  className="font-semibold text-ember-soft hover:text-ember-bright hover:underline"
                >
                  Sign in to autofill your saved details
                </Link>
                , or edit directly above.
              </p>
            ) : null}

            {contactError ? (
              <p
                role="alert"
                className="rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs font-medium text-red-200"
              >
                {contactError}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* SPLIT-SCREEN RIG STUDIO FOR STEPS 2–11 (PURPOSE + ALL HARDWARE CATEGORIES) */}
        {currentStep.kind !== "contact" && currentStep.kind !== "summary" ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Mobile Compact Collapsible Rig Checklist */}
            <div className="lg:hidden">
              <button
                type="button"
                onClick={() => setMobileRigOpen((v) => !v)}
                aria-expanded={mobileRigOpen}
                className="flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl border border-white/15 bg-obsidian-panel px-4 py-2.5 text-left text-xs font-semibold text-frost"
              >
                <span className="inline-flex items-center gap-2">
                  <Layers className="h-4 w-4 text-ember-bright" aria-hidden="true" />
                  <span>
                    Your Custom Rig ({items.length} {items.length === 1 ? "part" : "parts"})
                  </span>
                </span>
                {mobileRigOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-frost-muted" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-frost-muted" aria-hidden="true" />
                )}
              </button>

              {mobileRigOpen ? (
                <div className="mt-2 space-y-1.5 rounded-2xl border border-white/12 bg-obsidian-panel/90 p-3">
                  {rigChecklistSlots.map((slot) => {
                    const isActive = slot.idx === stepIndex;
                    const first = slot.picked[0]?.component;
                    return (
                      <button
                        key={slot.step.id}
                        type="button"
                        onClick={() => goToStep(slot.idx)}
                        className={cn(
                          "flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left text-xs",
                          isActive
                            ? "border-ember-bright bg-ember/20 text-frost"
                            : first
                              ? "border-emerald-500/30 bg-emerald-500/10 text-frost"
                              : "border-white/10 bg-obsidian text-frost-muted",
                        )}
                      >
                        <span className="font-semibold">{slot.step.shortLabel}</span>
                        <span className="truncate text-[11px] text-frost-muted">
                          {first
                            ? `${getBrandVisualProfile(first.brand).displayName} ${first.modelName}`
                            : slot.step.optional
                              ? "Optional"
                              : "Select"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            {/* Desktop Left Sticky Rig Rail */}
            <aside className="hidden lg:sticky lg:top-20 lg:col-span-4 lg:flex lg:flex-col lg:gap-3 lg:self-start">
              <div className="rounded-2xl border border-white/12 bg-obsidian-panel/95 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-wider text-ember-soft">
                      Live Rig Checklist
                    </p>
                    <p className="font-display text-sm font-semibold text-frost">
                      {buildName || "BuildMyRig Custom PC"}
                    </p>
                  </div>
                  <Badge
                    variant={
                      !hasProcessorSelected && evaluation.findings.length === 0
                        ? "neutral"
                        : evaluation.overallOutcome === "COMPATIBLE"
                          ? "success"
                          : evaluation.overallOutcome === "INCOMPATIBLE"
                            ? "error"
                            : "warning"
                    }
                  >
                    {!hasProcessorSelected && evaluation.findings.length === 0
                      ? "Pick CPU"
                      : evaluation.overallOutcome === "COMPATIBLE"
                        ? "Compatible"
                        : evaluation.overallOutcome === "INCOMPATIBLE"
                          ? "Conflict"
                          : "Needs Review"}
                  </Badge>
                </div>

                <div className="space-y-1.5">
                  {rigChecklistSlots.map((slot) => {
                    const isActive = slot.idx === stepIndex;
                    const first = slot.picked[0]?.component;
                    const extraCount = slot.picked.length > 1 ? slot.picked.length - 1 : 0;
                    return (
                      <button
                        key={slot.step.id}
                        type="button"
                        onClick={() => goToStep(slot.idx)}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors",
                          isActive
                            ? "border-ember-bright bg-obsidian-surface text-frost shadow-[0_0_0_1px_#ff6a3d]"
                            : first
                              ? "border-emerald-500/30 bg-emerald-500/10 text-frost hover:border-emerald-400/60"
                              : "border-white/10 bg-obsidian text-frost-muted hover:border-white/25 hover:text-frost",
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-semibold text-frost">
                            {slot.step.shortLabel}
                            {extraCount > 0 ? ` (+${extraCount})` : ""}
                          </p>
                          <p className="truncate text-[11px] text-frost-muted">
                            {first
                              ? `${getBrandVisualProfile(first.brand).displayName} ${first.modelName}`
                              : slot.step.optional
                                ? "Optional · Skippable"
                                : "Pending selection"}
                          </p>
                        </div>
                        {first ? (
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-emerald-400"
                            aria-hidden="true"
                          />
                        ) : isActive ? (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-ember-bright" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {items.length > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => goToStep(WIZARD_STEPS.length - 1)}
                    className="min-h-10 w-full justify-between rounded-xl bg-white/[0.08] px-3.5 text-xs font-semibold text-frost hover:bg-white/15"
                  >
                    <span>Jump to PDF &amp; WhatsApp</span>
                    <ArrowRight className="h-3.5 w-3.5 text-ember-bright" aria-hidden="true" />
                  </Button>
                ) : null}
              </div>
            </aside>

            {/* Right Focused Active Step Stage */}
            <div className="min-w-0 space-y-5 lg:col-span-8">
              {/* STEP 2: PC PURPOSE (NUKEPC STYLE CARDS) */}
              {currentStep.kind === "purpose" ? (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                            "group flex flex-col justify-between gap-3 rounded-2xl border p-4 text-left transition-[transform,border-color,background-color,box-shadow] duration-200 motion-reduce:transition-none",
                            active
                              ? "border-ember-bright bg-obsidian-surface shadow-[0_0_0_1px_#ff6a3d,0_14px_30px_-14px_rgba(255,106,61,0.5)]"
                              : "border-white/12 bg-obsidian-panel/90 hover:-translate-y-0.5 hover:border-ember-bright/60 motion-reduce:hover:translate-y-0",
                          )}
                        >
                          <div className="flex w-full items-center justify-between">
                            <span className="font-mono text-xs text-ember-soft">0{idx + 1}</span>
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
                            <p className="font-display text-base font-semibold text-frost">
                              {PC_BUILD_PURPOSE_LABELS[pKey]}
                            </p>
                            <p className="text-[11px] font-medium text-ember-soft">{meta.badge}</p>
                            <p className="text-xs leading-relaxed text-frost-muted">
                              {meta.detail}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                        Apps, Games or Special Requirements (Optional)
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

              {/* STEPS 3-12: RAM CAPACITY GATE, PRIMARY/SECONDARY STORAGE, BRAND SQUARES & TOP 3 PICKS */}
              {currentStep.kind === "category" ||
              currentStep.kind === "storage" ||
              currentStep.kind === "peripherals" ? (
                <div className="space-y-5">
                  {selectedCpu ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-100">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <ShieldCheck
                          className="h-4 w-4 shrink-0 text-emerald-300"
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-emerald-200">Matched to:</span>
                        <span className="truncate font-medium text-frost">
                          {selectedCpu.brand} {selectedCpu.modelName}
                          {selectedCpu.socket ? ` (${selectedCpu.socket})` : ""}
                        </span>
                        {selectedMobo && currentStep.categorySlug !== "motherboard" ? (
                          <span className="truncate text-emerald-200/80">
                            · {selectedMobo.brand} {selectedMobo.modelName}
                          </span>
                        ) : null}
                      </div>
                      <span className="shrink-0 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
                        Compatible Parts Only
                      </span>
                    </div>
                  ) : null}

                  {currentStep.categorySlug !== "processor" && !hasProcessorSelected ? (
                    <div className="flex flex-col gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5 text-xs text-amber-100 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-0.5">
                        <p className="font-semibold text-amber-200">Processor Not Selected Yet</p>
                        <p className="text-amber-100/90">
                          Pick your Intel or AMD Processor first so Motherboard, RAM, Cooler, GPU,
                          Storage, and Cabinet compatibility verifies against your CPU.
                        </p>
                      </div>
                      {processorStepIndex >= 0 ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => goToStep(processorStepIndex)}
                          className="min-h-10 shrink-0 rounded-full border-amber-400/50 bg-obsidian text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
                        >
                          Select Processor
                        </Button>
                      ) : null}
                    </div>
                  ) : null}

                  {hasBlockingConflict ? (
                    <div
                      role="alert"
                      className="flex flex-col gap-2.5 rounded-2xl border border-red-500/45 bg-red-500/15 p-3.5 text-xs text-red-100 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1.5">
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
                          Clear Conflicting Parts
                        </Button>
                      ) : null}
                    </div>
                  ) : null}

                  {/* RAM SIZE SUB-QUESTION (4 GB / 8 GB / 16 GB / 32 GB) */}
                  {currentStep.categorySlug === "ram" ? (
                    <div className="space-y-3 rounded-2xl border border-white/12 bg-obsidian-panel/75 p-4">
                      <div>
                        <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-ember-soft">
                          1. Choose RAM Memory Size
                        </h3>
                        <p className="text-xs text-frost-muted">
                          Pick how much memory you need first, then choose your favorite brand.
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
                              <p className="text-[11px] leading-snug text-frost-muted">
                                {opt.hint}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {/* STORAGE TYPE (SSD vs HARD DISK) + CAPACITY SUB-QUESTIONS */}
                  {currentStep.kind === "storage" ? (
                    <div className="space-y-4 rounded-2xl border border-white/12 bg-obsidian-panel/75 p-4">
                      {/* Q1: Drive Type */}
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-ember-soft">
                              1. Choose Drive Type (
                              {isPrimaryStorageStep ? "Main Drive" : "Backup Drive"})
                            </h3>
                            <p className="text-xs text-frost-muted">
                              {isPrimaryStorageStep
                                ? "SSD makes your PC boot in seconds. Hard Disk gives more space for less."
                                : "Pick Extra SSD or Hard Disk, or click Skip in the bottom bar."}
                            </p>
                          </div>
                          {isSecondaryStorageStep ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => goToStep(stepIndex + 1)}
                              className="min-h-11 rounded-full border-white/25 bg-obsidian text-xs text-frost hover:bg-white/12"
                            >
                              Skip Secondary Storage →
                            </Button>
                          ) : null}
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {STORAGE_TYPE_OPTIONS.map((opt) => {
                            const currentType = isPrimaryStorageStep
                              ? primaryStorageType
                              : secondaryStorageType;
                            const active = currentType === opt.type;
                            return (
                              <button
                                key={opt.type}
                                type="button"
                                onClick={() => {
                                  if (isPrimaryStorageStep) {
                                    setPrimaryStorageType(opt.type);
                                  } else {
                                    setSecondaryStorageType(opt.type);
                                  }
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
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-2 font-display text-base font-semibold text-frost">
                                    <HardDrive
                                      className="h-4 w-4 text-ember-bright"
                                      aria-hidden="true"
                                    />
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
                      </div>

                      {/* Q2: Storage Capacity (256 GB / 512 GB / 1 TB / 2 TB) */}
                      {isPrimaryStorageStep || secondaryStorageType ? (
                        <div className="space-y-2 border-t border-white/10 pt-3">
                          <h4 className="font-display text-xs font-semibold uppercase tracking-wider text-frost">
                            2. Choose Storage Capacity
                          </h4>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
                            {STORAGE_SIZE_OPTIONS.filter(
                              (opt) => !opt.secondaryOnly || isSecondaryStorageStep,
                            ).map((opt) => {
                              const activeType = isPrimaryStorageStep
                                ? primaryStorageType
                                : secondaryStorageType;
                              const activeTier = isPrimaryStorageStep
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
                                    if (isPrimaryStorageStep) {
                                      setPrimaryStorageTier(opt.tier);
                                    } else {
                                      setSecondaryStorageTier(opt.tier);
                                    }
                                    setSelectedBrandKey(null);
                                    setStepPage(1);
                                    setShowAllModels(false);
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

                  {/* Peripheral Category Switcher Tabs */}
                  {currentStep.kind === "peripherals" ? (
                    <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-4">
                      {PERIPHERAL_TABS.map((tab) => {
                        const hasPicked = items.some((i) => i.component.category.slug === tab.slug);
                        return (
                          <button
                            key={tab.slug}
                            type="button"
                            onClick={() => selectPeripheralTab(tab.slug)}
                            className={cn(
                              "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                              activePeripheralSlug === tab.slug
                                ? "border-ember-bright bg-ember text-white"
                                : hasPicked
                                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                                  : "border-white/15 bg-obsidian-panel text-frost-muted hover:border-white/35 hover:text-frost",
                            )}
                          >
                            <span>{tab.label}</span>
                            {hasPicked ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}

                  {/* Active Selection Banner for this Step */}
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
                          <p className="text-xs font-semibold text-emerald-300">
                            Picked for {currentStep.shortLabel}
                          </p>
                          <p className="truncate font-display text-sm font-semibold text-frost">
                            {activeStepSelectedItems[0]!.component.brand}{" "}
                            {activeStepSelectedItems[0]!.component.modelName}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-3 py-1 text-[11px] font-semibold text-emerald-200">
                        Selected
                      </span>
                    </div>
                  ) : null}

                  {/* Gate & Beginner Helper States for RAM / Storage */}
                  {showRamSizeGate ? (
                    <div className="rounded-2xl border border-dashed border-ember/50 bg-obsidian-panel/70 p-6 text-center">
                      <Layers className="mx-auto h-7 w-7 text-ember-bright" aria-hidden="true" />
                      <h3 className="mt-2 font-display text-base font-semibold text-frost">
                        Select 4 GB, 8 GB, 16 GB or 32 GB Above
                      </h3>
                      <p className="mx-auto mt-1 max-w-md text-xs text-frost-muted">
                        Once you pick your memory size, we&apos;ll show matching RAM brands and our
                        Best 3 compatible choices.
                      </p>
                    </div>
                  ) : currentStep.kind === "storage" && !activeCategorySlug ? (
                    <div className="rounded-2xl border border-dashed border-ember/50 bg-obsidian-panel/70 p-6 text-center">
                      <HardDrive className="mx-auto h-7 w-7 text-ember-bright" aria-hidden="true" />
                      <h3 className="mt-2 font-display text-base font-semibold text-frost">
                        {isSecondaryStorageStep && !secondaryStorageType
                          ? "Pick Extra SSD, Hard Disk (HDD), or Skip"
                          : "Choose Storage Size (256 GB, 512 GB, 1 TB or 2 TB) Above"}
                      </h3>
                      <p className="mx-auto mt-1 max-w-md text-xs text-frost-muted">
                        Pick your drive type and capacity above to see matching brands and our Best
                        3 picks.
                      </p>
                    </div>
                  ) : activeHddSmallTierConflict ? (
                    <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-5 text-center space-y-3">
                      <p className="font-display text-sm font-semibold text-frost">
                        Hard Disks (HDD) start at 1 TB capacity
                      </p>
                      <p className="mx-auto max-w-md text-xs text-frost-muted">
                        256 GB and 512 GB drives are solid-state (SSD). Switch to SSD for faster{" "}
                        {activeCapacityTier}, or pick 1 TB for a Hard Disk.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            if (isPrimaryStorageStep) setPrimaryStorageType("ssd");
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
                            if (isPrimaryStorageStep) setPrimaryStorageTier("1TB");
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
                      {/* 1. HORIZONTAL LEFT-TO-RIGHT SWIPE BRAND LOGO CARDS */}
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-ember-soft">
                              {currentStep.requireBrandFirst
                                ? "1. Choose Processor Brand"
                                : currentStep.kind === "storage"
                                  ? "3. Swipe & Filter by Brand Logo"
                                  : "Swipe & Filter by Brand Logo (Optional)"}
                            </h3>
                            <p className="text-xs text-frost-muted">
                              {selectedBrandKey
                                ? `Showing ${getBrandVisualProfile(selectedBrandKey).displayName}. Tap again to view all brands.`
                                : "Swipe left or right to browse brand logos, or pick from Best 3 below."}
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
                                className="min-h-11 rounded-full border-white/20 bg-white/[0.06] text-xs text-frost hover:bg-white/15"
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
                            {currentStep.categorySlug === "ram" && selectedRamTier === "4GB" ? (
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                <span>
                                  4 GB kits use DDR4, while your selected motherboard/CPU requires
                                  DDR5 (8 GB+).
                                </span>
                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={() => setSelectedRamTier("16GB")}
                                  className="min-h-11 shrink-0 rounded-full bg-ember px-4 text-xs font-semibold text-white hover:bg-ember-hover"
                                >
                                  Switch to 16 GB (Recommended)
                                </Button>
                              </div>
                            ) : (
                              "No matching compatible brands found for this exact filter."
                            )}
                          </div>
                        ) : (
                          <div className="relative">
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
                          </div>
                        )}
                      </div>

                      <span className="nk-rule" aria-hidden="true" />

                      {/* 2. SIMPLE VIEW BY DEFAULT (BEST 3 PICKS) + ON-DEMAND FULL CATALOG */}
                      {showBrandGateOnStep ? (
                        <div className="rounded-2xl border border-dashed border-ember/50 bg-obsidian-panel/70 p-6 text-center">
                          <Cpu className="mx-auto h-8 w-8 text-ember-bright" aria-hidden="true" />
                          <h3 className="mt-2 font-display text-base font-semibold text-frost">
                            Select AMD or Intel Above to See Processors
                          </h3>
                          <p className="mx-auto mt-1 max-w-md text-xs text-frost-muted">
                            Tap Intel or AMD above to see your Best 3 CPUs.
                          </p>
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

                          {/* Clean Switch: Best 3 Recommended vs Browse All Models + Search */}
                          <div className="flex flex-col gap-3 rounded-2xl border border-white/12 bg-obsidian-panel/80 p-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="inline-flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setShowAllModels(false);
                                  setStepSearch("");
                                }}
                                className={cn(
                                  "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                                  !showAllModels && !stepSearch.trim()
                                    ? "border-ember-bright bg-ember text-white"
                                    : "border-white/15 bg-obsidian text-frost-muted hover:text-frost",
                                )}
                              >
                                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Best 3 Picks</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setShowAllModels(true)}
                                className={cn(
                                  "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                                  showAllModels || stepSearch.trim().length > 0
                                    ? "border-ember-bright bg-ember text-white"
                                    : "border-white/15 bg-obsidian text-frost-muted hover:text-frost",
                                )}
                              >
                                <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>
                                  All Models ({stepData?.pagination.total ?? listItems.length})
                                </span>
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
                                className="min-h-10 w-full rounded-full border border-white/15 bg-obsidian pl-8 pr-3 text-xs text-frost placeholder:text-frost-subtle focus-visible:border-ember-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-bright"
                              />
                            </div>
                          </div>

                          {!showAllModels && !stepSearch.trim() ? (
                            <>
                              {/* BEST 3 SIMPLE VIEW */}
                              {stepLoading || isPendingStepItems ? (
                                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                                  {Array.from({ length: 3 }).map((_, idx) => (
                                    <div
                                      key={idx}
                                      className="h-44 animate-pulse rounded-2xl border border-white/10 bg-obsidian-panel"
                                    />
                                  ))}
                                </div>
                              ) : topRecs.length > 0 ? (
                                <div className="space-y-3">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="font-display text-base font-semibold text-frost">
                                      Best 3{" "}
                                      {selectedBrandKey
                                        ? `${getBrandVisualProfile(selectedBrandKey).displayName} `
                                        : ""}
                                      Picks
                                      {activeCapacityTier ? ` · ${activeCapacityTier}` : ""}
                                    </h3>
                                    <span className="text-xs text-frost-muted">
                                      Tap &quot;Select &amp; Next&quot; to move fast
                                    </span>
                                  </div>

                                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                                    {topRecs.map((entry, idx) =>
                                      renderCandidateCard(entry, {
                                        label:
                                          idx === 0
                                            ? "#1 Best Pick"
                                            : idx === 1
                                              ? "#2 Great Fit"
                                              : "#3 Value Pick",
                                        highlight: idx === 0,
                                      }),
                                    )}
                                  </div>
                                </div>
                              ) : null}

                              {/* Single Clean Trigger for Full Catalogue */}
                              {stepData && stepData.pagination.total > topRecs.length ? (
                                <div className="flex flex-col gap-2 rounded-2xl border border-white/12 bg-obsidian-panel/70 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                                  <p className="text-xs text-frost-muted">
                                    Want to compare more options?{" "}
                                    <span className="font-semibold text-frost">
                                      {stepData.pagination.total} compatible models
                                    </span>{" "}
                                    available.
                                  </p>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setShowAllModels(true)}
                                    className="min-h-10 shrink-0 rounded-full border-white/25 bg-obsidian-surface px-4 text-xs font-semibold text-frost hover:bg-white/12"
                                  >
                                    <Grid3X3
                                      className="h-3.5 w-3.5 text-ember-bright"
                                      aria-hidden="true"
                                    />
                                    <span>Browse All {stepData.pagination.total}</span>
                                  </Button>
                                </div>
                              ) : null}
                            </>
                          ) : (
                            /* ALL MATCHING MODELS VIEW */
                            <div className="space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-frost-muted">
                                  Compatible{" "}
                                  {selectedBrandKey
                                    ? `${getBrandVisualProfile(selectedBrandKey).displayName} `
                                    : ""}
                                  Models ({stepData?.pagination.total ?? listItems.length})
                                </h3>
                                <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">
                                  Hardware Compatibility Filtered ✓
                                </span>
                              </div>

                              {stepLoading || isPendingStepItems ? (
                                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                  {Array.from({ length: 4 }).map((_, idx) => (
                                    <div
                                      key={idx}
                                      className="h-40 animate-pulse rounded-2xl border border-white/10 bg-obsidian-panel"
                                    />
                                  ))}
                                </div>
                              ) : listItems.length === 0 ? (
                                <div className="rounded-2xl border border-white/12 bg-obsidian-panel/70 p-6 text-center space-y-2">
                                  <p className="text-sm font-medium text-frost">
                                    No compatible models found for this filter.
                                  </p>
                                  <p className="text-xs text-frost-muted">
                                    Try picking a different size, clearing the brand filter, or
                                    selecting another brand above.
                                  </p>
                                </div>
                              ) : (
                                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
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
                                    Page {stepData.pagination.page} of{" "}
                                    {stepData.pagination.totalPages}
                                  </span>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={
                                      stepPage >= stepData.pagination.totalPages || stepLoading
                                    }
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
            </div>
          </div>
        ) : null}

        {/* FINAL STEP: PREMIUM BRANDED PDF REPORT + WHATSAPP SHOP HANDOFF */}
        {currentStep.kind === "summary" ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Left 7 cols: Visual Build Summary & Parts */}
              <div className="space-y-4 lg:col-span-7">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/12 bg-obsidian-panel p-4 space-y-1.5">
                    <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-ember-soft">
                      <User className="h-3.5 w-3.5" aria-hidden="true" />
                      Customer Profile
                    </p>
                    <p className="font-display text-base font-semibold text-frost">
                      {customer.fullName || "Customer details incomplete"}
                    </p>
                    <p className="text-xs text-frost-muted">{customer.phone || "-"}</p>
                    <p className="text-xs text-frost-muted">{customer.email || "-"}</p>
                    {customer.location ? (
                      <p className="inline-flex items-center gap-1 text-xs text-frost-subtle">
                        <MapPin className="h-3 w-3" aria-hidden="true" />
                        {customer.location}
                      </p>
                    ) : null}
                  </div>

                  <div className="rounded-2xl border border-ember/40 bg-obsidian-surface p-4 space-y-1.5">
                    <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-ember-soft">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Build &amp; Compatibility
                    </p>
                    <p className="font-display text-base font-semibold text-frost">
                      {purpose ? PC_BUILD_PURPOSE_LABELS[purpose] : "Custom Rig"}
                    </p>
                    <p className="text-xs text-frost-muted">
                      Status:{" "}
                      <span className="font-semibold text-frost">
                        {evaluation.findings.length > 0
                          ? `${evaluation.overallOutcome} (${evaluation.compatibleFindings.length} checks verified)`
                          : "Select Processor & parts"}
                      </span>
                    </p>
                    <p className="font-mono text-xs text-ember-soft tabular-nums">
                      {items.length} {items.length === 1 ? "part" : "parts"} selected
                    </p>
                    <p className="text-[11px] text-frost-subtle">
                      Ref: {reportRef} · Zero Commercial Prices
                    </p>
                  </div>
                </div>

                {/* Selected Components with Brand Visuals */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-frost-muted">
                      Selected Hardware ({items.length})
                    </h3>
                    <Link
                      href="/visualizer?from=wizard"
                      className="inline-flex items-center gap-1 text-xs font-medium text-ember-soft hover:underline"
                    >
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Preview in 3D Visualizer</span>
                    </Link>
                  </div>

                  {items.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-white/20 p-6 text-center text-sm text-frost-muted">
                      No components selected yet. Use the step tabs above to select your processor
                      and hardware.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {items.map((entry) => (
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
                          <span className="shrink-0 font-mono text-xs text-frost-muted tabular-nums">
                            x{entry.quantity}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right 5 cols: Branded PDF + Shop WhatsApp Handoff */}
              <div className="space-y-4 rounded-2xl border border-ember/50 bg-obsidian-surface p-5 lg:col-span-5">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-ember/20 px-2.5 py-0.5 text-[11px] font-semibold text-ember-soft">
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    Premium Branded Report &amp; Shop Handoff
                  </span>
                  <h3 className="font-display text-lg font-semibold text-frost">
                    Export PDF &amp; Send to Shop WhatsApp
                  </h3>
                  <p className="text-xs leading-relaxed text-frost-muted">
                    Download your colorful branded BuildMyRig specification PDF (zero commercial
                    pricing) and send it directly to an approved shop&apos;s WhatsApp number.
                  </p>
                </div>

                {/* Verified Approved Local Shop Selector inside Final Step (Required when shops exist) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-display text-sm font-semibold text-frost">
                      <Store className="h-4 w-4 text-ember-bright" aria-hidden="true" />
                      Approved Local Shop <span className="text-ember-bright">*</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      Verified Shops Only
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-frost-muted">
                    Select your preferred verified shop to attach your PDF specification and send on
                    WhatsApp. All approved shops stock the complete Master Catalogue.
                  </p>

                  {approvedShops.length > 0 ? (
                    <div
                      role="radiogroup"
                      aria-label="Select approved local shop"
                      className="max-h-56 space-y-2 overflow-y-auto pr-1"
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
                      No approved shops are active right now. Check back once partner shops are
                      verified.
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

                {/* Action Buttons */}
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
                    disabled={
                      pdfGenerating ||
                      items.length === 0 ||
                      hasBlockingConflict ||
                      (approvedShops.length > 0 && !activeShopOption)
                    }
                    onClick={handleDownloadPdf}
                    className="bmr-cta-glow min-h-12 w-full justify-between rounded-xl bg-ember px-4 text-sm font-semibold text-white hover:bg-ember-hover"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {pdfGenerating ? "Generating Branded PDF…" : "Download Branded PDF Report"}
                      </span>
                    </span>
                    <span className="font-mono text-xs">.PDF</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={
                      pdfGenerating ||
                      items.length === 0 ||
                      hasBlockingConflict ||
                      (approvedShops.length > 0 && !activeShopOption)
                    }
                    onClick={handleNativeSharePdf}
                    className="min-h-11 w-full justify-center gap-2 rounded-xl border-white/20 bg-white/[0.06] text-xs font-semibold text-frost hover:bg-white/12"
                  >
                    <Share2 className="h-4 w-4 text-ember-bright" aria-hidden="true" />
                    <span>Share PDF File Directly (Mobile WhatsApp)</span>
                  </Button>

                  {whatsAppUrl ? (
                    <a
                      href={whatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-500"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Open WhatsApp Chat ({activeShopOption?.name})</span>
                    </a>
                  ) : (
                    <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                      <AlertTriangle className="mb-1 h-4 w-4 text-amber-300" aria-hidden="true" />
                      {activeShopOption
                        ? "This shop has not published a verified WhatsApp number yet."
                        : "Select a verified local shop above to export your PDF and open WhatsApp chat."}
                    </div>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    onClick={async () => {
                      await navigator.clipboard.writeText(whatsAppMessageText);
                      setCopiedWhatsApp(true);
                      toast.success("Formatted WhatsApp build message copied.");
                      window.setTimeout(() => setCopiedWhatsApp(false), 2500);
                    }}
                    className="min-h-10 w-full justify-center gap-2 rounded-xl border-white/15 bg-obsidian text-xs text-frost-muted hover:text-frost"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {copiedWhatsApp ? "Copied Build Message!" : "Copy Formatted WhatsApp Message"}
                    </span>
                  </Button>

                  {onSaveBuild && activeShopOption && isCustomerAuthenticated ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saving || items.length === 0}
                      onClick={() => void onSaveBuild(activeShopOption.slug)}
                      className="min-h-11 w-full justify-center gap-2 rounded-xl border-ember/50 bg-ember/10 text-xs font-semibold text-ember-soft hover:bg-ember/20"
                    >
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      <span>{saving ? "Saving Build…" : "Save Build to My Account"}</span>
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Viewport-Fixed Bottom Command Dock (footer and mobile dock both hide on /builder) */}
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
                {activeStepSelectedItems.length > 0
                  ? ` · ${activeStepSelectedItems[0]!.component.brand} ${activeStepSelectedItems[0]!.component.modelName}`
                  : ""}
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
                  onClick={() => goToStep(stepIndex + 1)}
                  className="min-h-11 rounded-full border-white/25 bg-obsidian-panel px-3.5 text-xs font-medium text-frost hover:bg-white/12 sm:px-4"
                >
                  <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Skip</span>
                </Button>
              ) : null}

              {stepIndex < WIZARD_STEPS.length - 1 ? (
                <Button
                  type="button"
                  onClick={validateStepAndAdvance}
                  className="bmr-cta-glow min-h-11 rounded-full bg-ember px-4 text-xs font-semibold text-white hover:bg-ember-hover sm:px-6 sm:text-sm"
                >
                  <span className="sm:hidden">Next: {nextStepShortLabel}</span>
                  <span className="hidden sm:inline">
                    {currentStep.kind === "contact"
                      ? "Next: Select Purpose"
                      : currentStep.kind === "purpose"
                        ? "Next: Choose Processor"
                        : `Next: ${nextStepShortLabel}`}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={
                    pdfGenerating ||
                    items.length === 0 ||
                    hasBlockingConflict ||
                    (approvedShops.length > 0 && !activeShopOption)
                  }
                  onClick={handleDownloadPdf}
                  className="bmr-cta-glow min-h-11 rounded-full bg-ember px-4 text-xs font-semibold text-white hover:bg-ember-hover sm:px-6 sm:text-sm"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{pdfGenerating ? "Building PDF…" : "Download PDF"}</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
