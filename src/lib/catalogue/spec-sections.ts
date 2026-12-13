import type { PublicComponentDto } from "@/services/catalogue.service";

export interface ComponentSpecRow {
  label: string;
  value: string;
}

export interface ComponentSpecSection {
  title: string;
  rows: ComponentSpecRow[];
}

const KNOWN_KEY_LABELS: Record<string, string> = {
  cores: "CPU Cores",
  threads: "CPU Threads",
  baseClockGhz: "Base Clock",
  boostClockGhz: "Boost Clock",
  supportedRamTypes: "Supported Memory",
  maxMemorySpeedMhz: "Max Memory Speed",
  includesStockCooler: "Stock Cooler Included",
  pcieGen: "PCIe Generation",
  architecture: "Architecture / Generation",
  chipset: "Chipset",
  ramSlots: "Memory Slots",
  maxRamGb: "Maximum Memory",
  storageSlots: "Storage Interfaces",
  m2SlotCount: "M.2 Slots",
  sataPorts: "SATA Ports",
  expansionSlots: "Expansion Slots",
  powerConnectors: "Power Connectors",
  biosInfo: "BIOS / Flashback Info",
  capacityPerStickGb: "Capacity per Module",
  sticksInKit: "Module Count",
  totalCapacityGb: "Total Capacity",
  frequencyMhz: "Memory Speed",
  memoryType: "Memory Type",
  casLatency: "CAS Latency",
  vramGb: "VRAM Capacity",
  vramType: "VRAM Type",
  widthMm: "Width",
  slotWidth: "Slot Thickness",
  recommendedPsuWatts: "Recommended PSU",
  efficiencyRating: "Efficiency Certification",
  modularity: "Modularity",
  connectors: "Available Connectors",
  capacityGb: "Storage Capacity",
  interface: "Interface",
  readMbps: "Sequential Read",
  writeMbps: "Sequential Write",
  rpm: "Spindle Speed",
  supportedMoboFormFactors: "Supported Motherboards",
  maxGpuLengthMm: "Max GPU Length",
  maxCpuCoolerHeightMm: "Max CPU Cooler Height",
  supportedRadiatorSizesMm: "Supported Radiators",
  fanSupport: "Fan Capacity",
  coolerType: "Cooler Type",
  supportedSockets: "Supported Sockets",
  radiatorSizeMm: "Radiator Size",
  clearanceNote: "Clearance Notes",
  screenSizeInches: "Screen Size",
  resolution: "Resolution",
  refreshRateHz: "Refresh Rate",
  panelType: "Panel Type",
  connectivity: "Connectivity",
  layout: "Keyboard Layout",
  switchType: "Switch Type",
  sensorType: "Sensor / DPI",
  driverSizeMm: "Driver Size",
  wirelessStandard: "Wireless Standard",
  vaRating: "Capacity (VA / Watts)",
  backupPorts: "Backup Outlets",
  edition: "OS Edition",
  licenseType: "License Type",
  notes: "Accessory Details",
  detailSummary: "Technical Overview",
};

function formatSpecValue(key: string, val: unknown): string | null {
  if (val === null || val === undefined || val === "") {
    return null;
  }
  if (typeof val === "boolean") {
    return val ? "Yes" : "No";
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return null;
    if (key === "supportedRadiatorSizesMm") {
      return val.map((item) => `${item} mm`).join(", ");
    }
    return val.map(String).join(", ");
  }
  if (typeof val === "object") {
    const entries = Object.entries(val as Record<string, unknown>)
      .filter(([, inner]) => inner !== null && inner !== undefined && inner !== "")
      .map(([innerKey, innerVal]) => `${innerKey}: ${String(innerVal)}`);
    return entries.length > 0 ? entries.join(" · ") : null;
  }

  if (key === "baseClockGhz" || key === "boostClockGhz") return `${val} GHz`;
  if (key === "maxMemorySpeedMhz" || key === "frequencyMhz") return `${val} MHz`;
  if (
    key === "maxRamGb" ||
    key === "totalCapacityGb" ||
    key === "capacityPerStickGb" ||
    key === "capacityGb" ||
    key === "vramGb"
  ) {
    return `${val} GB`;
  }
  if (key === "readMbps" || key === "writeMbps") return `${val} MB/s`;
  if (
    key === "widthMm" ||
    key === "maxGpuLengthMm" ||
    key === "maxCpuCoolerHeightMm" ||
    key === "radiatorSizeMm" ||
    key === "driverSizeMm"
  ) {
    return `${val} mm`;
  }
  if (key === "refreshRateHz") return `${val} Hz`;
  if (key === "recommendedPsuWatts") return `${val} W`;
  if (key === "screenSizeInches") return `${val}"`;
  if (key === "rpm") return `${val} RPM`;
  return String(val);
}

function appendSpecKeys(
  specs: Record<string, unknown>,
  keys: string[],
  consumed: Set<string>,
): ComponentSpecRow[] {
  const rows: ComponentSpecRow[] = [];
  for (const key of keys) {
    if (key in specs) {
      const formatted = formatSpecValue(key, specs[key]);
      if (formatted) {
        rows.push({ label: KNOWN_KEY_LABELS[key] ?? key, value: formatted });
      }
      consumed.add(key);
    }
  }
  return rows;
}

/**
 * Formats component specs into structured, customer-readable sections keyed by hardware category.
 * Missing attributes are never fabricated.
 */
export function buildComponentSpecSections(component: PublicComponentDto): ComponentSpecSection[] {
  const specs = component.specs ?? {};
  const consumed = new Set<string>();
  const slug = component.category.slug;

  const coreRows: ComponentSpecRow[] = [
    { label: "Manufacturer", value: component.brand },
    { label: "Model", value: component.modelName },
    { label: "Category", value: component.category.name },
  ];
  if (component.socket) coreRows.push({ label: "Socket", value: component.socket });
  if (component.ddrGeneration) {
    coreRows.push({ label: "DDR Generation", value: component.ddrGeneration });
  }
  if (component.formFactor) coreRows.push({ label: "Form Factor", value: component.formFactor });
  if (component.hasIgpu !== null) {
    coreRows.push({
      label: "Integrated Graphics",
      value: component.hasIgpu ? "Included" : "Requires Dedicated GPU",
    });
  }

  const sections: ComponentSpecSection[] = [{ title: "Core Identity & Platform", rows: coreRows }];

  const catKeysBySlug: Record<string, { title: string; keys: string[] }> = {
    processor: {
      title: "Processor Architecture & Power",
      keys: [
        "architecture",
        "cores",
        "threads",
        "baseClockGhz",
        "boostClockGhz",
        "supportedRamTypes",
        "maxMemorySpeedMhz",
        "pcieGen",
        "includesStockCooler",
      ],
    },
    motherboard: {
      title: "Chipset, Memory & Expansion",
      keys: [
        "chipset",
        "supportedRamTypes",
        "ramSlots",
        "maxRamGb",
        "maxMemorySpeedMhz",
        "m2SlotCount",
        "sataPorts",
        "storageSlots",
        "expansionSlots",
        "powerConnectors",
        "biosInfo",
      ],
    },
    ram: {
      title: "Memory Capacity & Speed",
      keys: [
        "totalCapacityGb",
        "capacityPerStickGb",
        "sticksInKit",
        "frequencyMhz",
        "memoryType",
        "casLatency",
      ],
    },
    gpu: {
      title: "Graphics Architecture & Power",
      keys: [
        "chipset",
        "vramGb",
        "vramType",
        "widthMm",
        "slotWidth",
        "recommendedPsuWatts",
        "powerConnectors",
      ],
    },
    psu: {
      title: "Efficiency & Connectors",
      keys: ["efficiencyRating", "modularity", "connectors"],
    },
    ssd: {
      title: "Storage Capacity & Performance",
      keys: ["capacityGb", "interface", "readMbps", "writeMbps"],
    },
    hdd: {
      title: "Drive Capacity & Mechanics",
      keys: ["capacityGb", "interface", "rpm", "readMbps"],
    },
    cabinet: {
      title: "Clearance & Cooling Support",
      keys: [
        "supportedMoboFormFactors",
        "maxGpuLengthMm",
        "maxCpuCoolerHeightMm",
        "supportedRadiatorSizesMm",
        "fanSupport",
      ],
    },
    "cpu-cooler": {
      title: "Cooler Type & Clearance",
      keys: ["coolerType", "supportedSockets", "radiatorSizeMm", "clearanceNote"],
    },
  };

  const catConfig = catKeysBySlug[slug];
  if (catConfig) {
    const catRows = appendSpecKeys(specs, catConfig.keys, consumed);
    if (catRows.length > 0) {
      sections.push({ title: catConfig.title, rows: catRows });
    }
  }

  const powerDimRows: ComponentSpecRow[] = [];
  if (component.tdpWatts !== null) {
    powerDimRows.push({ label: "TDP / Power Draw", value: `${component.tdpWatts} W` });
  }
  if (component.peakWatts !== null) {
    powerDimRows.push({ label: "Peak Power Draw", value: `${component.peakWatts} W` });
  }
  if (component.wattageRating !== null) {
    powerDimRows.push({ label: "Rated Wattage", value: `${component.wattageRating} W` });
  }
  if (component.lengthMm !== null) {
    powerDimRows.push({ label: "Length", value: `${component.lengthMm} mm` });
  }
  if (component.heightMm !== null) {
    powerDimRows.push({ label: "Height", value: `${component.heightMm} mm` });
  }
  if (component.warrantyText) {
    powerDimRows.push({ label: "Manufacturer Warranty", value: component.warrantyText });
  }
  if (powerDimRows.length > 0) {
    sections.push({ title: "Power, Dimensions & Warranty", rows: powerDimRows });
  }

  const remainingRows: ComponentSpecRow[] = [];
  for (const [key, val] of Object.entries(specs)) {
    if (consumed.has(key)) continue;
    const formatted = formatSpecValue(key, val);
    if (formatted) {
      remainingRows.push({ label: KNOWN_KEY_LABELS[key] ?? key, value: formatted });
    }
  }
  if (remainingRows.length > 0) {
    sections.push({ title: "Additional Specifications", rows: remainingRows });
  }

  return sections;
}

/**
 * Generates up to 4 concise technical badges per card for mobile component browsing.
 */
export function formatCompactCardSpecs(component: PublicComponentDto): string[] {
  const pills: string[] = [];
  const specs = component.specs ?? {};

  if (component.socket) pills.push(`Socket ${component.socket}`);
  if (component.ddrGeneration) pills.push(component.ddrGeneration);
  if (component.formFactor) pills.push(component.formFactor);
  if (typeof specs.chipset === "string" && specs.chipset) pills.push(specs.chipset);
  if (typeof specs.vramGb === "number") pills.push(`${specs.vramGb} GB VRAM`);
  if (typeof specs.totalCapacityGb === "number") pills.push(`${specs.totalCapacityGb} GB`);
  else if (typeof specs.capacityGb === "number") pills.push(`${specs.capacityGb} GB`);
  if (typeof specs.frequencyMhz === "number") pills.push(`${specs.frequencyMhz} MHz`);
  if (typeof specs.interface === "string" && specs.interface) pills.push(specs.interface);
  if (component.wattageRating !== null) pills.push(`${component.wattageRating}W PSU`);
  else if (component.tdpWatts !== null) pills.push(`${component.tdpWatts}W TDP`);
  if (typeof specs.efficiencyRating === "string" && specs.efficiencyRating) {
    pills.push(specs.efficiencyRating);
  }
  if (component.lengthMm !== null && component.category.slug === "gpu") {
    pills.push(`${component.lengthMm} mm`);
  }

  return Array.from(new Set(pills)).slice(0, 4);
}
