import type { Vector3Tuple } from "@/lib/three/coordinate-system";
import type { PublicComponentDto } from "@/services/catalogue.service";

export type CabinetArchetypeId =
  "MID_TOWER_ATX" | "COMPACT_MATX" | "FULL_TOWER_EATX" | "MINI_ITX_SFF";

export interface CabinetMountingZone {
  motherboardCenter: Vector3Tuple;
  psuBayCenter: Vector3Tuple;
  psuShroudHeightMm: number;
  driveBayCenter: Vector3Tuple;
  frontFanCenter: Vector3Tuple;
  topRadiatorCenter: Vector3Tuple;
  rearFanCenter: Vector3Tuple;
}

export interface CabinetModelSpec {
  archetypeId: CabinetArchetypeId;
  componentId: string | null;
  brand: string;
  modelName: string;
  representationType: "PROCEDURAL_PARAMETRIC" | "LICENSED_GLB";
  isExactManufacturerModel: boolean;
  assetUrl: string | null;
  disclaimer: string;
  outerMm: {
    width: number;
    height: number;
    depth: number;
  };
  supportedMoboFormFactors: string[];
  maxGpuLengthMm: number;
  maxCpuCoolerHeightMm: number;
  supportedRadiatorSizesMm: number[];
  fanSlotCount: number;
  mountingZones: CabinetMountingZone;
}

const ARCHETYPE_DEFAULTS: Record<
  CabinetArchetypeId,
  Omit<
    CabinetModelSpec,
    | "componentId"
    | "brand"
    | "modelName"
    | "representationType"
    | "isExactManufacturerModel"
    | "assetUrl"
    | "disclaimer"
  >
> = {
  MID_TOWER_ATX: {
    archetypeId: "MID_TOWER_ATX",
    outerMm: { width: 215, height: 460, depth: 430 },
    supportedMoboFormFactors: ["ATX", "Micro-ATX", "Mini-ITX"],
    maxGpuLengthMm: 350,
    maxCpuCoolerHeightMm: 165,
    supportedRadiatorSizesMm: [240, 280, 360],
    fanSlotCount: 6,
    mountingZones: {
      motherboardCenter: { x: -0.055, y: 0.275, z: -0.045 },
      psuBayCenter: { x: -0.015, y: 0.048, z: -0.12 },
      psuShroudHeightMm: 96,
      driveBayCenter: { x: -0.015, y: 0.048, z: 0.085 },
      frontFanCenter: { x: 0.0, y: 0.24, z: 0.188 },
      topRadiatorCenter: { x: -0.01, y: 0.432, z: 0.0 },
      rearFanCenter: { x: -0.01, y: 0.34, z: -0.195 },
    },
  },
  COMPACT_MATX: {
    archetypeId: "COMPACT_MATX",
    outerMm: { width: 205, height: 395, depth: 385 },
    supportedMoboFormFactors: ["Micro-ATX", "Mini-ITX"],
    maxGpuLengthMm: 315,
    maxCpuCoolerHeightMm: 155,
    supportedRadiatorSizesMm: [240],
    fanSlotCount: 4,
    mountingZones: {
      motherboardCenter: { x: -0.052, y: 0.235, z: -0.04 },
      psuBayCenter: { x: -0.012, y: 0.045, z: -0.1 },
      psuShroudHeightMm: 90,
      driveBayCenter: { x: -0.012, y: 0.045, z: 0.075 },
      frontFanCenter: { x: 0.0, y: 0.205, z: 0.168 },
      topRadiatorCenter: { x: -0.01, y: 0.37, z: 0.0 },
      rearFanCenter: { x: -0.01, y: 0.29, z: -0.172 },
    },
  },
  FULL_TOWER_EATX: {
    archetypeId: "FULL_TOWER_EATX",
    outerMm: { width: 235, height: 515, depth: 485 },
    supportedMoboFormFactors: ["E-ATX", "ATX", "Micro-ATX", "Mini-ITX"],
    maxGpuLengthMm: 400,
    maxCpuCoolerHeightMm: 185,
    supportedRadiatorSizesMm: [240, 280, 360, 420],
    fanSlotCount: 8,
    mountingZones: {
      motherboardCenter: { x: -0.062, y: 0.31, z: -0.05 },
      psuBayCenter: { x: -0.018, y: 0.052, z: -0.135 },
      psuShroudHeightMm: 105,
      driveBayCenter: { x: -0.018, y: 0.052, z: 0.095 },
      frontFanCenter: { x: 0.0, y: 0.275, z: 0.215 },
      topRadiatorCenter: { x: -0.01, y: 0.486, z: 0.0 },
      rearFanCenter: { x: -0.01, y: 0.38, z: -0.22 },
    },
  },
  MINI_ITX_SFF: {
    archetypeId: "MINI_ITX_SFF",
    outerMm: { width: 175, height: 320, depth: 335 },
    supportedMoboFormFactors: ["Mini-ITX"],
    maxGpuLengthMm: 280,
    maxCpuCoolerHeightMm: 135,
    supportedRadiatorSizesMm: [120, 240],
    fanSlotCount: 2,
    mountingZones: {
      motherboardCenter: { x: -0.042, y: 0.195, z: -0.03 },
      psuBayCenter: { x: -0.01, y: 0.04, z: -0.085 },
      psuShroudHeightMm: 80,
      driveBayCenter: { x: -0.01, y: 0.04, z: 0.06 },
      frontFanCenter: { x: 0.0, y: 0.175, z: 0.145 },
      topRadiatorCenter: { x: -0.01, y: 0.298, z: 0.0 },
      rearFanCenter: { x: -0.01, y: 0.24, z: -0.145 },
    },
  },
};

function inferArchetype(cabinet: PublicComponentDto | null): CabinetArchetypeId {
  if (!cabinet) return "MID_TOWER_ATX";
  const specs = cabinet.specs ?? {};
  const supported = Array.isArray(specs.supportedMoboFormFactors)
    ? specs.supportedMoboFormFactors.map((s) => String(s).toUpperCase())
    : cabinet.formFactor
      ? [cabinet.formFactor.toUpperCase()]
      : [];

  if (supported.some((f) => f.includes("E-ATX") || f.includes("EATX"))) {
    return "FULL_TOWER_EATX";
  }
  if (supported.some((f) => f.includes("ATX") && !f.includes("MICRO") && !f.includes("MINI"))) {
    return "MID_TOWER_ATX";
  }
  if (supported.some((f) => f.includes("MICRO") || f.includes("M-ATX") || f.includes("MATX"))) {
    return "COMPACT_MATX";
  }
  if (supported.some((f) => f.includes("MINI-ITX") || f.includes("ITX"))) {
    return "MINI_ITX_SFF";
  }
  return "MID_TOWER_ATX";
}

/**
 * Resolves a structured cabinet 3D specification directly from the customer's selected
 * cabinet catalogue item (or an explicit reference Mid-Tower frame when no cabinet is picked).
 * Explicitly labels procedural parametric meshes as approximate—never claiming exact OEM CAD.
 */
export function resolveCabinetModelSpec(cabinet: PublicComponentDto | null): CabinetModelSpec {
  const archetypeId = inferArchetype(cabinet);
  const template = ARCHETYPE_DEFAULTS[archetypeId];
  const specs = cabinet?.specs ?? {};

  const maxGpuLengthMm =
    typeof specs.maxGpuLengthMm === "number" && specs.maxGpuLengthMm > 100
      ? specs.maxGpuLengthMm
      : template.maxGpuLengthMm;
  const maxCpuCoolerHeightMm =
    typeof specs.maxCpuCoolerHeightMm === "number" && specs.maxCpuCoolerHeightMm > 50
      ? specs.maxCpuCoolerHeightMm
      : template.maxCpuCoolerHeightMm;

  const supportedMoboFormFactors =
    Array.isArray(specs.supportedMoboFormFactors) && specs.supportedMoboFormFactors.length > 0
      ? specs.supportedMoboFormFactors.map(String)
      : template.supportedMoboFormFactors;

  const supportedRadiatorSizesMm = Array.isArray(specs.supportedRadiatorSizesMm)
    ? specs.supportedRadiatorSizesMm.map(Number).filter((n) => Number.isFinite(n) && n > 0)
    : template.supportedRadiatorSizesMm;

  const depthMm = Math.max(template.outerMm.depth, maxGpuLengthMm + 65);
  const widthMm = Math.max(template.outerMm.width, maxCpuCoolerHeightMm + 48);

  return {
    archetypeId,
    componentId: cabinet?.id ?? null,
    brand: cabinet?.brand ?? "BuildMyRig Reference",
    modelName: cabinet?.modelName ?? "Standard Mid-Tower Reference Chassis",
    representationType: "PROCEDURAL_PARAMETRIC",
    isExactManufacturerModel: false,
    assetUrl: null,
    disclaimer: cabinet
      ? `Approximate scaled parametric 3D representation derived from ${cabinet.brand} ${cabinet.modelName} clearances (${maxGpuLengthMm} mm GPU / ${maxCpuCoolerHeightMm} mm cooler). Not an OEM textured CAD model.`
      : "No cabinet selected yet. Showing an approximate generic ATX reference enclosure.",
    outerMm: {
      width: widthMm,
      height: template.outerMm.height,
      depth: depthMm,
    },
    supportedMoboFormFactors,
    maxGpuLengthMm,
    maxCpuCoolerHeightMm,
    supportedRadiatorSizesMm,
    fanSlotCount: template.fanSlotCount,
    mountingZones: template.mountingZones,
  };
}
