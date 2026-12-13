import type {
  BuilderSelectedSlotItem,
  CompatibilityEngineConfig,
  PsuPowerRecommendation,
  RequiredPowerConnectors,
  RuleOutcome,
} from "@/lib/compatibility/types";

export const DEFAULT_PSU_HEADROOM_MULTIPLIER = 1.25;
export const DEFAULT_GPU_SPIKE_ALLOWANCE_RATIO = 0.25;

function roundUpToStandardPsuTier(watts: number): number {
  if (watts <= 0) return 0;
  const floored = Math.max(watts, 350);
  return Math.ceil(floored / 50) * 50;
}

export function parseGpuRequiredConnectors(specs: Record<string, unknown>): {
  pin16: number;
  pin8: number;
  missing: boolean;
} {
  const raw = specs.powerConnectors;
  if (!Array.isArray(raw) || raw.length === 0) {
    return { pin16: 0, pin8: 0, missing: true };
  }

  let pin16 = 0;
  let pin8 = 0;
  for (const entry of raw) {
    const token = String(entry).toLowerCase();
    if (token.includes("16") || token.includes("12vhpwr") || token.includes("12v-2x6")) {
      const match = token.match(/^(\d+)\s*x/);
      pin16 += match ? Number(match[1]) : 1;
    } else if (token.includes("8") || token.includes("6+2")) {
      const match = token.match(/^(\d+)\s*x/);
      pin8 += match ? Number(match[1]) : 1;
    }
  }
  return { pin16, pin8, missing: false };
}

/**
 * Dedicated PSU Power Calculator following documented additive subsystem load + transient spike
 * allowance + configurable PSU headroom rules. Never presents an estimate as exact measured draw.
 */
export function calculatePsuRequirements(
  items: BuilderSelectedSlotItem[],
  config: CompatibilityEngineConfig = {},
): PsuPowerRecommendation {
  const headroomMultiplier = config.headroomMultiplier ?? DEFAULT_PSU_HEADROOM_MULTIPLIER;
  const gpuSpikeRatio = config.gpuSpikeAllowanceRatio ?? DEFAULT_GPU_SPIKE_ALLOWANCE_RATIO;

  const missingPowerData: string[] = [];
  let cpuWatts = 0;
  let gpuWatts = 0;
  let motherboardMemoryWatts = 0;
  let storageWatts = 0;
  let coolingAndFansWatts = 0;
  let peripheralsExpansionWatts = 0;
  let transientSpikeHeadroomWatts = 0;

  let cpuCount = 0;
  let moboCount = 0;
  let psuItem: BuilderSelectedSlotItem | null = null;
  const connectors: RequiredPowerConnectors = {
    motherboard24Pin: 0,
    cpuEps8Pin: 0,
    gpu16Pin: 0,
    gpu8Pin: 0,
    sataPower: 0,
  };

  for (const item of items) {
    const { component, quantity } = item;
    const slug = component.category.slug;
    const specs = component.specs ?? {};

    if (slug === "psu") {
      psuItem = item;
      continue;
    }

    if (slug === "processor") {
      cpuCount += 1;
      const draw = component.peakWatts ?? component.tdpWatts;
      if (draw !== null && draw > 0) {
        // Account for turbo package power when only base TDP is documented
        cpuWatts += component.peakWatts ? draw : Math.round(draw * 1.25);
        connectors.cpuEps8Pin = Math.max(connectors.cpuEps8Pin, draw >= 140 ? 2 : 1);
      } else {
        missingPowerData.push(`${component.brand} ${component.modelName}: missing TDP/peak power`);
        connectors.cpuEps8Pin = Math.max(connectors.cpuEps8Pin, 1);
      }
      continue;
    }

    if (slug === "gpu") {
      const draw = component.peakWatts ?? component.tdpWatts;
      if (draw !== null && draw > 0) {
        gpuWatts += draw * quantity;
        // High-power modern GPUs generate short transient spikes above average TDP
        if (draw >= 150) {
          transientSpikeHeadroomWatts += Math.round(draw * gpuSpikeRatio) * quantity;
        }
      } else {
        missingPowerData.push(`${component.brand} ${component.modelName}: missing GPU power draw`);
      }

      const gpuConn = parseGpuRequiredConnectors(specs);
      if (gpuConn.missing) {
        missingPowerData.push(
          `${component.brand} ${component.modelName}: missing GPU power connectors`,
        );
      } else {
        connectors.gpu16Pin += gpuConn.pin16 * quantity;
        connectors.gpu8Pin += gpuConn.pin8 * quantity;
      }
      continue;
    }

    if (slug === "motherboard") {
      moboCount += 1;
      connectors.motherboard24Pin = 1;
      const moboDraw = component.tdpWatts ?? 45;
      motherboardMemoryWatts += moboDraw;
      if (typeof specs.epsConnectors === "number" && specs.epsConnectors > 0) {
        connectors.cpuEps8Pin = Math.max(connectors.cpuEps8Pin, specs.epsConnectors);
      }
      continue;
    }

    if (slug === "ram") {
      const sticks =
        typeof specs.sticksInKit === "number" && specs.sticksInKit > 0 ? specs.sticksInKit : 1;
      motherboardMemoryWatts += sticks * 5 * quantity;
      continue;
    }

    if (slug === "ssd") {
      const iface = String(specs.interface ?? "").toLowerCase();
      const isSata = iface.includes("sata");
      storageWatts += (isSata ? 4 : 8) * quantity;
      if (isSata) connectors.sataPower += quantity;
      continue;
    }

    if (slug === "hdd") {
      storageWatts += 10 * quantity;
      connectors.sataPower += quantity;
      continue;
    }

    if (slug === "cpu-cooler") {
      const coolerType = String(specs.coolerType ?? "AIR");
      coolingAndFansWatts +=
        (coolerType === "AIO" || coolerType === "CUSTOM_LOOP" ? 18 : 6) * quantity;
      if (coolerType === "AIO") connectors.sataPower += 1;
      continue;
    }

    if (slug === "case-fans") {
      const packCount =
        typeof specs.packCount === "number" && specs.packCount > 0 ? specs.packCount : 1;
      coolingAndFansWatts += packCount * 4 * quantity;
      continue;
    }

    if (slug === "wifi-adapter" || slug === "bluetooth-adapter" || slug === "accessories") {
      peripheralsExpansionWatts += 5 * quantity;
    }
  }

  if (cpuCount > 0 && moboCount === 0) {
    motherboardMemoryWatts += 45;
  }

  const estimatedSystemLoadWatts =
    items.length === 0 || (items.length === 1 && psuItem !== null)
      ? 0
      : cpuWatts +
        gpuWatts +
        motherboardMemoryWatts +
        storageWatts +
        coolingAndFansWatts +
        peripheralsExpansionWatts;

  const loadWithSpikes = estimatedSystemLoadWatts + transientSpikeHeadroomWatts;
  const recommendedPsuWatts =
    estimatedSystemLoadWatts > 0
      ? roundUpToStandardPsuTier(loadWithSpikes * headroomMultiplier)
      : 0;

  let psuStatus: RuleOutcome;
  let explanation: string;
  let suggestedAction: string | null = null;

  if (estimatedSystemLoadWatts === 0) {
    psuStatus = "NEEDS_REVIEW";
    explanation = "Select core components to calculate estimated power load and PSU headroom.";
    suggestedAction = "Add Processor, Motherboard, RAM, and GPU (if used) to size your PSU.";
  } else if (!psuItem) {
    psuStatus = "NEEDS_REVIEW";
    explanation = `Estimated continuous system load is ${estimatedSystemLoadWatts}W; select a ${recommendedPsuWatts}W+ PSU for transient headroom.`;
    suggestedAction = `Select a Power Supply rated at ${recommendedPsuWatts}W or higher.`;
  } else if (psuItem.component.wattageRating === null) {
    psuStatus = "NEEDS_REVIEW";
    missingPowerData.push(
      `${psuItem.component.brand} ${psuItem.component.modelName}: missing PSU wattage rating`,
    );
    explanation =
      "Selected PSU does not have a documented wattage rating; power adequacy cannot be confirmed automatically.";
    suggestedAction = "Confirm rated wattage directly with the shop before ordering.";
  } else {
    const rated = psuItem.component.wattageRating;
    if (rated < estimatedSystemLoadWatts) {
      psuStatus = "INCOMPATIBLE";
      explanation = `Selected ${rated}W PSU is below estimated continuous system load (${estimatedSystemLoadWatts}W).`;
      suggestedAction = `Upgrade to at least a ${recommendedPsuWatts}W Power Supply.`;
    } else if (missingPowerData.length > 0 || rated < recommendedPsuWatts) {
      psuStatus = "NEEDS_REVIEW";
      explanation =
        rated < recommendedPsuWatts
          ? `Selected ${rated}W PSU covers base load (${estimatedSystemLoadWatts}W) but is below recommended ${recommendedPsuWatts}W tier (${Math.round((headroomMultiplier - 1) * 100)}% + spike headroom).`
          : `Selected ${rated}W PSU meets estimated headroom, but missing component power data prevents complete verification.`;
      suggestedAction =
        rated < recommendedPsuWatts
          ? `Consider stepping up to ${recommendedPsuWatts}W+ for transient spikes and future upgrades.`
          : "Verify undocumented TDP/GPU power requirements with your selected shop.";
    } else {
      psuStatus = "COMPATIBLE";
      explanation = `Selected ${rated}W PSU comfortably meets estimated ${estimatedSystemLoadWatts}W load and ${recommendedPsuWatts}W recommended tier.`;
    }
  }

  return {
    estimatedSystemLoadWatts,
    recommendedPsuWatts,
    breakdown: {
      cpuWatts,
      gpuWatts,
      motherboardMemoryWatts,
      storageWatts,
      coolingAndFansWatts,
      peripheralsExpansionWatts,
      transientSpikeHeadroomWatts,
      headroomMultiplier,
    },
    requiredConnectors: connectors,
    psuStatus,
    missingPowerData,
    explanation,
    suggestedAction,
    isEstimatedNotice:
      "Estimated wattage only — calculated from manufacturer TDP ratings, subsystem allowances, and transient spike headroom; never an exact wall measurement.",
  };
}
