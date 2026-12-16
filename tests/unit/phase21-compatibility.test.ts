import { describe, expect, it } from "vitest";
import {
  COMPATIBILITY_ENGINE_VERSION,
  calculatePsuRequirements,
  evaluateHardwareCompatibility,
} from "@/lib/compatibility";
import type { BuilderSelectedSlotItem } from "@/lib/compatibility/types";
import { compatibilityCheckRequestSchema } from "@/lib/validation/builder";
import { assertNoCommercialFields } from "@/lib/validation/catalogue";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";
import type { PublicComponentDto } from "@/services/catalogue.service";

function makeComponent(
  overrides: Partial<PublicComponentDto> & {
    id: string;
    categorySlug: string;
    categoryName?: string;
    brand: string;
    modelName: string;
  },
): PublicComponentDto {
  const { categorySlug, categoryName, ...rest } = overrides;
  return {
    slug: overrides.id,
    skuCode: `SKU-${overrides.id}`,
    shortSpecSummary: null,
    description: null,
    warrantyText: null,
    category: {
      id: `cat-${categorySlug}`,
      slug: categorySlug,
      name: categoryName ?? categorySlug.toUpperCase(),
    },
    socket: null,
    ddrGeneration: null,
    formFactor: null,
    tdpWatts: null,
    peakWatts: null,
    wattageRating: null,
    hasIgpu: null,
    lengthMm: null,
    heightMm: null,
    specs: {},
    compatibilityReadiness: {
      ready: true,
      missingAttributes: [],
    },
    primaryImageUrl: null,
    images: [],
    shopAvailability: null,
    ...rest,
  };
}

function makeHealthyCoreRig(): BuilderSelectedSlotItem[] {
  const cpu = makeComponent({
    id: "cpu-7800x3d",
    categorySlug: "processor",
    categoryName: "Processor",
    brand: "AMD",
    modelName: "Ryzen 7 7800X3D",
    socket: "AM5",
    ddrGeneration: "DDR5",
    tdpWatts: 120,
    peakWatts: 162,
    hasIgpu: true,
    specs: {
      architecture: "Zen 4",
      generation: "Ryzen 7000",
      maxMemorySpeedMhz: 6000,
      includesStockCooler: false,
    },
  });

  const mobo = makeComponent({
    id: "mobo-b650",
    categorySlug: "motherboard",
    categoryName: "Motherboard",
    brand: "ASUS",
    modelName: "TUF Gaming B650-Plus",
    socket: "AM5",
    ddrGeneration: "DDR5",
    formFactor: "ATX",
    tdpWatts: 45,
    specs: {
      chipset: "B650",
      supportedCpuGenerations: ["Zen 4", "Zen 5"],
      biosInfo: "Out-of-box Zen 4 support",
      ramSlots: 4,
      maxRamGb: 128,
      maxMemorySpeedMhz: 6400,
      supportsEcc: false,
      m2SlotCount: 3,
      sataPorts: 4,
      pcieX16Slots: 1,
    },
  });

  const ram = makeComponent({
    id: "ram-ddr5-32",
    categorySlug: "ram",
    categoryName: "RAM",
    brand: "G.Skill",
    modelName: "Flare X5 32GB (2x16GB)",
    ddrGeneration: "DDR5",
    formFactor: "DIMM",
    specs: {
      sticksInKit: 2,
      totalCapacityGb: 32,
      frequencyMhz: 6000,
      memoryType: "Non-ECC UDIMM",
    },
  });

  const gpu = makeComponent({
    id: "gpu-rtx4070s",
    categorySlug: "gpu",
    categoryName: "Graphics Card",
    brand: "ASUS",
    modelName: "Dual RTX 4070 Super",
    tdpWatts: 220,
    peakWatts: 245,
    lengthMm: 267,
    specs: {
      chipset: "RTX 4070 Super",
      slotThickness: 2.56,
      powerConnectors: ["1x 16-pin"],
    },
  });

  const ssd = makeComponent({
    id: "ssd-sn850x",
    categorySlug: "ssd",
    categoryName: "SSD",
    brand: "WD",
    modelName: "Black SN850X 1TB",
    formFactor: "M.2 2280",
    specs: {
      interface: "NVMe PCIe 4.0",
      capacityGb: 1000,
    },
  });

  const cooler = makeComponent({
    id: "cooler-ak620",
    categorySlug: "cpu-cooler",
    categoryName: "CPU Cooler",
    brand: "DeepCool",
    modelName: "AK620",
    heightMm: 160,
    specs: {
      coolerType: "AIR",
      supportedSockets: ["AM5", "AM4", "LGA1700"],
    },
  });

  const psu = makeComponent({
    id: "psu-rm750e",
    categorySlug: "psu",
    categoryName: "Power Supply",
    brand: "Corsair",
    modelName: "RM750e ATX 3.0",
    formFactor: "ATX",
    wattageRating: 750,
    lengthMm: 140,
    specs: {
      connectors: {
        native16Pin: 1,
        pcie8Pin: 4,
        eps8Pin: 2,
        sata: 6,
      },
    },
  });

  const cabinet = makeComponent({
    id: "case-lancool216",
    categorySlug: "cabinet",
    categoryName: "Cabinet",
    brand: "Lian Li",
    modelName: "Lancool 216",
    formFactor: "ATX",
    specs: {
      supportedMoboFormFactors: ["ATX", "Micro-ATX", "Mini-ITX"],
      supportedPsuFormFactors: ["ATX"],
      maxGpuLengthMm: 392,
      maxCpuCoolerHeightMm: 180,
      maxPsuLengthMm: 220,
      supportedRadiatorSizesMm: [240, 280, 360],
    },
  });

  return [
    { component: cpu, quantity: 1 },
    { component: mobo, quantity: 1 },
    { component: ram, quantity: 1 },
    { component: gpu, quantity: 1 },
    { component: ssd, quantity: 1 },
    { component: cooler, quantity: 1 },
    { component: psu, quantity: 1 },
    { component: cabinet, quantity: 1 },
  ];
}

describe("Phase 21 Hardware Compatibility Engine & PSU Power Calculator", () => {
  it("verifies a complete healthy rig as COMPATIBLE with versioned findings and zero price fields", () => {
    const items = makeHealthyCoreRig();
    const report = evaluateHardwareCompatibility(items, "GAMING");

    expect(report.engineVersion).toBe(COMPATIBILITY_ENGINE_VERSION);
    expect(report.overallOutcome).toBe("COMPATIBLE");
    expect(report.visualState).toBe("COMPATIBLE");
    expect(report.dbStatus).toBe("COMPATIBLE");
    expect(report.incompatibleFindings).toEqual([]);
    expect(report.needsReviewFindings).toEqual([]);
    expect(report.compatibleFindings.length).toBeGreaterThanOrEqual(8);
    expect(report.psuReport.psuStatus).toBe("COMPATIBLE");
    expect(report.psuReport.breakdown.gpuWatts).toBe(245);
    expect(report.psuReport.breakdown.transientSpikeHeadroomWatts).toBeGreaterThan(0);
    expect(report.psuReport.requiredConnectors.gpu16Pin).toBe(1);
    expect(report.psuReport.isEstimatedNotice).toContain("Estimated wattage only");
    expect(findForbiddenCommercialKeys(report)).toEqual([]);
  });

  it("detects CPU/Motherboard socket mismatch and refuses false confirmation when chipset/BIOS specs are missing", () => {
    const items = makeHealthyCoreRig();
    const lgaMobo = makeComponent({
      id: "mobo-z790",
      categorySlug: "motherboard",
      brand: "MSI",
      modelName: "PRO Z790-A",
      socket: "LGA1700",
      ddrGeneration: "DDR5",
      formFactor: "ATX",
      specs: { chipset: "Z790", supportedCpuGenerations: ["13th Gen", "14th Gen"] },
    });
    const socketConflict = evaluateHardwareCompatibility(
      items.map((i) =>
        i.component.category.slug === "motherboard" ? { ...i, component: lgaMobo } : i,
      ),
    );
    expect(socketConflict.overallOutcome).toBe("INCOMPATIBLE");
    expect(socketConflict.incompatibleFindings.some((f) => f.ruleId === "CPU_MOBO_SOCKET")).toBe(
      true,
    );

    // Same socket (AM5) BUT motherboard lacks supportedCpuGenerations -> MUST return NEEDS_REVIEW, NOT COMPATIBLE!
    const incompleteMobo = makeComponent({
      id: "mobo-incomplete-bios",
      categorySlug: "motherboard",
      brand: "ASRock",
      modelName: "B650M-HDV",
      socket: "AM5",
      ddrGeneration: "DDR5",
      formFactor: "ATX",
      specs: { chipset: "B650", ramSlots: 4, maxRamGb: 128, maxMemorySpeedMhz: 6400 },
    });
    const biosMissing = evaluateHardwareCompatibility(
      items.map((i) =>
        i.component.category.slug === "motherboard" ? { ...i, component: incompleteMobo } : i,
      ),
    );
    expect(biosMissing.overallOutcome).toBe("NEEDS_REVIEW");
    const biosFinding = biosMissing.findings.find((f) => f.ruleId === "CPU_MOBO_CHIPSET_BIOS");
    expect(biosFinding?.status).toBe("NEEDS_REVIEW");
    expect(biosFinding?.missingInfo.length).toBeGreaterThan(0);

    // Same socket (AM5) where CPU generation requires a BIOS flash first -> NEEDS_REVIEW advisory
    const biosFlashMobo = makeComponent({
      id: "mobo-bios-flash",
      categorySlug: "motherboard",
      brand: "Gigabyte",
      modelName: "B650 Eagle",
      socket: "AM5",
      ddrGeneration: "DDR5",
      formFactor: "ATX",
      specs: {
        chipset: "B650",
        supportedCpuGenerations: ["Zen 4", "Zen 5"],
        requiresBiosUpdateFor: ["Zen 4"],
        ramSlots: 4,
        maxRamGb: 128,
        maxMemorySpeedMhz: 6400,
        supportsEcc: false,
        m2SlotCount: 3,
        sataPorts: 4,
        pcieX16Slots: 1,
      },
    });
    const biosUpdateEval = evaluateHardwareCompatibility(
      items.map((i) =>
        i.component.category.slug === "motherboard" ? { ...i, component: biosFlashMobo } : i,
      ),
    );
    expect(biosUpdateEval.findings.find((f) => f.ruleId === "CPU_MOBO_CHIPSET_BIOS")?.status).toBe(
      "NEEDS_REVIEW",
    );
  });

  it("enforces RAM DDR generation, slot count, max capacity, ECC restriction, and XMP frequency review", () => {
    const items = makeHealthyCoreRig();

    // 1. DDR4 RAM on DDR5 motherboard
    const ddr4Ram = makeComponent({
      id: "ram-ddr4",
      categorySlug: "ram",
      brand: "Corsair",
      modelName: "Vengeance LPX 16GB",
      ddrGeneration: "DDR4",
      specs: { sticksInKit: 2, totalCapacityGb: 16, frequencyMhz: 3200 },
    });
    const ddrMismatch = evaluateHardwareCompatibility(
      items.map((i) =>
        i.component.category.slug === "ram" ? { component: ddr4Ram, quantity: 1 } : i,
      ),
    );
    expect(ddrMismatch.incompatibleFindings.some((f) => f.ruleId === "RAM_MOBO_DDR")).toBe(true);

    // 2. Slot count exceeded (3x 2-stick kits = 6 sticks > 4 slots)
    const slotOverflow = evaluateHardwareCompatibility(
      items.map((i) => (i.component.category.slug === "ram" ? { ...i, quantity: 3 } : i)),
    );
    expect(
      slotOverflow.incompatibleFindings.some((f) => f.ruleId === "RAM_MOBO_CAPACITY_SLOTS"),
    ).toBe(true);

    // 3. ECC RAM on Non-ECC motherboard + overclocked frequency warning
    const eccHighMhzRam = makeComponent({
      id: "ram-ecc-7200",
      categorySlug: "ram",
      brand: "Kingston",
      modelName: "Fury Renegade Pro ECC",
      ddrGeneration: "DDR5",
      specs: { sticksInKit: 2, totalCapacityGb: 64, frequencyMhz: 7200, memoryType: "ECC UDIMM" },
    });
    const eccFail = evaluateHardwareCompatibility(
      items.map((i) =>
        i.component.category.slug === "ram" ? { component: eccHighMhzRam, quantity: 1 } : i,
      ),
    );
    expect(eccFail.incompatibleFindings.some((f) => f.ruleId === "RAM_FREQ_ECC")).toBe(true);

    // 4. DDR4 RAM paired directly with DDR5-only CPU before Motherboard is chosen -> MUST flag RAM_CPU_DDR INCOMPATIBLE
    const cpuOnly = items.find((i) => i.component.category.slug === "processor")!;
    const cpuRamMismatch = evaluateHardwareCompatibility([
      cpuOnly,
      { component: ddr4Ram, quantity: 1 },
    ]);
    expect(cpuRamMismatch.overallOutcome).toBe("INCOMPATIBLE");
    expect(cpuRamMismatch.incompatibleFindings.some((f) => f.ruleId === "RAM_CPU_DDR")).toBe(true);
  });

  it("detects GPU length overflow, missing GPU clearance, Air/AIO cooler limits, and motherboard form factor conflicts", () => {
    const items = makeHealthyCoreRig();

    // 1. Huge GPU in compact cabinet
    const hugeGpu = makeComponent({
      id: "gpu-4090-strix",
      categorySlug: "gpu",
      brand: "ASUS",
      modelName: "ROG Strix RTX 4090",
      tdpWatts: 450,
      peakWatts: 480,
      lengthMm: 358,
      specs: { powerConnectors: ["1x 16-pin"], slotThickness: 3.5 },
    });
    const smallCase = makeComponent({
      id: "case-itx",
      categorySlug: "cabinet",
      brand: "NZXT",
      modelName: "H210 Mini",
      formFactor: "Mini-ITX",
      specs: {
        supportedMoboFormFactors: ["Mini-ITX"],
        supportedPsuFormFactors: ["SFX"],
        maxGpuLengthMm: 325,
        maxCpuCoolerHeightMm: 155,
        supportedRadiatorSizesMm: [240],
      },
    });
    const physicalConflict = evaluateHardwareCompatibility(
      items.map((i) => {
        if (i.component.category.slug === "gpu") return { component: hugeGpu, quantity: 1 };
        if (i.component.category.slug === "cabinet") return { component: smallCase, quantity: 1 };
        return i;
      }),
    );
    expect(
      physicalConflict.incompatibleFindings.some((f) => f.ruleId === "GPU_CABINET_CLEARANCE"),
    ).toBe(true);
    expect(
      physicalConflict.incompatibleFindings.some((f) => f.ruleId === "COOLER_CABINET_CLEARANCE"),
    ).toBe(true);
    expect(
      physicalConflict.incompatibleFindings.some((f) => f.ruleId === "MOBO_CABINET_FORM_FACTOR"),
    ).toBe(true);
    expect(
      physicalConflict.incompatibleFindings.some((f) => f.ruleId === "PSU_CABINET_FORM_FACTOR"),
    ).toBe(true);

    // 2. Liquid AIO 360mm in case supporting only 240mm
    const aio360 = makeComponent({
      id: "cooler-360",
      categorySlug: "cpu-cooler",
      brand: "Arctic",
      modelName: "Liquid Freezer III 360",
      specs: {
        coolerType: "AIO",
        radiatorSizeMm: 360,
        supportedSockets: ["AM5", "LGA1700"],
      },
    });
    const aioFail = evaluateHardwareCompatibility(
      items.map((i) => {
        if (i.component.category.slug === "cpu-cooler") return { component: aio360, quantity: 1 };
        if (i.component.category.slug === "cabinet") return { component: smallCase, quantity: 1 };
        return i;
      }),
    );
    expect(
      aioFail.incompatibleFindings.some(
        (f) => f.ruleId === "COOLER_CABINET_CLEARANCE" && f.explanation.includes("360 mm"),
      ),
    ).toBe(true);

    // 3. Missing GPU clearance dimensions returns NEEDS_REVIEW instead of false compatible
    const noLengthGpu = makeComponent({
      id: "gpu-no-dim",
      categorySlug: "gpu",
      brand: "Generic",
      modelName: "OEM GPU",
      tdpWatts: 180,
      lengthMm: null,
      specs: { powerConnectors: ["1x 8-pin"] },
    });
    const missingClearance = evaluateHardwareCompatibility(
      items.map((i) =>
        i.component.category.slug === "gpu" ? { component: noLengthGpu, quantity: 1 } : i,
      ),
    );
    expect(
      missingClearance.findings.find((f) => f.ruleId === "GPU_CABINET_CLEARANCE")?.status,
    ).toBe("NEEDS_REVIEW");
  });

  it("rejects PSU missing PCIe connectors even when wattage is ample, detects under-wattage PSUs, and checks storage lanes", () => {
    const items = makeHealthyCoreRig();

    // 1. High-wattage older PSU WITHOUT native 16-pin connector needed by RTX 4070 Super
    const old850Psu = makeComponent({
      id: "psu-old-850",
      categorySlug: "psu",
      brand: "Legacy",
      modelName: "850W ATX 2.4",
      formFactor: "ATX",
      wattageRating: 850,
      specs: {
        connectors: { native16Pin: 0, pcie8Pin: 4, eps8Pin: 2, sata: 6 },
      },
    });
    const missingConnectorEval = evaluateHardwareCompatibility(
      items.map((i) =>
        i.component.category.slug === "psu" ? { component: old850Psu, quantity: 1 } : i,
      ),
    );
    expect(missingConnectorEval.psuReport.psuStatus).toBe("COMPATIBLE");
    expect(
      missingConnectorEval.incompatibleFindings.some((f) => f.ruleId === "PSU_CONNECTORS_FIT"),
    ).toBe(true);

    // 2. Under-wattage 400W PSU -> PSU_WATTAGE_HEADROOM INCOMPATIBLE
    const tinyPsu = makeComponent({
      id: "psu-400w",
      categorySlug: "psu",
      brand: "Budget",
      modelName: "400W Bronze",
      formFactor: "ATX",
      wattageRating: 400,
      specs: {
        connectors: { native16Pin: 1, pcie8Pin: 2, eps8Pin: 2, sata: 4 },
      },
    });
    const underWattEval = evaluateHardwareCompatibility(
      items.map((i) =>
        i.component.category.slug === "psu" ? { component: tinyPsu, quantity: 1 } : i,
      ),
    );
    expect(underWattEval.psuReport.psuStatus).toBe("INCOMPATIBLE");
    expect(
      underWattEval.incompatibleFindings.some((f) => f.ruleId === "PSU_WATTAGE_HEADROOM"),
    ).toBe(true);

    // 3. Too many M.2 SSDs (4 drives on 3-slot motherboard)
    const ssdOverflow = evaluateHardwareCompatibility(
      items.map((i) => (i.component.category.slug === "ssd" ? { ...i, quantity: 4 } : i)),
    );
    expect(
      ssdOverflow.incompatibleFindings.some((f) => f.ruleId === "STORAGE_MOBO_INTERFACE"),
    ).toBe(true);
  });

  it("flags missing display output on F-series / no-iGPU CPU without GPU and undersized UPS backup capacity", () => {
    const noIgpuCpu = makeComponent({
      id: "cpu-14400f",
      categorySlug: "processor",
      brand: "Intel",
      modelName: "Core i5-14400F",
      socket: "AM5", // Kept matching for targeted rule check
      tdpWatts: 65,
      hasIgpu: false,
      specs: { architecture: "Zen 4", maxMemorySpeedMhz: 6000, includesStockCooler: true },
    });
    const upsSmall = makeComponent({
      id: "ups-600va",
      categorySlug: "ups",
      brand: "APC",
      modelName: "BX600C-IN",
      specs: { capacityVa: 600, maxOutputWatts: 360 },
    });

    const baseWithoutGpu = makeHealthyCoreRig()
      .filter((i) => i.component.category.slug !== "gpu")
      .map((i) =>
        i.component.category.slug === "processor" ? { component: noIgpuCpu, quantity: 1 } : i,
      );
    baseWithoutGpu.push({ component: upsSmall, quantity: 1 });

    const res = evaluateHardwareCompatibility(baseWithoutGpu);
    expect(res.incompatibleFindings.some((f) => f.ruleId === "DISPLAY_OUTPUT_CHECK")).toBe(true);
    expect(res.needsReviewFindings.some((f) => f.ruleId === "UPS_CAPACITY_CHECK")).toBe(true);

    // Dedicated PSU calculator check accepts custom headroom multiplier
    const customPsu = calculatePsuRequirements(makeHealthyCoreRig(), {
      headroomMultiplier: 1.35,
      gpuSpikeAllowanceRatio: 0.3,
    });
    expect(customPsu.recommendedPsuWatts).toBeGreaterThanOrEqual(650);
  });

  it("validates compatibility API request schemas and rejects commercial pricing keys", () => {
    expect(() =>
      assertNoCommercialFields({
        shopSlug: "alpha-pc",
        items: [],
        purchase_price: 5000,
      }),
    ).toThrow();

    const parsed = compatibilityCheckRequestSchema.parse({
      shopSlug: null,
      purpose: "GAMING",
      items: [{ componentId: "00000000-0000-4000-8000-000000000001", quantity: 1 }],
    });
    expect(parsed.purpose).toBe("GAMING");
    expect(parsed.items).toHaveLength(1);
  });
});
