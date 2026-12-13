import type { BuilderSelectedSlotItem, CompatibilityEngineReport } from "@/lib/compatibility";
import { resolveCabinetModelSpec, type CabinetModelSpec } from "@/lib/three/cabinet-library";
import { EXPLODED_AXES, mmToMeters, type Vector3Tuple } from "@/lib/three/coordinate-system";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import type { PublicComponentDto } from "@/services/catalogue.service";

export type PlacedCategoryType =
  | "motherboard"
  | "processor"
  | "ram"
  | "gpu"
  | "ssd"
  | "hdd"
  | "psu"
  | "cpu-cooler"
  | "case-fans"
  | "radiator";

export interface PlacedComponentNode {
  nodeId: string;
  componentId: string;
  categorySlug: string;
  categoryName: string;
  slotType: PlacedCategoryType;
  brand: string;
  modelName: string;
  skuCode: string;
  quantity: number;
  representationMode: "PARAMETRIC_SCALED" | "APPROXIMATE_PLACEHOLDER";
  dimensionsMm: {
    width: number;
    height: number;
    depth: number;
  };
  position: Vector3Tuple;
  explodedOffset: Vector3Tuple;
  clearanceStatus: "FITS" | "CONFLICT" | "NEEDS_REVIEW";
  clearanceNotes: string[];
  shopAvailabilityLabel: string;
  keySpecs: string[];
}

export interface PcAssembly3DPlan {
  cabinet: CabinetModelSpec;
  nodes: PlacedComponentNode[];
  unvisualizedComponents: Array<{
    componentId: string;
    brand: string;
    modelName: string;
    categoryName: string;
    reason: string;
  }>;
  warnings: string[];
  hasPhysicalConflict: boolean;
  compatibilityOutcome: CompatibilityEngineReport["overallOutcome"];
  estimatedLoadWatts: number;
  recommendedPsuWatts: number;
}

const NON_CHASSIS_CATEGORIES = new Set([
  "monitor",
  "keyboard",
  "mouse",
  "headset",
  "ups",
  "os",
  "wifi-adapter",
  "bluetooth-adapter",
  "accessories",
]);

function getMotherboardDimensionsMm(mobo: PublicComponentDto): {
  width: number;
  height: number;
  depth: number;
} {
  const ff = (mobo.formFactor ?? "ATX").toUpperCase();
  if (ff.includes("E-ATX") || ff.includes("EATX")) {
    return { width: 12, height: 305, depth: 277 };
  }
  if (ff.includes("MICRO") || ff.includes("M-ATX") || ff.includes("MATX")) {
    return { width: 12, height: 244, depth: 244 };
  }
  if (ff.includes("MINI") || ff.includes("ITX")) {
    return { width: 12, height: 170, depth: 170 };
  }
  return { width: 12, height: 305, depth: 244 };
}

function formatAvail(c: PublicComponentDto): string {
  if (!c.shopAvailability) return "Shop not selected";
  return `${c.shopAvailability.status.replace(/_/g, " ")} (${c.shopAvailability.shopName})`;
}

/**
 * Translates an active BuildMyRig PC configuration + compatibility report into a
 * millimeter-accurate 3D scene placement graph centered on the selected cabinet's zones.
 * Explicitly flags generic geometry & physical conflicts without ever exposing prices.
 */
export function build3DAssemblyPlan(
  items: BuilderSelectedSlotItem[],
  evaluation: CompatibilityEngineReport,
): PcAssembly3DPlan {
  const cabinetItem = items.find((i) => i.component.category.slug === "cabinet")?.component ?? null;
  const cabinet = resolveCabinetModelSpec(cabinetItem);
  const zones = cabinet.mountingZones;

  const warnings: string[] = [cabinet.disclaimer];
  if (!cabinetItem) {
    warnings.push(
      "Select a Cabinet in the PC Builder to visualize exact GPU length & CPU cooler clearances.",
    );
  }

  const findingsByCompId = new Map<string, typeof evaluation.findings>();
  for (const f of evaluation.findings) {
    for (const inv of f.componentsInvolved) {
      const list = findingsByCompId.get(inv.id) ?? [];
      list.push(f);
      findingsByCompId.set(inv.id, list);
    }
  }

  const resolveClearance = (comp: PublicComponentDto) => {
    const related = findingsByCompId.get(comp.id) ?? [];
    const hard = related.filter((f) => f.status === "INCOMPATIBLE");
    const review = related.filter((f) => f.status === "NEEDS_REVIEW");
    const status: "FITS" | "CONFLICT" | "NEEDS_REVIEW" =
      hard.length > 0 ? "CONFLICT" : review.length > 0 ? "NEEDS_REVIEW" : "FITS";
    const notes = [...hard, ...review].map((f) => f.explanation);
    return { status, notes };
  };

  const nodes: PlacedComponentNode[] = [];
  const unvisualizedComponents: PcAssembly3DPlan["unvisualizedComponents"] = [];

  const moboItem =
    items.find((i) => i.component.category.slug === "motherboard")?.component ?? null;
  const moboSize = moboItem
    ? getMotherboardDimensionsMm(moboItem)
    : { width: 12, height: 305, depth: 244 };

  for (const entry of items) {
    const comp = entry.component;
    const slug = comp.category.slug;

    if (slug === "cabinet") {
      // Cabinet itself forms the outer chassis root
      continue;
    }

    if (NON_CHASSIS_CATEGORIES.has(slug)) {
      unvisualizedComponents.push({
        componentId: comp.id,
        brand: comp.brand,
        modelName: comp.modelName,
        categoryName: comp.category.name,
        reason: "External peripheral / software item sits outside the internal PC cabinet chassis.",
      });
      continue;
    }

    const clr = resolveClearance(comp);

    if (slug === "motherboard") {
      nodes.push({
        nodeId: `node-${comp.id}`,
        componentId: comp.id,
        categorySlug: slug,
        categoryName: comp.category.name,
        slotType: "motherboard",
        brand: comp.brand,
        modelName: comp.modelName,
        skuCode: comp.skuCode,
        quantity: 1,
        representationMode: "PARAMETRIC_SCALED",
        dimensionsMm: moboSize,
        position: { ...zones.motherboardCenter },
        explodedOffset: { ...EXPLODED_AXES.MOTHERBOARD },
        clearanceStatus: clr.status,
        clearanceNotes: clr.notes,
        shopAvailabilityLabel: formatAvail(comp),
        keySpecs: [
          comp.formFactor ?? "ATX",
          comp.socket ? `Socket ${comp.socket}` : "Socket unspecified",
          comp.ddrGeneration ?? "RAM type unspecified",
        ],
      });
    } else if (slug === "processor") {
      nodes.push({
        nodeId: `node-${comp.id}`,
        componentId: comp.id,
        categorySlug: slug,
        categoryName: comp.category.name,
        slotType: "processor",
        brand: comp.brand,
        modelName: comp.modelName,
        skuCode: comp.skuCode,
        quantity: 1,
        representationMode: "PARAMETRIC_SCALED",
        dimensionsMm: { width: 6, height: 42, depth: 42 },
        position: {
          x: zones.motherboardCenter.x + 0.011,
          y: zones.motherboardCenter.y + 0.055,
          z: zones.motherboardCenter.z - 0.015,
        },
        explodedOffset: { ...EXPLODED_AXES.CPU },
        clearanceStatus: clr.status,
        clearanceNotes: clr.notes,
        shopAvailabilityLabel: formatAvail(comp),
        keySpecs: [
          comp.socket ? `Socket ${comp.socket}` : "Socket unspecified",
          typeof comp.specs?.cores === "number" ? `${comp.specs.cores} Cores` : "Cores unspecified",
          comp.tdpWatts ? `${comp.tdpWatts}W TDP` : "TDP unspecified",
        ],
      });
    } else if (slug === "ram") {
      const sticks =
        typeof comp.specs?.sticksInKit === "number" && comp.specs.sticksInKit > 0
          ? Math.min(comp.specs.sticksInKit * entry.quantity, 4)
          : Math.min(2 * entry.quantity, 4);
      const heightMm = comp.heightMm ?? 38;
      for (let idx = 0; idx < sticks; idx += 1) {
        nodes.push({
          nodeId: `node-${comp.id}-${idx}`,
          componentId: comp.id,
          categorySlug: slug,
          categoryName: comp.category.name,
          slotType: "ram",
          brand: comp.brand,
          modelName: comp.modelName,
          skuCode: comp.skuCode,
          quantity: entry.quantity,
          representationMode: "PARAMETRIC_SCALED",
          dimensionsMm: { width: heightMm, height: 133, depth: 7 },
          position: {
            x: zones.motherboardCenter.x + mmToMeters(heightMm / 2) + 0.008,
            y: zones.motherboardCenter.y + 0.055,
            z: zones.motherboardCenter.z + 0.042 + idx * 0.012,
          },
          explodedOffset: {
            x: EXPLODED_AXES.RAM.x + idx * 0.012,
            y: EXPLODED_AXES.RAM.y,
            z: EXPLODED_AXES.RAM.z,
          },
          clearanceStatus: clr.status,
          clearanceNotes: clr.notes,
          shopAvailabilityLabel: formatAvail(comp),
          keySpecs: [
            comp.ddrGeneration ?? "RAM",
            typeof comp.specs?.totalCapacityGb === "number"
              ? `${comp.specs.totalCapacityGb} GB`
              : "Capacity unspecified",
            typeof comp.specs?.frequencyMhz === "number"
              ? `${comp.specs.frequencyMhz} MHz`
              : "Speed unspecified",
          ],
        });
      }
    } else if (slug === "gpu") {
      const lengthMm = comp.lengthMm ?? 260;
      const slotThicknessMm =
        typeof comp.specs?.slotWidth === "number" ? Math.round(comp.specs.slotWidth * 20) : 45;
      const depthWidthMm = typeof comp.specs?.widthMm === "number" ? comp.specs.widthMm : 122;
      if (comp.lengthMm === null) {
        warnings.push(
          `${comp.brand} ${comp.modelName} is missing documented card length; showing approximate 260 mm placeholder.`,
        );
      }
      nodes.push({
        nodeId: `node-${comp.id}`,
        componentId: comp.id,
        categorySlug: slug,
        categoryName: comp.category.name,
        slotType: "gpu",
        brand: comp.brand,
        modelName: comp.modelName,
        skuCode: comp.skuCode,
        quantity: 1,
        representationMode: comp.lengthMm ? "PARAMETRIC_SCALED" : "APPROXIMATE_PLACEHOLDER",
        dimensionsMm: { width: depthWidthMm, height: slotThicknessMm, depth: lengthMm },
        position: {
          x: zones.motherboardCenter.x + mmToMeters(depthWidthMm / 2) + 0.01,
          y: zones.motherboardCenter.y - 0.055,
          z: zones.motherboardCenter.z - 0.115 + mmToMeters(lengthMm / 2),
        },
        explodedOffset: { ...EXPLODED_AXES.GPU },
        clearanceStatus: clr.status,
        clearanceNotes: clr.notes,
        shopAvailabilityLabel: formatAvail(comp),
        keySpecs: [
          typeof comp.specs?.vramGb === "number"
            ? `${comp.specs.vramGb} GB VRAM`
            : "VRAM unspecified",
          `${lengthMm} mm length (case limit ${cabinet.maxGpuLengthMm} mm)`,
        ],
      });
    } else if (slug === "cpu-cooler") {
      const coolerType = String(comp.specs?.coolerType ?? "AIR").toUpperCase();
      const isLiquid = coolerType.includes("AIO") || coolerType.includes("LIQUID");
      const heightMm = comp.heightMm ?? (isLiquid ? 52 : 152);
      const radSize =
        typeof comp.specs?.radiatorSizeMm === "number" ? comp.specs.radiatorSizeMm : 240;

      // CPU Pump / Tower Block
      nodes.push({
        nodeId: `node-${comp.id}-block`,
        componentId: comp.id,
        categorySlug: slug,
        categoryName: comp.category.name,
        slotType: "cpu-cooler",
        brand: comp.brand,
        modelName: comp.modelName,
        skuCode: comp.skuCode,
        quantity: 1,
        representationMode: comp.heightMm ? "PARAMETRIC_SCALED" : "APPROXIMATE_PLACEHOLDER",
        dimensionsMm: isLiquid
          ? { width: 54, height: 78, depth: 78 }
          : { width: heightMm, height: 128, depth: 96 },
        position: {
          x: zones.motherboardCenter.x + mmToMeters((isLiquid ? 54 : heightMm) / 2) + 0.015,
          y: zones.motherboardCenter.y + 0.055,
          z: zones.motherboardCenter.z - 0.015,
        },
        explodedOffset: { ...EXPLODED_AXES.CPU_COOLER },
        clearanceStatus: clr.status,
        clearanceNotes: clr.notes,
        shopAvailabilityLabel: formatAvail(comp),
        keySpecs: [
          coolerType,
          isLiquid
            ? `${radSize} mm Radiator`
            : `${heightMm} mm height (case limit ${cabinet.maxCpuCoolerHeightMm} mm)`,
        ],
      });

      if (isLiquid) {
        nodes.push({
          nodeId: `node-${comp.id}-rad`,
          componentId: comp.id,
          categorySlug: slug,
          categoryName: comp.category.name,
          slotType: "radiator",
          brand: comp.brand,
          modelName: `${comp.modelName} (${radSize}mm Radiator)`,
          skuCode: comp.skuCode,
          quantity: 1,
          representationMode: "PARAMETRIC_SCALED",
          dimensionsMm: { width: 120, height: 28, depth: Math.min(radSize + 30, 410) },
          position: { ...zones.topRadiatorCenter },
          explodedOffset: { ...EXPLODED_AXES.RADIATOR },
          clearanceStatus: clr.status,
          clearanceNotes: clr.notes,
          shopAvailabilityLabel: formatAvail(comp),
          keySpecs: [`${radSize} mm top-mounted radiator`],
        });
      }
    } else if (slug === "psu") {
      const lengthMm = comp.lengthMm ?? 150;
      nodes.push({
        nodeId: `node-${comp.id}`,
        componentId: comp.id,
        categorySlug: slug,
        categoryName: comp.category.name,
        slotType: "psu",
        brand: comp.brand,
        modelName: comp.modelName,
        skuCode: comp.skuCode,
        quantity: 1,
        representationMode: comp.lengthMm ? "PARAMETRIC_SCALED" : "APPROXIMATE_PLACEHOLDER",
        dimensionsMm: { width: 150, height: 86, depth: lengthMm },
        position: { ...zones.psuBayCenter },
        explodedOffset: { ...EXPLODED_AXES.PSU },
        clearanceStatus: clr.status,
        clearanceNotes: clr.notes,
        shopAvailabilityLabel: formatAvail(comp),
        keySpecs: [
          comp.wattageRating ? `${comp.wattageRating}W Rated` : "Wattage unspecified",
          typeof comp.specs?.efficiencyRating === "string"
            ? comp.specs.efficiencyRating
            : "Efficiency unspecified",
        ],
      });
    } else if (slug === "ssd") {
      const ff = (comp.formFactor ?? "M.2").toUpperCase();
      const isM2 =
        ff.includes("M.2") ||
        String(comp.specs?.interface ?? "")
          .toUpperCase()
          .includes("NVME");
      nodes.push({
        nodeId: `node-${comp.id}`,
        componentId: comp.id,
        categorySlug: slug,
        categoryName: comp.category.name,
        slotType: "ssd",
        brand: comp.brand,
        modelName: comp.modelName,
        skuCode: comp.skuCode,
        quantity: entry.quantity,
        representationMode: "PARAMETRIC_SCALED",
        dimensionsMm: isM2
          ? { width: 6, height: 22, depth: 80 }
          : { width: 7, height: 70, depth: 100 },
        position: isM2
          ? {
              x: zones.motherboardCenter.x + 0.012,
              y: zones.motherboardCenter.y - 0.02,
              z: zones.motherboardCenter.z - 0.015,
            }
          : {
              x: zones.driveBayCenter.x + 0.02,
              y: zones.driveBayCenter.y + 0.015,
              z: zones.driveBayCenter.z,
            },
        explodedOffset: { ...EXPLODED_AXES.SSD_M2 },
        clearanceStatus: clr.status,
        clearanceNotes: clr.notes,
        shopAvailabilityLabel: formatAvail(comp),
        keySpecs: [
          typeof comp.specs?.capacityGb === "number"
            ? `${comp.specs.capacityGb} GB`
            : "Capacity unspecified",
          typeof comp.specs?.interface === "string" ? comp.specs.interface : ff,
        ],
      });
    } else if (slug === "hdd") {
      nodes.push({
        nodeId: `node-${comp.id}`,
        componentId: comp.id,
        categorySlug: slug,
        categoryName: comp.category.name,
        slotType: "hdd",
        brand: comp.brand,
        modelName: comp.modelName,
        skuCode: comp.skuCode,
        quantity: entry.quantity,
        representationMode: "PARAMETRIC_SCALED",
        dimensionsMm: { width: 102, height: 26, depth: 147 },
        position: { ...zones.driveBayCenter },
        explodedOffset: { ...EXPLODED_AXES.HDD_CAGE },
        clearanceStatus: clr.status,
        clearanceNotes: clr.notes,
        shopAvailabilityLabel: formatAvail(comp),
        keySpecs: [
          typeof comp.specs?.capacityGb === "number"
            ? `${comp.specs.capacityGb} GB`
            : "Capacity unspecified",
          '3.5" Drive Bay',
        ],
      });
    } else if (slug === "case-fans") {
      const fanCount = Math.min(
        entry.quantity * (typeof comp.specs?.packCount === "number" ? comp.specs.packCount : 1),
        3,
      );
      for (let f = 0; f < fanCount; f += 1) {
        nodes.push({
          nodeId: `node-${comp.id}-${f}`,
          componentId: comp.id,
          categorySlug: slug,
          categoryName: comp.category.name,
          slotType: "case-fans",
          brand: comp.brand,
          modelName: comp.modelName,
          skuCode: comp.skuCode,
          quantity: entry.quantity,
          representationMode: "APPROXIMATE_PLACEHOLDER",
          dimensionsMm: { width: 120, height: 120, depth: 25 },
          position: {
            x: zones.frontFanCenter.x,
            y: zones.frontFanCenter.y - 0.11 + f * 0.125,
            z: zones.frontFanCenter.z,
          },
          explodedOffset: { ...EXPLODED_AXES.FRONT_FANS },
          clearanceStatus: clr.status,
          clearanceNotes: clr.notes,
          shopAvailabilityLabel: formatAvail(comp),
          keySpecs: ["120 mm Approximate Intake Fan"],
        });
      }
    }
  }

  return assertCustomerPricePrivacy({
    cabinet,
    nodes,
    unvisualizedComponents,
    warnings,
    hasPhysicalConflict: nodes.some((n) => n.clearanceStatus === "CONFLICT"),
    compatibilityOutcome: evaluation.overallOutcome,
    estimatedLoadWatts: evaluation.estimatedLoadWatts,
    recommendedPsuWatts: evaluation.recommendedPsuWatts,
  });
}
