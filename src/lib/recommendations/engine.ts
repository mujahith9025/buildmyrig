import {
  evaluateHardwareCompatibility,
  type BuilderSelectedSlotItem,
  type RuleOutcome,
} from "@/lib/compatibility";
import type { PcBuildPurpose } from "@/lib/builder/selection-rules";
import { getBrandVisualProfile, normalizeBrandKey } from "@/lib/catalogue/brand-registry";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import { matchesComponentSearchTokens } from "@/lib/validation/search";
import type { PublicComponentDto } from "@/services/catalogue.service";
import type { ShopItemAvailability } from "@/types/database.types";

export interface AlternativeComponentSuggestion {
  component: PublicComponentDto;
  compatibilityOutcome: RuleOutcome;
  compatibilitySummary: string;
  availabilityStatus: ShopItemAvailability | "NOT_STOCKED";
  selectableAtShop: boolean;
  technicalDifferences: string[];
  limitations: string[];
  rankScore: number;
}

export interface SmartBuildRecommendation {
  recommendationKey: string;
  ruleCode: string;
  categorySlug: string;
  actionType: "ADD" | "REPLACE" | "UPGRADE" | "ALTERNATIVE";
  priority: "HIGH" | "MEDIUM" | "LOW";
  suggestedComponent: PublicComponentDto;
  targetComponentId: string | null;
  targetComponentLabel: string | null;
  relatedComponents: string[];
  compatibilityOutcome: RuleOutcome;
  availabilityStatus: ShopItemAvailability | "NOT_STOCKED";
  reason: string;
  specImprovement: string;
  limitations: string[];
  customerDecision: "ACCEPTED" | "REJECTED" | null;
}

export interface SmartRecommendationEvaluation {
  purposeEvaluated: PcBuildPurpose | null;
  recommendations: SmartBuildRecommendation[];
  ruleLimitationsNotice: string;
}

function getAvailabilityRank(status: ShopItemAvailability | "NOT_STOCKED"): number {
  switch (status) {
    case "AVAILABLE":
      return 50;
    case "LIMITED":
      return 35;
    case "OUT_OF_STOCK":
      return 10;
    case "TEMPORARILY_UNAVAILABLE":
      return 5;
    case "NOT_STOCKED":
      return 0;
    case "DISCONTINUED":
      return -100;
  }
}

function isSelectableAvailability(status: ShopItemAvailability | "NOT_STOCKED"): boolean {
  return status === "AVAILABLE" || status === "LIMITED";
}

function summarizeSpecDiffs(target: PublicComponentDto, candidate: PublicComponentDto): string[] {
  const diffs: string[] = [];
  if (target.socket && candidate.socket && target.socket !== candidate.socket) {
    diffs.push(`Socket: ${target.socket} -> ${candidate.socket}`);
  }
  if (
    target.ddrGeneration &&
    candidate.ddrGeneration &&
    target.ddrGeneration !== candidate.ddrGeneration
  ) {
    diffs.push(`Memory Gen: ${target.ddrGeneration} -> ${candidate.ddrGeneration}`);
  }
  if (
    typeof target.specs?.cores === "number" &&
    typeof candidate.specs?.cores === "number" &&
    target.specs.cores !== candidate.specs.cores
  ) {
    const delta = candidate.specs.cores - target.specs.cores;
    diffs.push(
      `Cores: ${target.specs.cores} -> ${candidate.specs.cores} (${delta > 0 ? "+" : ""}${delta})`,
    );
  }
  if (
    typeof target.specs?.vramGb === "number" &&
    typeof candidate.specs?.vramGb === "number" &&
    target.specs.vramGb !== candidate.specs.vramGb
  ) {
    diffs.push(`VRAM: ${target.specs.vramGb} GB -> ${candidate.specs.vramGb} GB`);
  }
  if (
    typeof target.specs?.totalCapacityGb === "number" &&
    typeof candidate.specs?.totalCapacityGb === "number" &&
    target.specs.totalCapacityGb !== candidate.specs.totalCapacityGb
  ) {
    diffs.push(
      `Capacity: ${target.specs.totalCapacityGb} GB -> ${candidate.specs.totalCapacityGb} GB`,
    );
  }
  if (
    typeof target.specs?.capacityGb === "number" &&
    typeof candidate.specs?.capacityGb === "number" &&
    target.specs.capacityGb !== candidate.specs.capacityGb
  ) {
    diffs.push(`Storage: ${target.specs.capacityGb} GB -> ${candidate.specs.capacityGb} GB`);
  }
  if (
    target.wattageRating !== null &&
    candidate.wattageRating !== null &&
    target.wattageRating !== candidate.wattageRating
  ) {
    diffs.push(`Rated Power: ${target.wattageRating}W -> ${candidate.wattageRating}W`);
  }
  return diffs;
}

/**
 * Evaluates candidate replacements for a target component against the customer's active build
 * compatibility rules and selected-shop availability. Never recommends DISCONTINUED SKUs.
 */
export function findCompatibleAlternatives(params: {
  target: PublicComponentDto;
  candidates: PublicComponentDto[];
  buildItems: BuilderSelectedSlotItem[];
  purpose?: PcBuildPurpose | null;
  limit?: number;
}): AlternativeComponentSuggestion[] {
  const { target, candidates, buildItems, purpose = null, limit = 6 } = params;
  const targetSlug = target.category.slug;

  const baseOtherItems = buildItems.filter(
    (item) => item.component.id !== target.id && item.component.category.slug !== targetSlug,
  );

  const ranked: AlternativeComponentSuggestion[] = [];

  for (const candidate of candidates) {
    if (candidate.id === target.id || candidate.category.slug !== targetSlug) continue;

    const availabilityStatus: ShopItemAvailability | "NOT_STOCKED" =
      candidate.shopAvailability?.status ?? "NOT_STOCKED";
    if (availabilityStatus === "DISCONTINUED") continue;

    const simulatedBuild = [...baseOtherItems, { component: candidate, quantity: 1 }];
    const evalReport = evaluateHardwareCompatibility(simulatedBuild, purpose);

    const candidateFindings = evalReport.findings.filter((f) =>
      f.componentsInvolved.some((inv) => inv.id === candidate.id),
    );
    const hasHardConflict = candidateFindings.some((f) => f.status === "INCOMPATIBLE");
    if (hasHardConflict) {
      // Strictly avoid recommending physically/electrically incompatible alternatives
      continue;
    }

    const needsReviewFindings = candidateFindings.filter((f) => f.status === "NEEDS_REVIEW");
    const outcome: RuleOutcome = needsReviewFindings.length > 0 ? "NEEDS_REVIEW" : "COMPATIBLE";

    const compatScore = outcome === "COMPATIBLE" ? 100 : 60;
    const availScore = getAvailabilityRank(availabilityStatus);
    const limitations = [
      ...needsReviewFindings.map((f) => f.explanation),
      ...(availabilityStatus === "OUT_OF_STOCK" || availabilityStatus === "TEMPORARILY_UNAVAILABLE"
        ? [`Selected shop status is ${availabilityStatus.replace(/_/g, " ")}.`]
        : availabilityStatus === "NOT_STOCKED"
          ? ["Not currently listed in your selected shop's inventory."]
          : []),
    ];

    const compatibilitySummary =
      outcome === "COMPATIBLE"
        ? "Verified compatible with your current build configuration."
        : `Requires review: ${needsReviewFindings.map((f) => f.ruleName).join(", ")}.`;

    ranked.push({
      component: candidate,
      compatibilityOutcome: outcome,
      compatibilitySummary,
      availabilityStatus,
      selectableAtShop: isSelectableAvailability(availabilityStatus),
      technicalDifferences: summarizeSpecDiffs(target, candidate),
      limitations,
      rankScore: compatScore + availScore,
    });
  }

  return assertCustomerPricePrivacy(
    ranked.sort((a, b) => b.rankScore - a.rankScore).slice(0, limit),
  );
}

/**
 * Transparent deterministic rule-based Smart Recommendation Engine.
 * Inspects PC purpose, current build slots, compatibility findings, PSU headroom, and
 * selected-shop availability without inventing benchmarks or auto-mutating saved builds.
 */
export function evaluateSmartRecommendations(params: {
  items: BuilderSelectedSlotItem[];
  purpose?: PcBuildPurpose | null;
  candidatesByCategory: Record<string, PublicComponentDto[]>;
  decisionMap?: Map<string, "ACCEPTED" | "REJECTED">;
}): SmartRecommendationEvaluation {
  const { items, purpose = null, candidatesByCategory, decisionMap } = params;
  const evaluation = evaluateHardwareCompatibility(items, purpose);
  const recommendations: SmartBuildRecommendation[] = [];

  const findSlot = (slug: string) => items.filter((i) => i.component.category.slug === slug);
  const cpus = findSlot("processor");
  const mobos = findSlot("motherboard");
  const rams = findSlot("ram");
  const gpus = findSlot("gpu");
  const ssds = findSlot("ssd");
  const hdds = findSlot("hdd");
  const psus = findSlot("psu");
  const cabinets = findSlot("cabinet");
  const coolers = findSlot("cpu-cooler");
  const monitors = findSlot("monitor");

  const pushRecommendation = (rec: Omit<SmartBuildRecommendation, "customerDecision">) => {
    const decision = decisionMap?.get(rec.recommendationKey) ?? null;
    if (decision === "REJECTED") {
      // Allow inspection later? Keep visible with customerDecision status or filter?
      // Returning with customerDecision lets customer UI filter active vs dismissed clearly
    }
    recommendations.push({
      ...rec,
      customerDecision: decision,
    });
  };

  // Helper to pick best compatible available candidate from category list
  const pickBestCandidate = (
    categorySlug: string,
    predicate: (c: PublicComponentDto) => boolean,
  ): {
    candidate: PublicComponentDto;
    outcome: RuleOutcome;
    availability: ShopItemAvailability | "NOT_STOCKED";
    limitations: string[];
  } | null => {
    const pool = candidatesByCategory[categorySlug] ?? [];
    let best: {
      candidate: PublicComponentDto;
      outcome: RuleOutcome;
      availability: ShopItemAvailability | "NOT_STOCKED";
      limitations: string[];
      score: number;
    } | null = null;

    for (const c of pool) {
      if (!predicate(c)) continue;
      const availability: ShopItemAvailability | "NOT_STOCKED" =
        c.shopAvailability?.status ?? "NOT_STOCKED";
      if (availability === "DISCONTINUED") continue;

      const simulated = [
        ...items.filter((i) => i.component.category.slug !== categorySlug),
        { component: c, quantity: 1 },
      ];
      const simEval = evaluateHardwareCompatibility(simulated, purpose);
      const itemFindings = simEval.findings.filter((f) =>
        f.componentsInvolved.some((inv) => inv.id === c.id),
      );
      if (itemFindings.some((f) => f.status === "INCOMPATIBLE")) continue;

      const reviewNotes = itemFindings
        .filter((f) => f.status === "NEEDS_REVIEW")
        .map((f) => f.explanation);
      const outcome: RuleOutcome = reviewNotes.length > 0 ? "NEEDS_REVIEW" : "COMPATIBLE";
      const score = (outcome === "COMPATIBLE" ? 100 : 50) + getAvailabilityRank(availability);

      if (!best || score > best.score) {
        const availNote =
          availability === "AVAILABLE" || availability === "LIMITED"
            ? []
            : [`Shop stock status is ${availability.replace(/_/g, " ")}.`];
        best = {
          candidate: c,
          outcome,
          availability,
          limitations: [...reviewNotes, ...availNote],
          score,
        };
      }
    }
    return best;
  };

  // Rule 1: Resolve hard conflicts first (CPU/Mobo, GPU/Cabinet, Cooler/Cabinet, PSU insufficient)
  for (const conflict of evaluation.incompatibleFindings) {
    if (conflict.ruleId === "CPU_MOBO_SOCKET" && cpus[0] && mobos[0]) {
      const pick = pickBestCandidate(
        "motherboard",
        (c) =>
          c.id !== mobos[0]!.component.id &&
          c.socket?.toUpperCase() === cpus[0]!.component.socket?.toUpperCase(),
      );
      if (pick) {
        pushRecommendation({
          recommendationKey: `REPLACE:motherboard:${pick.candidate.id}`,
          ruleCode: "RESOLVE_CPU_MOBO_SOCKET",
          categorySlug: "motherboard",
          actionType: "REPLACE",
          priority: "HIGH",
          suggestedComponent: pick.candidate,
          targetComponentId: mobos[0]!.component.id,
          targetComponentLabel: `${mobos[0]!.component.brand} ${mobos[0]!.component.modelName}`,
          relatedComponents: [`${cpus[0]!.component.brand} ${cpus[0]!.component.modelName}`],
          compatibilityOutcome: pick.outcome,
          availabilityStatus: pick.availability,
          reason: `Current motherboard socket (${mobos[0]!.component.socket}) conflicts with CPU socket ${cpus[0]!.component.socket}.`,
          specImprovement: `Matches ${cpus[0]!.component.socket} platform compatibility.`,
          limitations: pick.limitations,
        });
      }
    }

    if (conflict.ruleId === "GPU_CABINET_CLEARANCE" && gpus[0] && cabinets[0]) {
      const gpuLen = gpus[0]!.component.lengthMm ?? 320;
      const pick = pickBestCandidate(
        "cabinet",
        (c) =>
          c.id !== cabinets[0]!.component.id &&
          typeof c.specs?.maxGpuLengthMm === "number" &&
          c.specs.maxGpuLengthMm >= gpuLen,
      );
      if (pick) {
        pushRecommendation({
          recommendationKey: `REPLACE:cabinet:${pick.candidate.id}`,
          ruleCode: "RESOLVE_GPU_CLEARANCE",
          categorySlug: "cabinet",
          actionType: "REPLACE",
          priority: "HIGH",
          suggestedComponent: pick.candidate,
          targetComponentId: cabinets[0]!.component.id,
          targetComponentLabel: `${cabinets[0]!.component.brand} ${cabinets[0]!.component.modelName}`,
          relatedComponents: [`${gpus[0]!.component.brand} ${gpus[0]!.component.modelName}`],
          compatibilityOutcome: pick.outcome,
          availabilityStatus: pick.availability,
          reason: `Selected GPU (${gpuLen} mm) exceeds your current cabinet clearance.`,
          specImprovement: `Supports GPU lengths up to ${String(pick.candidate.specs?.maxGpuLengthMm ?? "?")} mm.`,
          limitations: pick.limitations,
        });
      }
    }
  }

  // Rule 2: Missing PSU or Insufficient PSU Headroom
  const curPsu = psus[0]?.component ?? null;
  const reqWatts = evaluation.recommendedPsuWatts || 450;
  if (!curPsu && items.length > 0) {
    const pick = pickBestCandidate("psu", (c) => (c.wattageRating ?? 0) >= reqWatts);
    if (pick) {
      pushRecommendation({
        recommendationKey: `ADD:psu:${pick.candidate.id}`,
        ruleCode: "ADD_REQUIRED_PSU",
        categorySlug: "psu",
        actionType: "ADD",
        priority: "HIGH",
        suggestedComponent: pick.candidate,
        targetComponentId: null,
        targetComponentLabel: null,
        relatedComponents: cpus[0]
          ? [`${cpus[0]!.component.brand} ${cpus[0]!.component.modelName}`]
          : [],
        compatibilityOutcome: pick.outcome,
        availabilityStatus: pick.availability,
        reason: `No Power Supply selected; estimated configuration headroom recommends >= ${reqWatts}W.`,
        specImprovement: `Adds ${pick.candidate.wattageRating ?? reqWatts}W PSU capacity.`,
        limitations: pick.limitations,
      });
    }
  } else if (curPsu && curPsu.wattageRating !== null && curPsu.wattageRating < reqWatts) {
    const pick = pickBestCandidate(
      "psu",
      (c) => c.id !== curPsu.id && (c.wattageRating ?? 0) >= reqWatts,
    );
    if (pick) {
      pushRecommendation({
        recommendationKey: `UPGRADE:psu:${pick.candidate.id}`,
        ruleCode: "UPGRADE_PSU_HEADROOM",
        categorySlug: "psu",
        actionType: "UPGRADE",
        priority: "HIGH",
        suggestedComponent: pick.candidate,
        targetComponentId: curPsu.id,
        targetComponentLabel: `${curPsu.brand} ${curPsu.modelName}`,
        relatedComponents: gpus[0]
          ? [`${gpus[0]!.component.brand} ${gpus[0]!.component.modelName}`]
          : [],
        compatibilityOutcome: pick.outcome,
        availabilityStatus: pick.availability,
        reason: `Current ${curPsu.wattageRating}W PSU is below the calculated ${reqWatts}W recommended tier for transient headroom.`,
        specImprovement: `Increases PSU capacity from ${curPsu.wattageRating}W to ${pick.candidate.wattageRating}W.`,
        limitations: pick.limitations,
      });
    }
  }

  // Rule 3: Dedicated GPU Suggestion for Heavy Workloads or CPUs without iGPU
  if (
    cpus[0] &&
    gpus.length === 0 &&
    (cpus[0]!.component.hasIgpu === false ||
      purpose === "GAMING" ||
      purpose === "VIDEO_EDITING" ||
      purpose === "RENDERING_3D" ||
      purpose === "STREAMING")
  ) {
    const pick = pickBestCandidate("gpu", () => true);
    if (pick) {
      pushRecommendation({
        recommendationKey: `ADD:gpu:${pick.candidate.id}`,
        ruleCode: "WORKLOAD_DEDICATED_GPU",
        categorySlug: "gpu",
        actionType: "ADD",
        priority: cpus[0]!.component.hasIgpu === false ? "HIGH" : "MEDIUM",
        suggestedComponent: pick.candidate,
        targetComponentId: null,
        targetComponentLabel: null,
        relatedComponents: [`${cpus[0]!.component.brand} ${cpus[0]!.component.modelName}`],
        compatibilityOutcome: pick.outcome,
        availabilityStatus: pick.availability,
        reason:
          cpus[0]!.component.hasIgpu === false
            ? `${cpus[0]!.component.brand} ${cpus[0]!.component.modelName} has no integrated graphics and requires a discrete GPU for display output.`
            : `Dedicated GPU improves viewport/shader capability for ${purpose ?? "graphics"} workloads beyond integrated graphics.`,
        specImprovement: `Adds ${String(pick.candidate.specs?.vramGb ?? "?")} GB VRAM discrete graphics capability.`,
        limitations: [
          ...pick.limitations,
          "Exact game FPS is not guaranteed without application benchmarks.",
        ],
      });
    }
  }

  // Rule 4: RAM Capacity Upgrade Based on Workload
  const currentRamGb = rams.reduce((sum, item) => {
    const total = Number(item.component.specs?.totalCapacityGb ?? 0);
    return sum + (Number.isFinite(total) ? total * item.quantity : 0);
  }, 0);
  const desiredRamGb =
    purpose === "VIDEO_EDITING" || purpose === "RENDERING_3D"
      ? 32
      : purpose === "GAMING" || purpose === "PROGRAMMING_DEV" || purpose === "STREAMING"
        ? 16
        : 16;

  if (rams.length > 0 && currentRamGb > 0 && currentRamGb < desiredRamGb) {
    const pick = pickBestCandidate(
      "ram",
      (c) =>
        Number(c.specs?.totalCapacityGb ?? 0) >= desiredRamGb && c.id !== rams[0]!.component.id,
    );
    if (pick) {
      pushRecommendation({
        recommendationKey: `UPGRADE:ram:${pick.candidate.id}`,
        ruleCode: "WORKLOAD_RAM_CAPACITY",
        categorySlug: "ram",
        actionType: "UPGRADE",
        priority: "MEDIUM",
        suggestedComponent: pick.candidate,
        targetComponentId: rams[0]!.component.id,
        targetComponentLabel: `${rams[0]!.component.brand} ${rams[0]!.component.modelName}`,
        relatedComponents: mobos[0]
          ? [`${mobos[0]!.component.brand} ${mobos[0]!.component.modelName}`]
          : [],
        compatibilityOutcome: pick.outcome,
        availabilityStatus: pick.availability,
        reason: `Selected RAM (${currentRamGb} GB) is below the ${desiredRamGb} GB capacity typically suited for ${purpose ?? "modern multitasking"}.`,
        specImprovement: `Upgrades memory capacity from ${currentRamGb} GB to ${String(pick.candidate.specs?.totalCapacityGb ?? desiredRamGb)} GB.`,
        limitations: pick.limitations,
      });
    }
  }

  // Rule 5: Missing SSD Storage or High-Capacity Workload Storage
  const totalSsdGb = ssds.reduce(
    (sum, item) => sum + Number(item.component.specs?.capacityGb ?? 0) * item.quantity,
    0,
  );
  const targetStorageGb =
    purpose === "VIDEO_EDITING" || purpose === "RENDERING_3D" || purpose === "GAMING" ? 1000 : 500;
  if (ssds.length === 0 && hdds.length === 0 && items.length > 0) {
    const pick = pickBestCandidate(
      "ssd",
      (c) => Number(c.specs?.capacityGb ?? 0) >= targetStorageGb,
    );
    if (pick) {
      pushRecommendation({
        recommendationKey: `ADD:ssd:${pick.candidate.id}`,
        ruleCode: "ADD_PRIMARY_SSD",
        categorySlug: "ssd",
        actionType: "ADD",
        priority: "MEDIUM",
        suggestedComponent: pick.candidate,
        targetComponentId: null,
        targetComponentLabel: null,
        relatedComponents: mobos[0]
          ? [`${mobos[0]!.component.brand} ${mobos[0]!.component.modelName}`]
          : [],
        compatibilityOutcome: pick.outcome,
        availabilityStatus: pick.availability,
        reason: "No primary storage drive is selected; an SSD is essential for OS responsiveness.",
        specImprovement: `Adds ${String(pick.candidate.specs?.capacityGb ?? targetStorageGb)} GB solid-state storage.`,
        limitations: pick.limitations,
      });
    }
  } else if (ssds.length > 0 && totalSsdGb > 0 && totalSsdGb < targetStorageGb) {
    const pick = pickBestCandidate(
      "ssd",
      (c) => Number(c.specs?.capacityGb ?? 0) >= targetStorageGb,
    );
    if (pick) {
      pushRecommendation({
        recommendationKey: `UPGRADE:ssd:${pick.candidate.id}`,
        ruleCode: "WORKLOAD_SSD_CAPACITY",
        categorySlug: "ssd",
        actionType: "UPGRADE",
        priority: "LOW",
        suggestedComponent: pick.candidate,
        targetComponentId: ssds[0]!.component.id,
        targetComponentLabel: `${ssds[0]!.component.brand} ${ssds[0]!.component.modelName}`,
        relatedComponents: [],
        compatibilityOutcome: pick.outcome,
        availabilityStatus: pick.availability,
        reason: `Total SSD capacity (${totalSsdGb} GB) may fill quickly for ${purpose ?? "modern"} projects/games.`,
        specImprovement: `Expands SSD capacity to ${String(pick.candidate.specs?.capacityGb ?? targetStorageGb)} GB.`,
        limitations: pick.limitations,
      });
    }
  }

  // Rule 6: Missing CPU Cooler when processor ships without stock cooler
  if (cpus[0] && coolers.length === 0 && cpus[0]!.component.specs?.includesStockCooler === false) {
    const pick = pickBestCandidate("cpu-cooler", () => true);
    if (pick) {
      pushRecommendation({
        recommendationKey: `ADD:cpu-cooler:${pick.candidate.id}`,
        ruleCode: "ADD_REQUIRED_CPU_COOLER",
        categorySlug: "cpu-cooler",
        actionType: "ADD",
        priority: "HIGH",
        suggestedComponent: pick.candidate,
        targetComponentId: null,
        targetComponentLabel: null,
        relatedComponents: [`${cpus[0]!.component.brand} ${cpus[0]!.component.modelName}`],
        compatibilityOutcome: pick.outcome,
        availabilityStatus: pick.availability,
        reason: `${cpus[0]!.component.brand} ${cpus[0]!.component.modelName} does not include an in-box cooler.`,
        specImprovement: `Provides active CPU thermal cooling (${String(pick.candidate.specs?.coolerType ?? "Aftermarket cooler")}).`,
        limitations: pick.limitations,
      });
    }
  }

  // Rule 7: Monitor suggestion for workload when absent
  if (
    monitors.length === 0 &&
    cpus.length > 0 &&
    (purpose === "GAMING" || purpose === "VIDEO_EDITING" || purpose === "RENDERING_3D")
  ) {
    const pick = pickBestCandidate("monitor", (c) =>
      purpose === "GAMING" ? Number(c.specs?.refreshRateHz ?? 0) >= 120 : true,
    );
    if (pick) {
      pushRecommendation({
        recommendationKey: `ADD:monitor:${pick.candidate.id}`,
        ruleCode: "WORKLOAD_MONITOR_PAIRING",
        categorySlug: "monitor",
        actionType: "ADD",
        priority: "LOW",
        suggestedComponent: pick.candidate,
        targetComponentId: null,
        targetComponentLabel: null,
        relatedComponents: gpus[0]
          ? [`${gpus[0]!.component.brand} ${gpus[0]!.component.modelName}`]
          : [],
        compatibilityOutcome: pick.outcome,
        availabilityStatus: pick.availability,
        reason: `No monitor is included yet for ${purpose.replace(/_/g, " ").toLowerCase()} display output.`,
        specImprovement: `Adds ${String(pick.candidate.specs?.resolution ?? "HD")} / ${String(pick.candidate.specs?.refreshRateHz ?? "60")} Hz display.`,
        limitations: pick.limitations,
      });
    }
  }

  return assertCustomerPricePrivacy({
    purposeEvaluated: purpose,
    recommendations,
    ruleLimitationsNotice:
      "Recommendations are computed deterministically from catalogue specifications, checked compatibility rules, and current shop stock. Always review compatibility before ordering; no shop prices or synthetic benchmarks are used.",
  });
}

export interface WizardStepBrandOption {
  brandKey: string;
  brandLabel: string;
  tagline: string;
  accentHex: string;
  tier: "FLAGSHIP" | "STANDARD";
  totalCount: number;
  compatibleCount: number;
  stockedCount: number;
}

export interface WizardStepCandidateItem {
  component: PublicComponentDto;
  compatibilityOutcome: RuleOutcome;
  compatibilityNote: string;
  availabilityStatus: ShopItemAvailability | "NOT_STOCKED";
  selectableAtShop: boolean;
  whyRecommended: string[];
  score: number;
}

export interface WizardStepPicksEvaluation {
  categorySlug: string;
  brands: WizardStepBrandOption[];
  topRecommendations: WizardStepCandidateItem[];
  items: WizardStepCandidateItem[];
  totalFilteredCount: number;
}

export type EngineCapacityTier =
  "4GB" | "8GB" | "16GB" | "32GB" | "256GB" | "512GB" | "1TB" | "2TB" | "4TB+";

function extractComponentCapacityGb(component: PublicComponentDto, categorySlug: string): number {
  const specs = component.specs ?? {};
  const rawNum =
    categorySlug === "ram"
      ? Number(specs.totalCapacityGb ?? specs.capacityGb ?? 0)
      : Number(specs.capacityGb ?? specs.totalCapacityGb ?? 0);
  if (Number.isFinite(rawNum) && rawNum > 0) return rawNum;

  const text = `${component.modelName} ${component.shortSpecSummary ?? ""}`;
  const tbMatch = text.match(/\b(\d+(?:\.\d+)?)\s*TB\b/i);
  if (tbMatch) return Math.round(Number(tbMatch[1]) * 1000);
  const gbMatch = text.match(/\b(\d+)\s*GB\b/i);
  if (gbMatch) return Number(gbMatch[1]);
  return 0;
}

export function matchesWizardCapacityTier(
  component: PublicComponentDto,
  categorySlug: string,
  capacityTier: EngineCapacityTier | null | undefined,
): boolean {
  if (!capacityTier) return true;
  const gb = extractComponentCapacityGb(component, categorySlug);
  if (gb <= 0) return false;

  switch (capacityTier) {
    case "4GB":
      return gb === 4;
    case "8GB":
      return gb === 8;
    case "16GB":
      return gb === 16;
    case "32GB":
      return gb === 32;
    case "256GB":
      return gb >= 240 && gb <= 256;
    case "512GB":
      return gb >= 480 && gb <= 512;
    case "1TB":
      return gb >= 960 && gb <= 1024;
    case "2TB":
      return gb >= 1920 && gb <= 2048;
    case "4TB+":
      return gb >= 3840;
    default:
      return true;
  }
}

function scoreStepCandidate(params: {
  candidate: PublicComponentDto;
  categorySlug: string;
  purpose: PcBuildPurpose | null;
  outcome: RuleOutcome;
  availability: ShopItemAvailability | "NOT_STOCKED";
  recommendedPsuWatts: number;
}): { score: number; reasons: string[] } {
  const { candidate, categorySlug, purpose, outcome, availability, recommendedPsuWatts } = params;
  const reasons: string[] = [];
  let score = outcome === "COMPATIBLE" ? 300 : outcome === "NEEDS_REVIEW" ? 180 : -500;

  if (outcome === "COMPATIBLE") {
    reasons.push("Compatibility Verified");
  } else if (outcome === "NEEDS_REVIEW") {
    reasons.push("Verify Clearances");
  }

  const availRank = getAvailabilityRank(availability);
  score += availRank * 2;
  if (availability === "AVAILABLE") reasons.push("In Shop Stock");
  else if (availability === "LIMITED") reasons.push("Limited Stock");

  const specs = candidate.specs ?? {};
  const isHeavyCreator = purpose === "VIDEO_EDITING" || purpose === "RENDERING_3D";
  const isGamingOrStream = purpose === "GAMING" || purpose === "STREAMING";
  const isOffice = purpose === "OFFICE_PRODUCTIVITY" || purpose === "GENERAL_USE";

  if (categorySlug === "processor") {
    const cores = Number(specs.cores ?? 4);
    const boost = Number(specs.boostClockGhz ?? 4.0);
    if (candidate.socket === "AM5" || candidate.socket === "LGA1851") score += 28;
    if (isHeavyCreator || purpose === "PROGRAMMING_DEV") {
      score += cores * 4;
      if (cores >= 12) reasons.push(`${cores}-Core Compute`);
    } else if (isGamingOrStream) {
      if (/X3D/i.test(candidate.modelName)) {
        score += 45;
        reasons.push("3D V-Cache Gaming");
      }
      score += Math.round(boost * 8) + Math.min(cores, 12) * 2;
    } else if (isOffice) {
      if (candidate.hasIgpu) {
        score += 40;
        reasons.push("Integrated Graphics");
      }
      if ((candidate.tdpWatts ?? 100) <= 65) score += 25;
    } else {
      score += cores * 2 + Math.round(boost * 5);
    }
  } else if (categorySlug === "motherboard") {
    const m2 = Number(specs.m2SlotCount ?? 1);
    if (candidate.ddrGeneration === "DDR5") score += 24;
    score += m2 * 6;
    if (candidate.socket) reasons.push(`${candidate.socket} Platform`);
    if (isHeavyCreator && m2 >= 3) reasons.push(`${m2}x M.2 Slots`);
  } else if (categorySlug === "ram") {
    const totalGb = Number(specs.totalCapacityGb ?? 16);
    const freq = Number(specs.frequencyMhz ?? 3200);
    const targetGb = isHeavyCreator
      ? 64
      : isGamingOrStream || purpose === "PROGRAMMING_DEV"
        ? 32
        : 16;
    score += Math.max(0, 60 - Math.abs(totalGb - targetGb));
    score += Math.min(35, Math.round(freq / 200));
    if (totalGb >= targetGb) reasons.push(`${totalGb}GB Dual-Kit`);
  } else if (categorySlug === "gpu") {
    const vram = Number(specs.vramGb ?? 8);
    if (isHeavyCreator || isGamingOrStream) {
      score += vram * 3;
      if (/RTX 50|RTX 40/i.test(String(specs.chipset ?? ""))) score += 25;
      if (vram >= 12) reasons.push(`${vram}GB VRAM`);
    } else {
      score += Math.min(vram, 12) * 2;
    }
  } else if (categorySlug === "ssd") {
    const cap = Number(specs.capacityGb ?? 500);
    const iface = String(specs.interface ?? "");
    const target = isHeavyCreator || isGamingOrStream ? 2000 : 1000;
    score += Math.max(0, 50 - Math.round(Math.abs(cap - target) / 100));
    if (iface.includes("4.0")) score += 20;
    if (iface.includes("5.0")) score += 25;
    if (iface.includes("PCIe")) reasons.push("NVMe High-Speed");
  } else if (categorySlug === "psu") {
    const watts = candidate.wattageRating ?? 0;
    const minNeeded = Math.max(550, recommendedPsuWatts);
    if (watts >= minNeeded) {
      const margin = watts - minNeeded;
      score += 45 - Math.min(25, Math.round(margin / 25));
      reasons.push(`${watts}W Headroom`);
    } else {
      score -= 100;
    }
    if (/Gold|Platinum|Titanium/i.test(String(specs.efficiencyRating ?? ""))) {
      score += 20;
      reasons.push(String(specs.efficiencyRating));
    }
  } else if (categorySlug === "cabinet") {
    const maxGpu = Number(specs.maxGpuLengthMm ?? 320);
    if (maxGpu >= 360) score += 20;
    reasons.push(`Up to ${maxGpu}mm GPU`);
  } else if (categorySlug === "cpu-cooler") {
    if (isHeavyCreator && specs.coolerType === "AIO") {
      score += 25;
      reasons.push(`${String(specs.radiatorSizeMm ?? 240)}mm Liquid Cooling`);
    } else if (specs.coolerType === "AIR") {
      score += 15;
      reasons.push("Quiet Air Tower");
    }
  } else if (categorySlug === "monitor") {
    const hz = Number(specs.refreshRateHz ?? 60);
    if (isGamingOrStream && hz >= 144) {
      score += 35;
      reasons.push(`${hz}Hz Smooth Refresh`);
    } else if (isHeavyCreator && /3840|2560/.test(String(specs.resolution ?? ""))) {
      score += 30;
      reasons.push(`${String(specs.resolution)} Studio`);
    }
  }

  return { score, reasons: Array.from(new Set(reasons)).slice(0, 3) };
}

/**
 * Evaluates a guided wizard category step: aggregates square brand visual counts,
 * ranks Top 3 purpose- and compatibility-matched recommendations, and returns filtered step options.
 */
export function evaluateStepBrandAndTopPicks(params: {
  categorySlug: string;
  candidates: PublicComponentDto[];
  selectedItems: BuilderSelectedSlotItem[];
  purpose?: PcBuildPurpose | null;
  selectedBrand?: string | null;
  capacityTier?: EngineCapacityTier | null;
  searchQuery?: string;
  compatibleOnly?: boolean;
  limitTop?: number;
}): WizardStepPicksEvaluation {
  const {
    categorySlug,
    candidates,
    selectedItems,
    purpose = null,
    selectedBrand = null,
    capacityTier = null,
    searchQuery = "",
    compatibleOnly = true,
    limitTop = 3,
  } = params;

  const baseOtherItems = selectedItems.filter((i) => i.component.category.slug !== categorySlug);
  const baseEval = evaluateHardwareCompatibility(baseOtherItems, purpose);
  const recommendedPsuWatts = baseEval.recommendedPsuWatts || 550;

  const brandAggMap = new Map<string, WizardStepBrandOption>();
  const evaluatedAll: WizardStepCandidateItem[] = [];

  for (const candidate of candidates) {
    if (candidate.category.slug !== categorySlug) continue;
    if (capacityTier && !matchesWizardCapacityTier(candidate, categorySlug, capacityTier)) {
      continue;
    }
    const availabilityStatus: ShopItemAvailability | "NOT_STOCKED" =
      candidate.shopAvailability?.status ?? "NOT_STOCKED";
    if (availabilityStatus === "DISCONTINUED") continue;

    const simulated = [...baseOtherItems, { component: candidate, quantity: 1 }];
    const evalReport = evaluateHardwareCompatibility(simulated, purpose);
    const candidateFindings = evalReport.findings.filter((f) =>
      f.componentsInvolved.some((inv) => inv.id === candidate.id),
    );
    const conflict = candidateFindings.find((f) => f.status === "INCOMPATIBLE");
    const review = candidateFindings.find((f) => f.status === "NEEDS_REVIEW");

    const outcome: RuleOutcome = conflict ? "INCOMPATIBLE" : review ? "NEEDS_REVIEW" : "COMPATIBLE";
    const compatibilityNote = conflict
      ? conflict.explanation
      : review
        ? review.explanation
        : "Compatible with your selected components.";

    const profile = getBrandVisualProfile(candidate.brand);
    const brandEntry = brandAggMap.get(profile.key) ?? {
      brandKey: profile.key,
      brandLabel: profile.displayName,
      tagline: profile.tagline,
      accentHex: profile.accentHex,
      tier: profile.tier,
      totalCount: 0,
      compatibleCount: 0,
      stockedCount: 0,
    };

    brandEntry.totalCount += 1;
    if (outcome !== "INCOMPATIBLE") brandEntry.compatibleCount += 1;
    if (isSelectableAvailability(availabilityStatus)) brandEntry.stockedCount += 1;
    brandAggMap.set(profile.key, brandEntry);

    const { score, reasons } = scoreStepCandidate({
      candidate,
      categorySlug,
      purpose,
      outcome,
      availability: availabilityStatus,
      recommendedPsuWatts,
    });

    evaluatedAll.push({
      component: candidate,
      compatibilityOutcome: outcome,
      compatibilityNote,
      availabilityStatus,
      selectableAtShop: isSelectableAvailability(availabilityStatus),
      whyRecommended: reasons,
      score,
    });
  }

  const sortedBrands = Array.from(brandAggMap.values()).sort((a, b) => {
    if ((b.stockedCount > 0 ? 1 : 0) !== (a.stockedCount > 0 ? 1 : 0)) {
      return (b.stockedCount > 0 ? 1 : 0) - (a.stockedCount > 0 ? 1 : 0);
    }
    if ((b.compatibleCount > 0 ? 1 : 0) !== (a.compatibleCount > 0 ? 1 : 0)) {
      return (b.compatibleCount > 0 ? 1 : 0) - (a.compatibleCount > 0 ? 1 : 0);
    }
    if (a.tier !== b.tier) return a.tier === "FLAGSHIP" ? -1 : 1;
    if (b.compatibleCount !== a.compatibleCount) return b.compatibleCount - a.compatibleCount;
    return a.brandLabel.localeCompare(b.brandLabel);
  });

  const brands = compatibleOnly ? sortedBrands.filter((b) => b.compatibleCount > 0) : sortedBrands;

  const normalizedBrandFilter = selectedBrand ? normalizeBrandKey(selectedBrand) : null;
  const scopedCandidates = evaluatedAll.filter((entry) => {
    if (
      normalizedBrandFilter &&
      normalizeBrandKey(entry.component.brand) !== normalizedBrandFilter
    ) {
      return false;
    }
    if (searchQuery.trim()) {
      const specsStr = Object.values(entry.component.specs ?? {})
        .map((v) => (Array.isArray(v) ? v.join(" ") : String(v ?? "")))
        .join(" ");
      const hay = `${entry.component.brand} ${entry.component.modelName} ${entry.component.skuCode} ${entry.component.shortSpecSummary ?? ""} ${entry.component.socket ?? ""} ${entry.component.ddrGeneration ?? ""} ${entry.component.formFactor ?? ""} ${specsStr}`;
      if (!matchesComponentSearchTokens(hay, searchQuery)) return false;
    }
    if (compatibleOnly && entry.compatibilityOutcome === "INCOMPATIBLE") {
      return false;
    }
    return true;
  });

  scopedCandidates.sort(
    (a, b) => b.score - a.score || a.component.modelName.localeCompare(b.component.modelName),
  );

  // Build Top 3 recommendations (never incompatible; prefer brand diversity when browsing all brands)
  const validForTop = scopedCandidates.filter((c) => c.compatibilityOutcome !== "INCOMPATIBLE");
  const topRecommendations: WizardStepCandidateItem[] = [];
  if (!normalizedBrandFilter) {
    const usedBrands = new Set<string>();
    for (const item of validForTop) {
      if (topRecommendations.length >= limitTop) break;
      const bKey = normalizeBrandKey(item.component.brand);
      if (!usedBrands.has(bKey)) {
        usedBrands.add(bKey);
        topRecommendations.push(item);
      }
    }
    for (const item of validForTop) {
      if (topRecommendations.length >= limitTop) break;
      if (!topRecommendations.some((t) => t.component.id === item.component.id)) {
        topRecommendations.push(item);
      }
    }
  } else {
    topRecommendations.push(...validForTop.slice(0, limitTop));
  }

  return assertCustomerPricePrivacy({
    categorySlug,
    brands,
    topRecommendations,
    items: scopedCandidates,
    totalFilteredCount: scopedCandidates.length,
  });
}
