import {
  evaluateHardwareCompatibility,
  type BuilderSelectedSlotItem,
  type RuleOutcome,
} from "@/lib/compatibility";
import type { PcBuildPurpose } from "@/lib/builder/selection-rules";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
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
