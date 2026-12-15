import {
  evaluateBuilderConfiguration,
  type BuilderSelectedSlotItem,
} from "@/lib/builder/compatibility";
import { build3DAssemblyPlan, type PcAssembly3DPlan } from "@/lib/three/component-placement";
import type { PublicComponentDto } from "@/services/catalogue.service";

export type ShowcaseChapterId = "OVERVIEW" | "CPU" | "RAM" | "MOTHERBOARD" | "GPU" | "PSU";

export interface ShowcaseChapterSpec {
  id: ShowcaseChapterId;
  number: string;
  label: string;
  summary: string;
  targetComponentId: string | null;
  detailPoints: readonly string[];
  glassFade: boolean;
}

export const SHOWCASE_CHAPTERS: readonly ShowcaseChapterSpec[] = [
  {
    id: "CPU",
    number: "01",
    label: "Processor (CPU)",
    summary: "Socket alignment, thermal design power (TDP), and core thread profiles.",
    targetComponentId: "showcase-cpu",
    detailPoints: [
      "AM5 reference socket footprint aligned on motherboard socket bay",
      "Verified socket pairing & integrated/discrete cooler headroom",
    ],
    glassFade: true,
  },
  {
    id: "RAM",
    number: "02",
    label: "Memory (RAM)",
    summary: "DDR generation support, module kit capacity, and motherboard DIMM slot count.",
    targetComponentId: "showcase-ram",
    detailPoints: [
      "DDR5 dual-channel bank seated right of processor socket",
      "Checked against motherboard DIMM generation and speed ceiling",
    ],
    glassFade: true,
  },
  {
    id: "MOTHERBOARD",
    number: "03",
    label: "Motherboard & Storage",
    summary: "ATX, micro-ATX, or ITX board sizing paired cleanly with M.2 NVMe & SATA lanes.",
    targetComponentId: "showcase-mobo",
    detailPoints: [
      "Standard ATX form-factor tray mount inside Mid-Tower reference enclosure",
      "M.2 NVMe slot clearance checked alongside chassis standoffs",
    ],
    glassFade: true,
  },
  {
    id: "GPU",
    number: "04",
    label: "Graphics Card (GPU)",
    summary:
      "Physical chassis card-length clearance checked directly against your selected cabinet.",
    targetComponentId: "showcase-gpu",
    detailPoints: [
      "310 mm triple-fan GPU clearance verified inside 350 mm ATX cabinet bay",
      "Triggers immediate physical fit alerts if length exceeds cabinet support",
    ],
    glassFade: true,
  },
  {
    id: "PSU",
    number: "05",
    label: "Power Supply (SMPS)",
    summary: "Estimated peak system draw plus continuous recommended wattage headroom validation.",
    targetComponentId: "showcase-psu",
    detailPoints: [
      "Bottom-shroud modular ATX unit powering CPU, GPU, cooling & storage",
      "Recommended wattage headroom computed from component TDP/peak profiles",
    ],
    glassFade: false,
  },
];

function createReferenceComponent(
  id: string,
  categorySlug: string,
  categoryName: string,
  modelName: string,
  specs: Record<string, unknown>,
  extra: Partial<PublicComponentDto> = {},
): PublicComponentDto {
  return {
    id,
    slug: id,
    skuCode: id.toUpperCase(),
    brand: "BuildMyRig Reference",
    modelName,
    shortSpecSummary: null,
    description: null,
    warrantyText: null,
    category: { id: `cat-${categorySlug}`, slug: categorySlug, name: categoryName },
    socket: extra.socket ?? null,
    ddrGeneration: extra.ddrGeneration ?? null,
    formFactor: extra.formFactor ?? null,
    tdpWatts: extra.tdpWatts ?? null,
    peakWatts: extra.peakWatts ?? null,
    wattageRating: extra.wattageRating ?? null,
    hasIgpu: extra.hasIgpu ?? null,
    lengthMm: extra.lengthMm ?? null,
    heightMm: extra.heightMm ?? null,
    specs,
    compatibilityReadiness: { ready: true, missingAttributes: [] },
    primaryImageUrl: null,
    images: [],
    shopAvailability: null,
  };
}

/**
 * Generates an authoritative non-OEM parametric workstation plan reusing
 * BuildMyRig's production compatibility & 3D placement rules with zero pricing metadata.
 */
export function buildShowcaseAssemblyPlan(): PcAssembly3DPlan {
  const items: BuilderSelectedSlotItem[] = [
    {
      quantity: 1,
      component: createReferenceComponent(
        "showcase-cabinet",
        "cabinet",
        "Cabinet",
        "ATX Dual-Glass Chassis",
        {
          supportedMoboFormFactors: ["ATX", "Micro-ATX", "Mini-ITX"],
          maxGpuLengthMm: 350,
          maxCpuCoolerHeightMm: 165,
        },
        { formFactor: "ATX" },
      ),
    },
    {
      quantity: 1,
      component: createReferenceComponent(
        "showcase-mobo",
        "motherboard",
        "Motherboard",
        "ATX Workstation Board",
        { socket: "AM5", ramType: "DDR5", formFactor: "ATX", m2Slots: 3 },
        { socket: "AM5", ddrGeneration: "DDR5", formFactor: "ATX" },
      ),
    },
    {
      quantity: 1,
      component: createReferenceComponent(
        "showcase-cpu",
        "processor",
        "Processor",
        "8-Core Desktop Processor",
        { socket: "AM5", supportedRamTypes: ["DDR5"], cores: 8, tdpWatts: 120 },
        { socket: "AM5", ddrGeneration: "DDR5", tdpWatts: 120 },
      ),
    },
    {
      quantity: 2,
      component: createReferenceComponent(
        "showcase-ram",
        "ram",
        "RAM",
        "Dual-Channel DDR5 Kit",
        { ramType: "DDR5", capacityGb: 32 },
        { ddrGeneration: "DDR5" },
      ),
    },
    {
      quantity: 1,
      component: createReferenceComponent(
        "showcase-gpu",
        "gpu",
        "Graphics Card",
        "Triple-Fan Discrete GPU",
        { lengthMm: 310, peakWatts: 285, recommendedPsuWatts: 750 },
        { lengthMm: 310, tdpWatts: 285, peakWatts: 285 },
      ),
    },
    {
      quantity: 1,
      component: createReferenceComponent(
        "showcase-ssd",
        "ssd",
        "SSD",
        "NVMe M.2 Solid State Drive",
        { interface: "M.2 NVMe" },
      ),
    },
    {
      quantity: 1,
      component: createReferenceComponent(
        "showcase-cooler",
        "cpu-cooler",
        "CPU Cooler",
        "240mm Liquid / Low-Profile Block",
        { heightMm: 68, supportedSockets: ["AM5", "LGA1700"] },
        { heightMm: 68 },
      ),
    },
    {
      quantity: 1,
      component: createReferenceComponent(
        "showcase-psu",
        "psu",
        "Power Supply",
        "850W Modular ATX PSU",
        { wattageRating: 850, modular: "Full" },
        { wattageRating: 850 },
      ),
    },
    {
      quantity: 3,
      component: createReferenceComponent(
        "showcase-fans",
        "case-fans",
        "Case Fans",
        "120mm High-Airflow Fan Array",
        { diameterMm: 120 },
      ),
    },
  ];

  const evaluation = evaluateBuilderConfiguration(items, "GAMING");
  return build3DAssemblyPlan(items, evaluation);
}
