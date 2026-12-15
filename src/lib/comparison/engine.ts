import { AppError } from "@/lib/api/errors";
import {
  evaluateHardwareCompatibility,
  type BuilderSelectedSlotItem,
  type CompatibilityEngineReport,
  type RuleOutcome,
} from "@/lib/compatibility";
import { PC_BUILD_PURPOSE_LABELS, type PcBuildPurpose } from "@/lib/builder/selection-rules";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import type { PublicComponentDto } from "@/services/catalogue.service";
import type { BuildWorkflowStatus, CompatibilityStatus } from "@/types/database.types";

export interface SpecComparisonRow {
  key: string;
  label: string;
  unit?: string;
  values: Array<{
    componentId: string;
    display: string;
    numericValue: number | null;
    isMissing: boolean;
  }>;
  hasDifference: boolean;
  missingCount: number;
  technicalDeltaSummary: string | null;
}

export interface ComponentComparisonResult {
  category: { id: string; slug: string; name: string };
  items: Array<{
    component: PublicComponentDto;
    compatibilityOutcome: RuleOutcome | null;
    compatibilityNotes: string[];
    missingSpecCount: number;
  }>;
  rows: SpecComparisonRow[];
  technicalHighlights: string[];
  limitationsNotice: string;
}

export interface BuildComparisonInputBuild {
  id: string;
  name: string;
  purpose: PcBuildPurpose | null;
  shopName: string | null;
  workflowStatus: BuildWorkflowStatus;
  compatibilityStatus: CompatibilityStatus;
  items: BuilderSelectedSlotItem[];
}

export interface BuildComparisonSlotDiff {
  categorySlug: string;
  categoryName: string;
  status: "SHARED" | "DIFFERENT" | "PARTIAL_MISSING";
  entries: Array<{
    buildId: string;
    componentId: string | null;
    label: string;
    quantity: number;
    availabilityStatus: string | null;
  }>;
}

export interface BuildComparisonReport {
  builds: Array<{
    id: string;
    name: string;
    purpose: PcBuildPurpose | null;
    purposeLabel: string;
    shopName: string | null;
    workflowStatus: BuildWorkflowStatus;
    evaluation: CompatibilityEngineReport;
    itemCount: number;
    unavailableItems: string[];
  }>;
  slotDiffs: BuildComparisonSlotDiff[];
  sharedCount: number;
  differentCount: number;
  missingCount: number;
  summaryHighlights: string[];
  limitationsNotice: string;
}

interface SpecFieldDef {
  key: string;
  label: string;
  unit?: string;
  higherDirection?: "more" | "less" | "neutral";
  extract: (c: PublicComponentDto) => { display: string; num: number | null; missing: boolean };
}

function numField(
  raw: unknown,
  unit: string,
): { display: string; num: number | null; missing: boolean } {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return { display: `${raw} ${unit}`.trim(), num: raw, missing: false };
  }
  return { display: "Not specified", num: null, missing: true };
}

function strField(raw: unknown): { display: string; num: number | null; missing: boolean } {
  if (typeof raw === "string" && raw.trim().length > 0) {
    return { display: raw.trim(), num: null, missing: false };
  }
  if (Array.isArray(raw) && raw.length > 0) {
    return { display: raw.map(String).join(", "), num: null, missing: false };
  }
  return { display: "Not specified", num: null, missing: true };
}

function boolField(
  raw: unknown,
  trueLabel = "Yes",
  falseLabel = "No",
): { display: string; num: number | null; missing: boolean } {
  if (typeof raw === "boolean") {
    return { display: raw ? trueLabel : falseLabel, num: null, missing: false };
  }
  return { display: "Not specified", num: null, missing: true };
}

function getCategoryComparisonFields(categorySlug: string): SpecFieldDef[] {
  const identity: SpecFieldDef[] = [
    { key: "brand", label: "Manufacturer", extract: (c) => strField(c.brand) },
    { key: "modelName", label: "Model", extract: (c) => strField(c.modelName) },
  ];

  const bySlug: Record<string, SpecFieldDef[]> = {
    processor: [
      { key: "socket", label: "Socket", extract: (c) => strField(c.socket) },
      {
        key: "architecture",
        label: "Architecture / Gen",
        extract: (c) => strField(c.specs?.architecture ?? c.specs?.generation),
      },
      {
        key: "cores",
        label: "Core Count",
        unit: "cores",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.cores, "cores"),
      },
      {
        key: "threads",
        label: "Thread Count",
        unit: "threads",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.threads, "threads"),
      },
      {
        key: "baseClockGhz",
        label: "Base Frequency",
        unit: "GHz",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.baseClockGhz, "GHz"),
      },
      {
        key: "boostClockGhz",
        label: "Boost Frequency",
        unit: "GHz",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.boostClockGhz, "GHz"),
      },
      {
        key: "tdpWatts",
        label: "TDP",
        unit: "W",
        higherDirection: "neutral",
        extract: (c) => numField(c.tdpWatts, "W"),
      },
      {
        key: "hasIgpu",
        label: "Integrated Graphics",
        extract: (c) => boolField(c.hasIgpu, "Included", "Requires Discrete GPU"),
      },
      {
        key: "supportedRamTypes",
        label: "Supported Memory",
        extract: (c) => strField(c.specs?.supportedRamTypes ?? c.ddrGeneration),
      },
    ],
    motherboard: [
      { key: "socket", label: "Socket", extract: (c) => strField(c.socket) },
      {
        key: "chipset",
        label: "Chipset",
        extract: (c) => strField(c.specs?.chipset),
      },
      { key: "formFactor", label: "Form Factor", extract: (c) => strField(c.formFactor) },
      {
        key: "ddrGeneration",
        label: "Supported RAM Type",
        extract: (c) => strField(c.ddrGeneration ?? c.specs?.supportedRamTypes),
      },
      {
        key: "ramSlots",
        label: "RAM Slots",
        unit: "slots",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.ramSlots, "slots"),
      },
      {
        key: "maxRamGb",
        label: "Max RAM Capacity",
        unit: "GB",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.maxRamGb, "GB"),
      },
      {
        key: "m2SlotCount",
        label: "M.2 Slots",
        unit: "slots",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.m2SlotCount, "slots"),
      },
      {
        key: "biosInfo",
        label: "BIOS Information",
        extract: (c) => strField(c.specs?.biosInfo),
      },
    ],
    ram: [
      { key: "ddrGeneration", label: "DDR Generation", extract: (c) => strField(c.ddrGeneration) },
      {
        key: "totalCapacityGb",
        label: "Total Capacity",
        unit: "GB",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.totalCapacityGb, "GB"),
      },
      {
        key: "frequencyMhz",
        label: "Frequency",
        unit: "MHz",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.frequencyMhz, "MHz"),
      },
      {
        key: "sticksInKit",
        label: "Module Configuration",
        extract: (c) => {
          const sticks = c.specs?.sticksInKit;
          const per = c.specs?.capacityPerStickGb;
          if (typeof sticks === "number" && typeof per === "number") {
            return { display: `${sticks} x ${per} GB`, num: sticks, missing: false };
          }
          return numField(sticks, "modules");
        },
      },
      { key: "formFactor", label: "Form Factor", extract: (c) => strField(c.formFactor) },
      { key: "casLatency", label: "CAS Latency", extract: (c) => strField(c.specs?.casLatency) },
    ],
    gpu: [
      { key: "chipset", label: "GPU Chipset", extract: (c) => strField(c.specs?.chipset) },
      {
        key: "vramGb",
        label: "VRAM Capacity",
        unit: "GB",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.vramGb, "GB"),
      },
      { key: "vramType", label: "Memory Type", extract: (c) => strField(c.specs?.vramType) },
      {
        key: "powerDraw",
        label: "Power Draw (TDP / Peak)",
        unit: "W",
        higherDirection: "neutral",
        extract: (c) => numField(c.peakWatts ?? c.tdpWatts, "W"),
      },
      {
        key: "recommendedPsuWatts",
        label: "Recommended PSU",
        unit: "W",
        extract: (c) => numField(c.specs?.recommendedPsuWatts, "W"),
      },
      {
        key: "lengthMm",
        label: "Card Length",
        unit: "mm",
        extract: (c) => numField(c.lengthMm, "mm"),
      },
      {
        key: "powerConnectors",
        label: "Power Connectors",
        extract: (c) => strField(c.specs?.powerConnectors),
      },
    ],
    ssd: [
      {
        key: "capacityGb",
        label: "Capacity",
        unit: "GB",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.capacityGb, "GB"),
      },
      { key: "interface", label: "Interface", extract: (c) => strField(c.specs?.interface) },
      { key: "formFactor", label: "Form Factor", extract: (c) => strField(c.formFactor) },
      {
        key: "readMbps",
        label: "Sequential Read",
        unit: "MB/s",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.readMbps, "MB/s"),
      },
      {
        key: "writeMbps",
        label: "Sequential Write",
        unit: "MB/s",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.writeMbps, "MB/s"),
      },
    ],
    hdd: [
      {
        key: "capacityGb",
        label: "Capacity",
        unit: "GB",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.capacityGb, "GB"),
      },
      { key: "interface", label: "Interface", extract: (c) => strField(c.specs?.interface) },
      { key: "formFactor", label: "Form Factor", extract: (c) => strField(c.formFactor) },
      {
        key: "rpm",
        label: "Spindle Speed",
        unit: "RPM",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.rpm, "RPM"),
      },
    ],
    psu: [
      {
        key: "wattageRating",
        label: "Rated Output",
        unit: "W",
        higherDirection: "more",
        extract: (c) => numField(c.wattageRating, "W"),
      },
      {
        key: "efficiencyRating",
        label: "Efficiency Rating",
        extract: (c) => strField(c.specs?.efficiencyRating),
      },
      { key: "modularity", label: "Modularity", extract: (c) => strField(c.specs?.modularity) },
      { key: "formFactor", label: "Form Factor", extract: (c) => strField(c.formFactor) },
      { key: "connectors", label: "Connectors", extract: (c) => strField(c.specs?.connectors) },
    ],
    cabinet: [
      {
        key: "supportedMoboFormFactors",
        label: "Supported Motherboards",
        extract: (c) => strField(c.specs?.supportedMoboFormFactors ?? c.formFactor),
      },
      {
        key: "maxGpuLengthMm",
        label: "Max GPU Length",
        unit: "mm",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.maxGpuLengthMm, "mm"),
      },
      {
        key: "maxCpuCoolerHeightMm",
        label: "Max Cooler Height",
        unit: "mm",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.maxCpuCoolerHeightMm, "mm"),
      },
      {
        key: "supportedRadiatorSizesMm",
        label: "Radiator Support",
        extract: (c) => strField(c.specs?.supportedRadiatorSizesMm),
      },
    ],
    "cpu-cooler": [
      { key: "coolerType", label: "Cooler Type", extract: (c) => strField(c.specs?.coolerType) },
      {
        key: "supportedSockets",
        label: "Supported Sockets",
        extract: (c) => strField(c.specs?.supportedSockets),
      },
      {
        key: "heightMm",
        label: "Cooler Height",
        unit: "mm",
        extract: (c) => numField(c.heightMm, "mm"),
      },
      {
        key: "radiatorSizeMm",
        label: "Radiator Size",
        unit: "mm",
        extract: (c) => numField(c.specs?.radiatorSizeMm, "mm"),
      },
    ],
    monitor: [
      {
        key: "screenSizeInches",
        label: "Screen Size",
        unit: '"',
        higherDirection: "more",
        extract: (c) => numField(c.specs?.screenSizeInches, '"'),
      },
      { key: "resolution", label: "Resolution", extract: (c) => strField(c.specs?.resolution) },
      {
        key: "refreshRateHz",
        label: "Refresh Rate",
        unit: "Hz",
        higherDirection: "more",
        extract: (c) => numField(c.specs?.refreshRateHz, "Hz"),
      },
      { key: "panelType", label: "Panel Type", extract: (c) => strField(c.specs?.panelType) },
      {
        key: "connectivity",
        label: "Ports / Connectivity",
        extract: (c) => strField(c.specs?.connectivity),
      },
    ],
  };

  return [
    ...identity,
    ...(bySlug[categorySlug] ?? [
      { key: "formFactor", label: "Form Factor", extract: (c) => strField(c.formFactor) },
      { key: "shortSpecSummary", label: "Key Specs", extract: (c) => strField(c.shortSpecSummary) },
    ]),
  ];
}

/**
 * Side-by-side category comparison engine.
 * Enforces matching category, highlights technical spec differences without inventing
 * synthetic benchmarks, and preserves strict customer commercial privacy.
 */
export function compareComponentsByCategory(
  components: PublicComponentDto[],
  options: { currentBuildItems?: BuilderSelectedSlotItem[]; purpose?: PcBuildPurpose | null } = {},
): ComponentComparisonResult {
  if (components.length < 2 || components.length > 4) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Select between 2 and 4 components to perform a side-by-side comparison.",
      400,
    );
  }

  const baseCategory = components[0]!.category;
  const mismatched = components.find((c) => c.category.slug !== baseCategory.slug);
  if (mismatched) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Cannot compare unrelated categories (${baseCategory.name} vs ${mismatched.category.name}). Select components from the same hardware category.`,
      400,
    );
  }

  const fieldDefs = getCategoryComparisonFields(baseCategory.slug);
  const rows: SpecComparisonRow[] = [];
  const technicalHighlights: string[] = [];

  for (const field of fieldDefs) {
    const values = components.map((comp) => {
      const ext = field.extract(comp);
      return {
        componentId: comp.id,
        display: ext.display,
        numericValue: ext.num,
        isMissing: ext.missing,
      };
    });

    const distinctDisplays = new Set(values.map((v) => v.display));
    const hasDifference = distinctDisplays.size > 1;
    const missingCount = values.filter((v) => v.isMissing).length;

    let technicalDeltaSummary: string | null = null;
    const numericVals = values.filter((v) => v.numericValue !== null);
    if (hasDifference && numericVals.length >= 2) {
      const sorted = [...numericVals].sort((a, b) => (b.numericValue ?? 0) - (a.numericValue ?? 0));
      const top = sorted[0]!;
      const bottom = sorted[sorted.length - 1]!;
      const diff = Number(((top.numericValue ?? 0) - (bottom.numericValue ?? 0)).toFixed(2));
      if (diff > 0) {
        const topComp = components.find((c) => c.id === top.componentId)!;
        const unitSuffix = field.unit ? ` ${field.unit}` : "";
        technicalDeltaSummary = `${topComp.brand} ${topComp.modelName}: +${diff}${unitSuffix} (${field.label})`;
        if (field.higherDirection === "more") {
          technicalHighlights.push(technicalDeltaSummary);
        }
      }
    }

    rows.push({
      key: field.key,
      label: field.label,
      unit: field.unit,
      values,
      hasDifference,
      missingCount,
      technicalDeltaSummary,
    });
  }

  // Evaluate compatibility against optional customer build context
  const itemsWithCompat = components.map((comp) => {
    const compRowsMissing = rows.filter((r) =>
      r.values.some((v) => v.componentId === comp.id && v.isMissing),
    ).length;

    if (!options.currentBuildItems || options.currentBuildItems.length === 0) {
      return {
        component: comp,
        compatibilityOutcome: null,
        compatibilityNotes: [] as string[],
        missingSpecCount: compRowsMissing,
      };
    }

    const simulated = [
      ...options.currentBuildItems.filter((i) => i.component.category.slug !== baseCategory.slug),
      { component: comp, quantity: 1 },
    ];
    const evalRes = evaluateHardwareCompatibility(simulated, options.purpose ?? null);
    const notes = evalRes.findings
      .filter(
        (f) => f.componentsInvolved.some((inv) => inv.id === comp.id) && f.status !== "COMPATIBLE",
      )
      .map((f) => `${f.ruleName}: ${f.explanation}`);

    return {
      component: comp,
      compatibilityOutcome: evalRes.overallOutcome,
      compatibilityNotes: notes,
      missingSpecCount: compRowsMissing,
    };
  });

  return assertCustomerPricePrivacy({
    category: baseCategory,
    items: itemsWithCompat,
    rows,
    technicalHighlights: technicalHighlights.slice(0, 6),
    limitationsNotice:
      "Comparisons strictly reflect documented catalogue specifications. Synthetic benchmark FPS scores are intentionally omitted unless verified.",
  });
}

/**
 * Compares 2 to 4 complete PC configurations side-by-side for shared components,
 * differing slots, compatibility outcomes, PSU headroom, and shop availability warnings.
 */
export function compareCompleteBuilds(builds: BuildComparisonInputBuild[]): BuildComparisonReport {
  if (builds.length < 2 || builds.length > 4) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Select between 2 and 4 saved PC builds to compare.",
      400,
    );
  }

  const evaluatedBuilds = builds.map((b) => {
    const evaluation = evaluateHardwareCompatibility(b.items, b.purpose);
    const unavailableItems = b.items
      .filter(
        (i) =>
          i.component.shopAvailability &&
          i.component.shopAvailability.status !== "AVAILABLE" &&
          i.component.shopAvailability.status !== "LIMITED",
      )
      .map(
        (i) =>
          `${i.component.brand} ${i.component.modelName} (${i.component.shopAvailability?.status})`,
      );

    return {
      id: b.id,
      name: b.name,
      purpose: b.purpose,
      purposeLabel: b.purpose ? PC_BUILD_PURPOSE_LABELS[b.purpose] : "General Configuration",
      shopName: b.shopName,
      workflowStatus: b.workflowStatus,
      evaluation,
      itemCount: b.items.length,
      unavailableItems,
      rawItems: b.items,
    };
  });

  // Collect all distinct category slugs represented across any build
  const categoryMetaMap = new Map<string, string>();
  for (const b of evaluatedBuilds) {
    for (const item of b.rawItems) {
      categoryMetaMap.set(item.component.category.slug, item.component.category.name);
    }
  }

  const slotDiffs: BuildComparisonSlotDiff[] = [];
  let sharedCount = 0;
  let differentCount = 0;
  let missingCount = 0;

  for (const [slug, catName] of categoryMetaMap.entries()) {
    const entries = evaluatedBuilds.map((b) => {
      const matched = b.rawItems.filter((i) => i.component.category.slug === slug);
      if (matched.length === 0) {
        return {
          buildId: b.id,
          componentId: null,
          label: "Not selected",
          quantity: 0,
          availabilityStatus: null,
        };
      }
      const first = matched[0]!;
      const label =
        matched.length === 1
          ? `${first.component.brand} ${first.component.modelName}`
          : matched
              .map((m) => `${m.component.brand} ${m.component.modelName} x${m.quantity}`)
              .join(", ");
      const keyId = matched
        .map((m) => `${m.component.id}:${m.quantity}`)
        .sort()
        .join("|");
      return {
        buildId: b.id,
        componentId: keyId,
        label,
        quantity: matched.reduce((acc, m) => acc + m.quantity, 0),
        availabilityStatus: first.component.shopAvailability?.status ?? null,
      };
    });

    const missingSome = entries.some((e) => e.componentId === null);
    const uniqueSelected = new Set(entries.map((e) => e.componentId ?? "MISSING"));

    let status: BuildComparisonSlotDiff["status"] = "DIFFERENT";
    if (!missingSome && uniqueSelected.size === 1) {
      status = "SHARED";
      sharedCount += 1;
    } else if (missingSome) {
      status = "PARTIAL_MISSING";
      missingCount += 1;
    } else {
      status = "DIFFERENT";
      differentCount += 1;
    }

    slotDiffs.push({
      categorySlug: slug,
      categoryName: catName,
      status,
      entries,
    });
  }

  const summaryHighlights: string[] = [
    `${sharedCount} shared hardware slot(s), ${differentCount} differing slot(s), and ${missingCount} slot(s) present in only some builds.`,
  ];

  const psuLoads = evaluatedBuilds.map((b) => b.evaluation.estimatedLoadWatts);
  const maxLoad = Math.max(...psuLoads);
  const minLoad = Math.min(...psuLoads);
  if (maxLoad !== minLoad) {
    summaryHighlights.push(
      `Estimated system load ranges from ${minLoad}W to ${maxLoad}W across selected builds.`,
    );
  }

  return assertCustomerPricePrivacy({
    builds: evaluatedBuilds.map((b) => ({
      id: b.id,
      name: b.name,
      purpose: b.purpose,
      purposeLabel: b.purposeLabel,
      shopName: b.shopName,
      workflowStatus: b.workflowStatus,
      evaluation: b.evaluation,
      itemCount: b.itemCount,
      unavailableItems: b.unavailableItems,
    })),
    slotDiffs,
    sharedCount,
    differentCount,
    missingCount,
    summaryHighlights,
    limitationsNotice:
      "Build comparison reflects current compatibility checks, estimated PSU wattage, and shop availability without showing commercial pricing.",
  });
}
