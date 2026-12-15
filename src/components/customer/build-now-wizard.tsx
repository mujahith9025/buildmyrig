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
  ChevronUp,
  Code2,
  Copy,
  Cpu,
  Download,
  FileText,
  Film,
  Gamepad2,
  Grid3X3,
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
  Zap,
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
import { formatCompactCardSpecs } from "@/lib/catalogue/spec-sections";
import type { WizardStepCandidateItem } from "@/lib/recommendations/engine";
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
  timeline: string;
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
  initialAutofill: CustomerEnquiryAutofillDto | null;
  isCustomerAuthenticated: boolean;
  onSelectComponent: (component: PublicComponentDto) => void;
  onRemoveComponent: (componentId: string) => void;
  onSaveBuild?: () => Promise<void>;
  saving?: boolean;
}

interface WizardStepDef {
  id: string;
  shortLabel: string;
  questionTitle: string;
  questionSubtitle: string;
  kind: "contact" | "purpose" | "category" | "peripherals" | "summary";
  categorySlug?: string;
  optional?: boolean;
  requireBrandFirst?: boolean;
}

const WIZARD_STEPS: readonly WizardStepDef[] = [
  {
    id: "contact",
    shortLabel: "Details",
    questionTitle: "Tell us where to send your build report",
    questionSubtitle:
      "Enter your contact details so your premium specification PDF and shop enquiry carry the right customer brief.",
    kind: "contact",
  },
  {
    id: "purpose",
    shortLabel: "Purpose",
    questionTitle: "What will you use this custom PC for?",
    questionSubtitle:
      "Choose your primary workload so our compatibility and recommendation engine prioritizes the right hardware balance.",
    kind: "purpose",
  },
  {
    id: "processor",
    shortLabel: "Processor",
    questionTitle: "First, choose your Processor brand",
    questionSubtitle:
      "Select a CPU brand square below (AMD or Intel) to reveal compatible processors tailored to your workload.",
    kind: "category",
    categorySlug: "processor",
    requireBrandFirst: true,
  },
  {
    id: "motherboard",
    shortLabel: "Motherboard",
    questionTitle: "Pick your compatible Motherboard",
    questionSubtitle:
      "Review our Best 3 socket- and memory-matched recommendations right away, or filter by motherboard brand logo below.",
    kind: "category",
    categorySlug: "motherboard",
  },
  {
    id: "ram",
    shortLabel: "RAM",
    questionTitle: "Choose Memory (RAM) kit & brand",
    questionSubtitle:
      "Matched to your motherboard DDR generation, frequency headroom, and target workload capacity.",
    kind: "category",
    categorySlug: "ram",
  },
  {
    id: "gpu",
    shortLabel: "Graphics",
    questionTitle: "Do you want a dedicated Graphics Card (GPU)?",
    questionSubtitle:
      "Pick from our Top 3 GPU choices or explore board-partner brands—or skip if your CPU's integrated graphics suffices.",
    kind: "category",
    categorySlug: "gpu",
    optional: true,
  },
  {
    id: "ssd",
    shortLabel: "Storage",
    questionTitle: "Select your Primary SSD Storage",
    questionSubtitle:
      "Fast NVMe Gen4/Gen5 or SATA solid-state storage matched to your motherboard slots and project capacity.",
    kind: "category",
    categorySlug: "ssd",
  },
  {
    id: "cpu-cooler",
    shortLabel: "Cooler",
    questionTitle: "Keep thermals silent with a CPU Cooler",
    questionSubtitle:
      "Air tower and AIO liquid coolers verified against your processor socket. Skip if using an included box cooler.",
    kind: "category",
    categorySlug: "cpu-cooler",
    optional: true,
  },
  {
    id: "psu",
    shortLabel: "SMPS / PSU",
    questionTitle: "Power your build safely (SMPS / PSU)",
    questionSubtitle:
      "Recommendations guarantee 25% transient spike headroom above your configured CPU + GPU peak load.",
    kind: "category",
    categorySlug: "psu",
  },
  {
    id: "cabinet",
    shortLabel: "Cabinet",
    questionTitle: "Choose your PC Case / Cabinet",
    questionSubtitle:
      "Filtered automatically for your motherboard form factor, GPU card length, and CPU cooler clearance.",
    kind: "category",
    categorySlug: "cabinet",
  },
  {
    id: "peripherals",
    shortLabel: "Add-ons",
    questionTitle: "Add Monitors, Fans & Peripherals (Optional)",
    questionSubtitle:
      "Explore monitors, HDDs, case fans, keyboards, mice, headsets, Wi-Fi/Bluetooth cards, UPS, OS, and accessories.",
    kind: "peripherals",
    optional: true,
  },
  {
    id: "summary",
    shortLabel: "PDF & Send",
    questionTitle: "Your Custom PC Report is Ready",
    questionSubtitle:
      "Download your branded, colorful PDF build specification and share it directly with an approved shop over WhatsApp.",
    kind: "summary",
  },
];

const PERIPHERAL_TABS: ReadonlyArray<{ slug: string; label: string }> = [
  { slug: "monitor", label: "Monitor" },
  { slug: "hdd", label: "HDD" },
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
    badge: "High FPS & Low Latency",
    detail: "Prioritizes gaming GPU frame pacing, high-boost/X3D CPUs, airflow & DDR5.",
  },
  STREAMING: {
    icon: Radio,
    badge: "Dual-Encode & Acoustics",
    detail: "Balances multi-core multitasking with hardware video encode and quiet fans.",
  },
  VIDEO_EDITING: {
    icon: Film,
    badge: "VRAM & NVMe Scratch",
    detail: "Prioritizes 4K/8K timeline memory, 12GB+ GPU acceleration & fast NVMe drives.",
  },
  RENDERING_3D: {
    icon: Box,
    badge: "Sustained Compute",
    detail: "Optimizes high core count, sustained thermal cooling, 64GB RAM & PSU headroom.",
  },
  PROGRAMMING_DEV: {
    icon: Code2,
    badge: "Fast Compiles & Containers",
    detail: "High memory bandwidth, multi-thread CPUs & reliable NVMe storage.",
  },
  OFFICE_PRODUCTIVITY: {
    icon: Laptop,
    badge: "Quiet Everyday Efficiency",
    detail: "Cool acoustics, integrated graphics options & dependable compact hardware.",
  },
  GENERAL_USE: {
    icon: Sparkles,
    badge: "Balanced Home Desktop",
    detail: "Well-rounded daily computing, media, browsing & future upgrade flexibility.",
  },
  OTHER: {
    icon: Wrench,
    badge: "Custom Specialized Rig",
    detail: "Tell us your exact software stack and hardware needs in the notes below.",
  },
};

const TIMELINE_OPTIONS = [
  "Ready to buy now",
  "This week",
  "Within 30 days",
  "Just planning / comparing",
] as const;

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
  onSaveBuild,
  saving = false,
}: BuildNowWizardProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [customer, setCustomer] = useState<WizardCustomerDetails>(() => ({
    fullName: initialAutofill?.fullName ?? "",
    email: initialAutofill?.email ?? "",
    phone: initialAutofill?.phone ?? "",
    location: initialAutofill?.city ?? "",
    timeline: TIMELINE_OPTIONS[0],
  }));
  const [contactError, setContactError] = useState<string | null>(null);
  const [purposeError, setPurposeError] = useState<string | null>(null);

  // Target shop override (uses pre-selected shop or lets user choose inside wizard)
  const [chosenShopSlug, setChosenShopSlug] = useState<string>(selectedShop?.slug ?? "");

  // Active category picker state inside component steps
  const wizardTopRef = useRef<HTMLElement | null>(null);
  const [activePeripheralSlug, setActivePeripheralSlug] = useState<string>("monitor");
  const [selectedBrandKey, setSelectedBrandKey] = useState<string | null>(null);
  const [stepSearch, setStepSearch] = useState("");
  const [compatibleOnly, setCompatibleOnly] = useState(true);
  const [stepPage, setStepPage] = useState(1);
  const [showAllModels, setShowAllModels] = useState(false);
  const [showAllBrands, setShowAllBrands] = useState(false);
  const [mobileRigOpen, setMobileRigOpen] = useState(false);
  const [stepLoading, setStepLoading] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [stepData, setStepData] = useState<WizardStepPicksResponseDto | null>(null);

  // PDF & WhatsApp Handoff State
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [lastPdfFile, setLastPdfFile] = useState<File | null>(null);
  const [reportRef] = useState(
    () =>
      `BMR-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`,
  );
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);

  const currentStep = WIZARD_STEPS[stepIndex]!;
  const activeCategorySlug =
    currentStep.kind === "category"
      ? currentStep.categorySlug!
      : currentStep.kind === "peripherals"
        ? activePeripheralSlug
        : null;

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

  function scrollWizardToTop() {
    if (typeof window === "undefined") return;
    window.requestAnimationFrame(() => {
      wizardTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function goToStep(nextIndex: number) {
    const clamped = Math.max(0, Math.min(WIZARD_STEPS.length - 1, nextIndex));
    setStepIndex(clamped);
    setSelectedBrandKey(null);
    setStepSearch("");
    setStepPage(1);
    setShowAllModels(false);
    setShowAllBrands(false);
    setMobileRigOpen(false);
    scrollWizardToTop();
  }

  function selectPeripheralTab(slug: string) {
    setActivePeripheralSlug(slug);
    setSelectedBrandKey(null);
    setStepSearch("");
    setStepPage(1);
    setShowAllModels(false);
    setShowAllBrands(false);
  }

  // Fetch brands, Top 3 picks, and paginated items for the active hardware step
  useEffect(() => {
    if (!activeCategorySlug) return;
    const controller = new AbortController();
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
        if (!res.ok || !json.ok || !json.data) {
          setStepError(json.error?.message ?? "Unable to load hardware choices.");
          return;
        }
        setStepData(json.data);
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setStepError("Network error loading components.");
        }
      } finally {
        setStepLoading(false);
      }
    }, 120);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeCategorySlug,
    selectedBrandKey,
    stepSearch,
    purpose,
    activeShopOption?.slug,
    selectedIdsSignature,
    compatibleOnly,
    stepPage,
  ]);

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

  function handleSelectAndAdvance(comp: PublicComponentDto) {
    onSelectComponent(comp);
    const profile = getBrandVisualProfile(comp.brand);
    toast.success(`${profile.displayName} ${comp.modelName} selected.`);
    if (currentStep.kind !== "peripherals" && stepIndex < WIZARD_STEPS.length - 1) {
      goToStep(stepIndex + 1);
    }
  }

  function handleBack() {
    setContactError(null);
    setPurposeError(null);
    goToStep(stepIndex - 1);
  }

  const activeStepSelectedItems = useMemo(() => {
    if (!activeCategorySlug) return [];
    return items.filter((i) => i.component.category.slug === activeCategorySlug);
  }, [activeCategorySlug, items]);

  async function buildPdfFile(): Promise<File | null> {
    if (items.length === 0) {
      toast.error("Add at least one component before exporting your PDF report.");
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

    setPdfGenerating(true);
    try {
      const res = await fetch("/api/v1/builder/report-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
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
            timeline: customer.timeline,
            notes: purposeNotes.trim() || null,
          },
          items: items.map((i) => ({
            componentId: i.component.id,
            quantity: i.quantity,
          })),
        }),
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
    const file = lastPdfFile ?? (await buildPdfFile());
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
    `Timeline: ${customer.timeline}`,
    "",
    `*Selected Components (${items.length})*`,
    ...items.map(
      (i, idx) =>
        `${idx + 1}. [${i.component.category.name}] ${i.component.brand} ${i.component.modelName} x${i.quantity}`,
    ),
    "",
    `Compatibility: ${evaluation.overallOutcome} | Est. Load: ${evaluation.estimatedLoadWatts}W | Recommended PSU: ${evaluation.recommendedPsuWatts}W`,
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

  const brandList = stepData?.brands ?? [];
  const topRecs = stepData?.topRecommendations ?? [];
  const listItems = stepData?.items ?? [];

  function renderCandidateCard(
    entry: WizardStepCandidateItem,
    rankBadge?: { label: string; highlight?: boolean },
  ) {
    const comp = entry.component;
    const isSelected = items.some((i) => i.component.id === comp.id);
    const profile = getBrandVisualProfile(comp.brand);
    const specs = formatCompactCardSpecs(comp).slice(0, 4);

    return (
      <div
        key={comp.id}
        className={cn(
          "group flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-all duration-200 motion-reduce:transition-none",
          isSelected
            ? "border-ember-bright bg-obsidian-surface shadow-[0_0_0_1px_#ff6a3d,0_14px_30px_-14px_rgba(255,106,61,0.55)]"
            : rankBadge?.highlight
              ? "border-ember/50 bg-obsidian-surface/90 hover:border-ember-bright"
              : "border-white/12 bg-obsidian-panel/90 hover:border-white/30",
        )}
      >
        <div className="space-y-3">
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
                ? "Compatible"
                : entry.compatibilityOutcome === "INCOMPATIBLE"
                  ? "Conflict"
                  : "Review"}
            </Badge>
          </div>

          <div className="flex items-start gap-3">
            <ComponentVisualMedia
              brand={comp.brand}
              categorySlug={comp.category.slug}
              modelName={comp.modelName}
              primaryImageUrl={comp.primaryImageUrl}
              size="md"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <h4 className="font-display text-sm font-semibold leading-snug text-frost sm:text-base break-words">
                {comp.modelName}
              </h4>
              <p className="font-mono text-[11px] text-frost-subtle">{comp.skuCode}</p>
            </div>
          </div>

          {specs.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {specs.map((sp) => (
                <span
                  key={sp}
                  className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] text-frost-muted"
                >
                  {sp}
                </span>
              ))}
            </div>
          ) : null}

          {entry.whyRecommended.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {entry.whyRecommended.map((why) => (
                <span
                  key={why}
                  className="inline-flex items-center gap-1 rounded-full bg-ember/15 px-2 py-0.5 text-[10px] font-medium text-ember-soft"
                >
                  <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                  {why}
                </span>
              ))}
            </div>
          ) : null}

          {entry.compatibilityOutcome !== "COMPATIBLE" ? (
            <p className="text-[11px] leading-relaxed text-amber-300/90">
              {entry.compatibilityNote}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          <span className="text-[11px] text-frost-muted">
            {entry.availabilityStatus === "AVAILABLE"
              ? "In Selected Shop Stock"
              : entry.availabilityStatus === "LIMITED"
                ? "Limited Shop Stock"
                : "Master Catalogue"}
          </span>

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
                  <span>Selected</span>
                </Button>
                {currentStep.kind !== "peripherals" && stepIndex < WIZARD_STEPS.length - 1 ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => goToStep(stepIndex + 1)}
                    className="bmr-cta-glow min-h-10 rounded-full bg-ember px-3.5 text-xs font-semibold text-white hover:bg-ember-hover"
                  >
                    <span>Next Step</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                ) : null}
              </>
            ) : currentStep.kind === "peripherals" ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onSelectComponent(comp);
                  toast.success(`${profile.displayName} ${comp.modelName} added to your build.`);
                }}
                className="bmr-cta-glow min-h-10 rounded-full bg-ember px-4 text-xs font-semibold text-white hover:bg-ember-hover"
              >
                <span>Add Add-on</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    onSelectComponent(comp);
                    toast.success(`${profile.displayName} ${comp.modelName} selected.`);
                  }}
                  className="min-h-10 rounded-full border-white/25 bg-obsidian-panel px-3 text-xs font-medium text-frost hover:bg-white/12"
                >
                  <span>Select</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleSelectAndAdvance(comp)}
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
    picked: st.categorySlug
      ? items.filter((i) => i.component.category.slug === st.categorySlug)
      : st.kind === "peripherals"
        ? items.filter((i) => PERIPHERAL_TABS.some((t) => t.slug === i.component.category.slug))
        : [],
  })).filter((entry) => entry.step.kind === "category" || entry.step.kind === "peripherals");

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
            <h2 className="font-display text-xl font-semibold tracking-tight text-frost sm:text-2xl">
              {currentStep.questionTitle}
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-frost-muted sm:text-sm">
              {currentStep.questionSubtitle}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">
            <span className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 font-mono text-xs text-frost-muted tabular-nums">
              {items.length} parts · {evaluation.recommendedPsuWatts}W PSU Rec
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
        <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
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
                  "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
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
        {/* STEP 1: CUSTOMER DETAILS & SHOP */}
        {currentStep.kind === "contact" ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="wizard-full-name"
                    className="text-xs font-medium text-frost-muted"
                  >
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

              <div className="space-y-2">
                <p className="text-xs font-medium text-frost-muted">
                  When are you planning to buy?
                </p>
                <div className="flex flex-wrap gap-2">
                  {TIMELINE_OPTIONS.map((tl) => (
                    <button
                      key={tl}
                      type="button"
                      onClick={() => setCustomer((c) => ({ ...c, timeline: tl }))}
                      className={cn(
                        "min-h-10 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                        customer.timeline === tl
                          ? "border-ember-bright bg-ember text-white"
                          : "border-white/15 bg-obsidian-panel text-frost-muted hover:border-white/35 hover:text-frost",
                      )}
                    >
                      {tl}
                    </button>
                  ))}
                </div>
              </div>

              {contactError ? (
                <p
                  role="alert"
                  className="rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs font-medium text-red-200"
                >
                  {contactError}
                </p>
              ) : null}
            </div>

            <div className="space-y-3 rounded-2xl border border-white/12 bg-obsidian-panel/80 p-4 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-display text-sm font-semibold text-frost">
                  <Store className="h-4 w-4 text-ember-bright" aria-hidden="true" />
                  Approved Local Shop (Optional)
                </span>
                <Link
                  href="/shops"
                  className="text-xs font-medium text-ember-soft hover:text-ember-bright hover:underline"
                >
                  Explore Shops
                </Link>
              </div>
              <p className="text-xs leading-relaxed text-frost-muted">
                Choose a shop now to inspect local availability and send your final PDF
                specification straight to their WhatsApp number—or configure first using the full
                2,176-part Master Catalogue.
              </p>

              {approvedShops.length > 0 ? (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  <button
                    type="button"
                    onClick={() => setChosenShopSlug("")}
                    className={cn(
                      "flex w-full items-center justify-between rounded-xl border p-3 text-left text-xs transition-colors",
                      !chosenShopSlug
                        ? "border-ember-bright bg-obsidian-surface text-frost"
                        : "border-white/10 bg-obsidian text-frost-muted hover:border-white/30",
                    )}
                  >
                    <div>
                      <p className="font-semibold text-frost">Full Master Catalogue (All Brands)</p>
                      <p className="text-[11px] text-frost-subtle">
                        Pick parts freely, attach shop later
                      </p>
                    </div>
                    {!chosenShopSlug ? <Check className="h-4 w-4 text-ember-bright" /> : null}
                  </button>
                  {approvedShops.map((shop) => (
                    <button
                      key={shop.id}
                      type="button"
                      onClick={() => setChosenShopSlug(shop.slug)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-xl border p-3 text-left text-xs transition-colors",
                        chosenShopSlug === shop.slug
                          ? "border-ember-bright bg-obsidian-surface text-frost"
                          : "border-white/10 bg-obsidian text-frost-muted hover:border-white/30",
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-frost">{shop.name}</p>
                        <p className="truncate text-[11px] text-frost-subtle">
                          {shop.city}, {shop.state}
                          {shop.whatsappDisplay ? " · WhatsApp Ready" : ""}
                        </p>
                      </div>
                      {chosenShopSlug === shop.slug ? (
                        <Check className="h-4 w-4 shrink-0 text-ember-bright" />
                      ) : null}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-white/10 bg-obsidian/70 p-3 text-xs text-frost-muted">
                  Configuring with the{" "}
                  <span className="font-semibold text-frost">
                    Master Catalogue (2,176 verified parts)
                  </span>
                  . You can export your branded PDF report right away and send it once shops go
                  live.
                </div>
              )}
            </div>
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
                    Your Custom Rig ({items.length} parts · {evaluation.recommendedPsuWatts}W PSU)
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
                      evaluation.overallOutcome === "COMPATIBLE"
                        ? "success"
                        : evaluation.overallOutcome === "INCOMPATIBLE"
                          ? "error"
                          : "warning"
                    }
                  >
                    {evaluation.recommendedPsuWatts}W PSU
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
                            "group flex flex-col justify-between gap-3 rounded-2xl border p-4 text-left transition-all duration-200 motion-reduce:transition-none",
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

              {/* STEPS 3-11: BRAND SQUARE VISUALS + TOP 3 COMPATIBILITY RECOMMENDATIONS + ON-DEMAND FULL CATALOG */}
              {(currentStep.kind === "category" || currentStep.kind === "peripherals") &&
              activeCategorySlug ? (
                <div className="space-y-5">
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
                    <div className="flex flex-col gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3 min-w-0">
                        <ComponentVisualMedia
                          brand={activeStepSelectedItems[0]!.component.brand}
                          categorySlug={activeStepSelectedItems[0]!.component.category.slug}
                          modelName={activeStepSelectedItems[0]!.component.modelName}
                          primaryImageUrl={activeStepSelectedItems[0]!.component.primaryImageUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-emerald-300">
                            Selected for {activeStepSelectedItems[0]!.component.category.name}
                          </p>
                          <p className="truncate font-display text-sm font-semibold text-frost">
                            {activeStepSelectedItems[0]!.component.brand}{" "}
                            {activeStepSelectedItems[0]!.component.modelName}
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={validateStepAndAdvance}
                        className="bmr-cta-glow min-h-10 shrink-0 rounded-full bg-ember px-4 text-xs font-semibold text-white hover:bg-ember-hover"
                      >
                        <span>Continue to {nextStepShortLabel ?? "Summary"}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : null}

                  {/* 1. SQUARE BRAND LOGO CARDS */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-ember-soft">
                          {currentStep.requireBrandFirst
                            ? "1. Choose Processor Brand"
                            : "1. Filter by Brand Logo (Optional)"}
                        </h3>
                        <p className="text-xs text-frost-muted">
                          {selectedBrandKey
                            ? `Showing ${getBrandVisualProfile(selectedBrandKey).displayName} models. Tap again to compare all brands.`
                            : "Tap any brand square to filter compatible choices instantly."}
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
                            className="min-h-9 rounded-full border-white/20 bg-white/[0.06] text-xs text-frost hover:bg-white/15"
                          >
                            All Brands ({brandList.length})
                          </Button>
                        ) : null}
                        {brandList.length > 8 && !currentStep.requireBrandFirst ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setShowAllBrands((v) => !v)}
                            className="min-h-9 rounded-full border-white/20 bg-obsidian-panel text-xs text-frost hover:bg-white/12"
                          >
                            {showAllBrands
                              ? "Fewer Brands"
                              : `Show All Brands (${brandList.length})`}
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    {stepLoading && brandList.length === 0 ? (
                      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
                        {Array.from({ length: 6 }).map((_, idx) => (
                          <div
                            key={idx}
                            className="aspect-square animate-pulse rounded-2xl border border-white/10 bg-obsidian-panel"
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
                        {brandList
                          .slice(0, currentStep.requireBrandFirst || showAllBrands ? 24 : 8)
                          .map((br) => (
                            <BrandSquareCard
                              key={br.brandKey}
                              brand={br.brandLabel}
                              totalCount={br.totalCount}
                              compatibleCount={br.compatibleCount}
                              stockedCount={br.stockedCount}
                              selected={selectedBrandKey === br.brandKey}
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

                  {/* 2. SIMPLE VIEW BY DEFAULT (BEST 3 PICKS) + ON-DEMAND FULL CATALOG */}
                  {showBrandGateOnStep ? (
                    <div className="rounded-2xl border border-dashed border-ember/50 bg-obsidian-panel/70 p-6 text-center">
                      <Cpu className="mx-auto h-8 w-8 text-ember-bright" aria-hidden="true" />
                      <h3 className="mt-2 font-display text-base font-semibold text-frost">
                        Select AMD or Intel Above to Unlock Processors
                      </h3>
                      <p className="mx-auto mt-1 max-w-md text-xs text-frost-muted">
                        Click one of the processor brand square tiles above to view only that
                        brand&apos;s CPUs along with our Top 3 recommendations for{" "}
                        <span className="font-semibold text-ember-soft">
                          {purpose ? PC_BUILD_PURPOSE_LABELS[purpose] : "your build"}
                        </span>
                        .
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
                            placeholder="Quick search model or spec..."
                            aria-label="Quick search hardware model or specification"
                            className="min-h-10 w-full rounded-full border border-white/15 bg-obsidian pl-8 pr-3 text-xs text-frost placeholder:text-frost-subtle focus:border-ember-bright focus:outline-none"
                          />
                        </div>
                      </div>

                      {!showAllModels && !stepSearch.trim() ? (
                        <>
                          {/* BEST 3 SIMPLE VIEW */}
                          {topRecs.length > 0 ? (
                            <div className="space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="font-display text-base font-semibold text-frost">
                                  2. Best 3{" "}
                                  {selectedBrandKey
                                    ? `${getBrandVisualProfile(selectedBrandKey).displayName} `
                                    : ""}
                                  Choices for{" "}
                                  {purpose ? PC_BUILD_PURPOSE_LABELS[purpose] : "Your Rig"}
                                </h3>
                                <span className="text-xs text-frost-muted">
                                  Click &quot;Select &amp; Next&quot; to jump straight ahead
                                </span>
                              </div>

                              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                                {topRecs.map((entry, idx) =>
                                  renderCandidateCard(entry, {
                                    label:
                                      idx === 0
                                        ? "#1 Best Choice"
                                        : idx === 1
                                          ? "#2 Strong Match"
                                          : "#3 Top Alternative",
                                    highlight: idx === 0,
                                  }),
                                )}
                              </div>
                            </div>
                          ) : null}

                          {/* Single Clean Trigger for Full Catalogue */}
                          {stepData && stepData.pagination.total > topRecs.length ? (
                            <div className="flex flex-col gap-2 rounded-2xl border border-white/12 bg-obsidian-panel/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                              <div>
                                <p className="text-sm font-semibold text-frost">
                                  Want to explore every option?
                                </p>
                                <p className="text-xs text-frost-muted">
                                  View all {stepData.pagination.total} compatible models with full
                                  specifications and non-strict override toggle.
                                </p>
                              </div>
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => setShowAllModels(true)}
                                className="min-h-11 shrink-0 rounded-full border-white/25 bg-obsidian-surface px-5 text-xs font-semibold text-frost hover:bg-white/12"
                              >
                                <Grid3X3 className="h-4 w-4 text-ember-bright" aria-hidden="true" />
                                <span>Browse All {stepData.pagination.total} Models</span>
                              </Button>
                            </div>
                          ) : null}
                        </>
                      ) : (
                        /* ALL MATCHING MODELS VIEW */
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-frost-muted">
                              All{" "}
                              {selectedBrandKey
                                ? `${getBrandVisualProfile(selectedBrandKey).displayName} `
                                : ""}
                              Models ({stepData?.pagination.total ?? listItems.length})
                            </h3>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setCompatibleOnly((v) => !v);
                                  setStepPage(1);
                                }}
                                aria-pressed={compatibleOnly}
                                className={cn(
                                  "min-h-10 rounded-full border px-3 text-xs font-medium transition-colors",
                                  compatibleOnly
                                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                                    : "border-white/15 bg-obsidian-panel text-frost-muted",
                                )}
                              >
                                {compatibleOnly ? "Compatible Only ✓" : "Showing All Parts"}
                              </button>
                            </div>
                          </div>

                          {stepLoading ? (
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                              {Array.from({ length: 4 }).map((_, idx) => (
                                <div
                                  key={idx}
                                  className="h-44 animate-pulse rounded-2xl border border-white/10 bg-obsidian-panel"
                                />
                              ))}
                            </div>
                          ) : listItems.length === 0 ? (
                            <div className="rounded-2xl border border-white/12 bg-obsidian-panel/70 p-6 text-center">
                              <p className="text-sm font-medium text-frost">
                                No models matched your current filter in this category.
                              </p>
                              <p className="mt-1 text-xs text-frost-muted">
                                Try clearing your search/brand filter or toggling &quot;Showing All
                                Parts&quot; to inspect non-matching sockets/clearances.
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
                      <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                      Power &amp; Compatibility
                    </p>
                    <p className="font-display text-base font-semibold text-frost">
                      {purpose ? PC_BUILD_PURPOSE_LABELS[purpose] : "Custom Rig"}
                    </p>
                    <p className="text-xs text-frost-muted">
                      Status:{" "}
                      <span className="font-semibold text-frost">{evaluation.overallOutcome}</span>
                    </p>
                    <p className="font-mono text-xs text-ember-soft tabular-nums">
                      Peak {evaluation.estimatedLoadWatts}W · PSU Rec{" "}
                      {evaluation.recommendedPsuWatts}W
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
                      href="/visualizer"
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

                {/* Shop Selector inside Final Step */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="wizard-summary-shop"
                    className="text-xs font-medium text-frost-muted"
                  >
                    Destination Shop
                  </label>
                  <select
                    id="wizard-summary-shop"
                    value={chosenShopSlug}
                    onChange={(e) => setChosenShopSlug(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-white/15 bg-obsidian px-3 text-xs text-frost"
                  >
                    <option value="">Master Specification (No specific shop selected)</option>
                    {approvedShops.map((s) => (
                      <option key={s.id} value={s.slug}>
                        {s.name} ({s.city}) {s.whatsappDisplay ? `- WA: ${s.whatsappDisplay}` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2.5 pt-1">
                  <Button
                    type="button"
                    disabled={pdfGenerating || items.length === 0}
                    onClick={handleDownloadPdf}
                    className="bmr-cta-glow min-h-12 w-full justify-between rounded-xl bg-ember px-4 text-sm font-semibold text-white hover:bg-ember-hover"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {pdfGenerating
                          ? "Generating Branded PDF..."
                          : "Download Branded PDF Report"}
                      </span>
                    </span>
                    <span className="font-mono text-xs">.PDF</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={pdfGenerating || items.length === 0}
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
                        : "Select an approved shop with WhatsApp above (or copy the build message below after downloading your PDF)."}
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

                  {onSaveBuild && selectedShop && isCustomerAuthenticated ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saving || items.length === 0}
                      onClick={() => void onSaveBuild()}
                      className="min-h-11 w-full justify-center gap-2 rounded-xl border-ember/50 bg-ember/10 text-xs font-semibold text-ember-soft hover:bg-ember/20"
                    >
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      <span>{saving ? "Saving Build..." : "Save Build to My Account"}</span>
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Fixed/Sticky Viewport-Pinned Bottom Command Dock (clears Mobile Bottom Nav cleanly) */}
      <div className="sticky bottom-[92px] z-30 mx-2 mb-3 rounded-2xl border border-ember/45 bg-[#0b0b0b]/95 px-3 py-2.5 text-frost shadow-[0_18px_40px_-12px_rgba(0,0,0,0.85)] backdrop-blur-md sm:bottom-4 sm:mx-5 sm:mb-5 sm:px-5 sm:py-3">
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
              {items.length} parts · {evaluation.recommendedPsuWatts}W PSU Rec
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
                disabled={pdfGenerating || items.length === 0}
                onClick={handleDownloadPdf}
                className="bmr-cta-glow min-h-11 rounded-full bg-ember px-4 text-xs font-semibold text-white hover:bg-ember-hover sm:px-6 sm:text-sm"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>{pdfGenerating ? "Building PDF..." : "Download PDF"}</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
