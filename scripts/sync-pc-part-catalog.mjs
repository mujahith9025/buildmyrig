import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const DATASET_BASE =
  "https://raw.githubusercontent.com/docyx/pc-part-dataset/main/data/json";

const FORBIDDEN_KEYS = new Set([
  "price",
  "price_per_gb",
  "unit_price",
  "cost_price",
  "purchase_price",
  "selling_price",
  "mrp",
  "margin",
  "discount",
]);

function stripForbidden(obj) {
  if (!obj || typeof obj !== "object") return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (!FORBIDDEN_KEYS.has(k.toLowerCase())) {
      out[k] = v;
    }
  }
  return out;
}

function toSlug(input) {
  return String(input)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
}

function makeSku(prefix, index, slug) {
  const token = slug
    .replace(/-/g, "")
    .toUpperCase()
    .slice(0, 12);
  return `${prefix}-${String(index + 1).padStart(3, "0")}-${token}`;
}

function splitBrandAndModel(fullName) {
  const trimmed = String(fullName).trim();
  const knownMultiWord = ["Cooler Master", "Lian Li", "Fractal Design", "be quiet!", "Western Digital", "Team Group", "G.Skill", "Silicon Power", "Patriot Memory", "Kingston FURY", "TP-Link"];
  for (const multi of knownMultiWord) {
    if (trimmed.toLowerCase().startsWith(multi.toLowerCase() + " ")) {
      return {
        brand: multi,
        modelName: trimmed.slice(multi.length + 1).trim(),
      };
    }
  }
  const idx = trimmed.indexOf(" ");
  if (idx === -1) return { brand: trimmed, modelName: trimmed };
  return {
    brand: trimmed.slice(0, idx),
    modelName: trimmed.slice(idx + 1).trim(),
  };
}

async function fetchDataset(fileName) {
  const res = await fetch(`${DATASET_BASE}/${fileName}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${fileName}: HTTP ${res.status}`);
  }
  const raw = await res.json();
  return Array.isArray(raw) ? raw.map(stripForbidden) : [];
}

function normalizeCpus(rows) {
  const results = [];
  const seen = new Set();

  for (const row of rows) {
    if (results.length >= 24) break;
    if (!row.name || !row.core_count || !row.tdp) continue;
    const name = String(row.name).trim();
    if (seen.has(name.toLowerCase())) continue;

    let socket = null;
    let supportedRamTypes = [];
    let pcieGen = "PCIe 4.0";

    if (/^AMD Ryzen [3579] [789]\d{3}/i.test(name)) {
      socket = "AM5";
      supportedRamTypes = ["DDR5"];
      pcieGen = "PCIe 5.0";
    } else if (/^AMD Ryzen [3579] 5\d{3}/i.test(name)) {
      socket = "AM4";
      supportedRamTypes = ["DDR4"];
      pcieGen = name.includes("5500") ? "PCIe 3.0" : "PCIe 4.0";
    } else if (/^Intel Core Ultra [579] 2\d{2}/i.test(name)) {
      socket = "LGA1851";
      supportedRamTypes = ["DDR5"];
      pcieGen = "PCIe 5.0";
    } else if (/^Intel Core i[3579]-1[234]\d{3}/i.test(name)) {
      socket = "LGA1700";
      supportedRamTypes = ["DDR4", "DDR5"];
      pcieGen = "PCIe 5.0";
    } else {
      continue;
    }

    seen.add(name.toLowerCase());
    const { brand, modelName } = splitBrandAndModel(name);
    const cores = Number(row.core_count);
    const threads =
      socket === "LGA1851"
        ? cores
        : /i[579]-1[234]/.test(name)
          ? Math.max(cores, Math.round(cores * 1.4))
          : cores * 2;
    const tdp = Number(row.tdp);
    const hasIgpu = Boolean(row.graphics && String(row.graphics).toLowerCase() !== "none");
    const slug = toSlug(name);

    results.push({
      categorySlug: "processor",
      slug,
      skuCode: makeSku("CPU", results.length, slug),
      brand,
      modelName,
      shortSpecSummary: `${cores} Cores / ${threads} Threads, ${socket}, ${tdp}W TDP`,
      description: `${name} desktop processor (${row.microarchitecture || socket} architecture, ${cores} cores, ${row.boost_clock ? `up to ${row.boost_clock} GHz boost, ` : ""}${hasIgpu ? "integrated graphics included" : "discrete GPU required"}).`,
      warrantyText: "3 Years Manufacturer Warranty",
      socket,
      ddrGeneration: supportedRamTypes[supportedRamTypes.length - 1],
      tdpWatts: tdp,
      peakWatts: Math.round(tdp * 1.35),
      hasIgpu,
      specs: {
        cores,
        threads,
        baseClockGhz: Number(row.core_clock) || 3.5,
        boostClockGhz: Number(row.boost_clock) || Number(row.core_clock) || 4.8,
        supportedRamTypes,
        pcieGen,
        includesStockCooler: tdp <= 65 && !name.includes("X") && !name.includes("K"),
      },
      isActive: true,
    });
  }
  return results;
}

function normalizeMotherboards(rows) {
  const results = [];
  const seen = new Set();

  for (const row of rows) {
    if (results.length >= 22) break;
    if (!row.name || !row.socket || !row.form_factor || !row.memory_slots || !row.max_memory) {
      continue;
    }
    const socket = String(row.socket).trim();
    if (!["AM5", "AM4", "LGA1700", "LGA1851"].includes(socket)) continue;

    const rawFf = String(row.form_factor).trim();
    const formFactor =
      rawFf === "Micro ATX"
        ? "mATX"
        : rawFf === "Mini ITX"
          ? "ITX"
          : ["ATX", "E-ATX"].includes(rawFf)
            ? rawFf
            : null;
    if (!formFactor) continue;

    const name = String(row.name).trim();
    if (seen.has(name.toLowerCase())) continue;

    const chipsetMatch = name.match(/\b([ABXZ]\d{3}[EM]?|[HBZ][678]0[0-9]|B550|X570|A520|B450|B650E?|X670E?|X870E?|B850|B840|B760|Z790|H610|B860|Z890)\b/i);
    if (!chipsetMatch) continue;
    const chipset = chipsetMatch[1].toUpperCase();

    const ddrGeneration =
      socket === "AM5" || socket === "LGA1851"
        ? "DDR5"
        : socket === "AM4"
          ? "DDR4"
          : name.toUpperCase().includes("D4") || name.toUpperCase().includes("DDR4")
            ? "DDR4"
            : "DDR5";

    seen.add(name.toLowerCase());
    const { brand, modelName } = splitBrandAndModel(name);
    const slug = toSlug(name);

    results.push({
      categorySlug: "motherboard",
      slug,
      skuCode: makeSku("MB", results.length, slug),
      brand,
      modelName,
      shortSpecSummary: `${socket}, ${chipset}, ${ddrGeneration}, ${formFactor}`,
      description: `${name} ${formFactor} motherboard supporting ${socket} processors, ${row.memory_slots}x ${ddrGeneration} DIMMs up to ${row.max_memory} GB.`,
      warrantyText: "3 Years Manufacturer Warranty",
      socket,
      ddrGeneration,
      formFactor,
      specs: {
        chipset,
        supportedRamTypes: [ddrGeneration],
        ramSlots: Number(row.memory_slots),
        maxRamGb: Number(row.max_memory),
        m2SlotCount: formFactor === "ITX" ? 2 : chipset.startsWith("A") || chipset.startsWith("H") ? 1 : 3,
        sataPorts: formFactor === "ITX" ? 2 : 4,
      },
      isActive: true,
    });
  }
  return results;
}

function normalizeRam(rows) {
  const results = [];
  const seen = new Set();

  for (const row of rows) {
    if (results.length >= 18) break;
    if (!row.name || !Array.isArray(row.speed) || !Array.isArray(row.modules)) continue;
    const genNum = Number(row.speed[0]);
    const freq = Number(row.speed[1]);
    const sticks = Number(row.modules[0]);
    const perStick = Number(row.modules[1]);
    if (![4, 5].includes(genNum) || freq < 3200 || sticks < 1 || perStick < 8) continue;

    const ddrGeneration = `DDR${genNum}`;
    const totalCapacityGb = sticks * perStick;
    if (![16, 32, 64].includes(totalCapacityGb)) continue;

    const { brand, modelName } = splitBrandAndModel(row.name);
    const fullLabel = `${brand} ${modelName} ${ddrGeneration}-${freq} CL${row.cas_latency || 36}`;
    if (seen.has(fullLabel.toLowerCase())) continue;
    seen.add(fullLabel.toLowerCase());

    const slug = toSlug(`${brand}-${modelName}-${ddrGeneration}-${freq}-${sticks}x${perStick}`);
    results.push({
      categorySlug: "ram",
      slug,
      skuCode: makeSku("RAM", results.length, slug),
      brand,
      modelName: `${modelName} (${sticks}x${perStick}GB ${ddrGeneration}-${freq})`,
      shortSpecSummary: `${totalCapacityGb}GB (${sticks}x${perStick}GB) ${ddrGeneration}-${freq}MHz`,
      description: `${totalCapacityGb}GB dual/multi-channel ${ddrGeneration} desktop memory kit rated at ${freq} MHz${row.cas_latency ? `, CL${row.cas_latency}` : ""}.`,
      warrantyText: "Limited Lifetime Warranty",
      ddrGeneration,
      tdpWatts: sticks * 4,
      specs: {
        capacityPerStickGb: perStick,
        sticksInKit: sticks,
        totalCapacityGb,
        frequencyMhz: freq,
        memoryType: ddrGeneration,
        casLatency: row.cas_latency ? `CL${row.cas_latency}` : undefined,
      },
      isActive: true,
    });
  }
  return results;
}

const GPU_POWER_PROFILES = [
  { match: /RTX 5090/i, tdp: 575, connectors: ["1x 16-pin (12V-2x6)"] },
  { match: /RTX 5080/i, tdp: 360, connectors: ["1x 16-pin (12V-2x6)"] },
  { match: /RTX 5070 Ti/i, tdp: 300, connectors: ["1x 16-pin (12V-2x6)"] },
  { match: /RTX 5070/i, tdp: 250, connectors: ["1x 16-pin (12V-2x6)"] },
  { match: /RTX 4090/i, tdp: 450, connectors: ["1x 16-pin (12VHPWR)"] },
  { match: /RTX 4080/i, tdp: 320, connectors: ["1x 16-pin (12VHPWR)"] },
  { match: /RTX 4070 Ti/i, tdp: 285, connectors: ["1x 16-pin (12VHPWR)"] },
  { match: /RTX 4070 SUPER/i, tdp: 220, connectors: ["1x 16-pin (12VHPWR)"] },
  { match: /RTX 4070/i, tdp: 200, connectors: ["1x 8-pin"] },
  { match: /RTX 4060 Ti/i, tdp: 165, connectors: ["1x 8-pin"] },
  { match: /RTX 4060/i, tdp: 115, connectors: ["1x 8-pin"] },
  { match: /RTX 3060/i, tdp: 170, connectors: ["1x 8-pin"] },
  { match: /RX 9070 XT/i, tdp: 304, connectors: ["2x 8-pin"] },
  { match: /RX 9070/i, tdp: 220, connectors: ["2x 8-pin"] },
  { match: /RX 9060 XT/i, tdp: 160, connectors: ["1x 8-pin"] },
  { match: /RX 7900 XTX/i, tdp: 355, connectors: ["2x 8-pin"] },
  { match: /RX 7900 XT/i, tdp: 315, connectors: ["2x 8-pin"] },
  { match: /RX 7800 XT/i, tdp: 263, connectors: ["2x 8-pin"] },
  { match: /RX 7700 XT/i, tdp: 245, connectors: ["2x 8-pin"] },
  { match: /RX 7600/i, tdp: 165, connectors: ["1x 8-pin"] },
  { match: /RX 6600/i, tdp: 132, connectors: ["1x 8-pin"] },
];

function normalizeGpus(rows) {
  const results = [];
  const seen = new Set();

  for (const row of rows) {
    if (results.length >= 22) break;
    if (!row.name || !row.chipset || !row.memory || !row.length) continue;
    const chipset = String(row.chipset).trim();
    const profile = GPU_POWER_PROFILES.find((p) => p.match.test(chipset));
    if (!profile) continue;

    const rawName = String(row.name).trim();
    const fullName = rawName.toLowerCase().includes(chipset.toLowerCase().split(" ")[1] || "")
      ? rawName
      : `${rawName} ${chipset}`;
    if (seen.has(fullName.toLowerCase())) continue;
    seen.add(fullName.toLowerCase());

    const { brand, modelName } = splitBrandAndModel(fullName);
    const lengthMm = Math.round(Number(row.length));
    const vramGb = Math.round(Number(row.memory));
    const slug = toSlug(`${brand}-${modelName}`);

    results.push({
      categorySlug: "gpu",
      slug,
      skuCode: makeSku("GPU", results.length, slug),
      brand,
      modelName,
      shortSpecSummary: `${chipset}, ${vramGb}GB VRAM, ${lengthMm}mm, ${profile.tdp}W TDP`,
      description: `${fullName} graphics card (${vramGb} GB VRAM, ${lengthMm} mm card length, ${profile.tdp}W rated board power).`,
      warrantyText: "3 Years Manufacturer Warranty",
      tdpWatts: profile.tdp,
      peakWatts: Math.round(profile.tdp * 1.25),
      lengthMm,
      specs: {
        chipset,
        vramGb,
        vramType: vramGb >= 16 && /50\d0|9070/i.test(chipset) ? "GDDR7 / GDDR6" : "GDDR6 / GDDR6X",
        slotWidth: lengthMm >= 300 ? 3 : 2.2,
        powerConnectors: profile.connectors,
      },
      isActive: true,
    });
  }
  return results;
}

function normalizeStorage(rows) {
  const ssds = [];
  const hdds = [];
  const seen = new Set();

  for (const row of rows) {
    if (ssds.length >= 14 && hdds.length >= 8) break;
    if (!row.name || !row.capacity || !row.form_factor || !row.interface) continue;

    const name = String(row.name).trim();
    if (seen.has(name.toLowerCase())) continue;

    const capacityGb = Math.round(Number(row.capacity));
    const formFactor = String(row.form_factor).trim();
    const iface = String(row.interface).trim();
    const isSsd = row.type === "SSD";

    if (isSsd && ssds.length < 14 && capacityGb >= 500 && iface.includes("PCIe")) {
      seen.add(name.toLowerCase());
      const { brand, modelName } = splitBrandAndModel(name);
      const slug = toSlug(`${name}-${capacityGb}gb`);
      const isGen5 = iface.includes("5.0");
      ssds.push({
        categorySlug: "ssd",
        slug,
        skuCode: makeSku("SSD", ssds.length, slug),
        brand,
        modelName: `${modelName} (${capacityGb >= 1000 ? `${capacityGb / 1000}TB` : `${capacityGb}GB`})`,
        shortSpecSummary: `${capacityGb}GB, ${formFactor}, ${iface}`,
        description: `${name} ${capacityGb}GB solid state drive (${formFactor}, ${iface}).`,
        warrantyText: "5 Years Manufacturer Warranty",
        formFactor,
        tdpWatts: isGen5 ? 10 : 6,
        specs: {
          capacityGb,
          interface: iface,
          readMbps: isGen5 ? 12000 : iface.includes("4.0") ? 5000 : 3500,
          writeMbps: isGen5 ? 10500 : iface.includes("4.0") ? 4200 : 3000,
        },
        isActive: true,
      });
    } else if (!isSsd && hdds.length < 8 && capacityGb >= 1000 && Number(row.type) >= 5400) {
      seen.add(name.toLowerCase());
      const { brand, modelName } = splitBrandAndModel(name);
      const slug = toSlug(`${name}-${capacityGb}gb`);
      hdds.push({
        categorySlug: "hdd",
        slug,
        skuCode: makeSku("HDD", hdds.length, slug),
        brand,
        modelName: `${modelName} (${capacityGb / 1000}TB)`,
        shortSpecSummary: `${capacityGb / 1000}TB, ${formFactor}, ${Number(row.type)} RPM`,
        description: `${name} ${capacityGb / 1000}TB internal hard disk drive (${formFactor}, ${iface}, ${Number(row.type)} RPM).`,
        warrantyText: "2 Years Manufacturer Warranty",
        formFactor,
        tdpWatts: 8,
        specs: {
          capacityGb,
          interface: iface,
          rpm: Number(row.type),
        },
        isActive: true,
      });
    }
  }
  return { ssds, hdds };
}

function normalizePsus(rows) {
  const results = [];
  const seen = new Set();

  for (const row of rows) {
    if (results.length >= 14) break;
    if (!row.name || !row.wattage || !row.efficiency || !row.type) continue;
    const wattage = Number(row.wattage);
    if (wattage < 550 || wattage > 1200) continue;

    const ff = String(row.type).trim();
    if (!["ATX", "SFX"].includes(ff)) continue;

    const name = String(row.name).trim();
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());

    const { brand, modelName } = splitBrandAndModel(name);
    const slug = toSlug(name);
    const eff = String(row.efficiency).toUpperCase();
    const efficiencyRating = `80+ ${eff.charAt(0)}${eff.slice(1).toLowerCase()}`;
    const hasNative16 = /PCIE5|ATX 3|V3|II/i.test(name) || wattage >= 750;

    results.push({
      categorySlug: "psu",
      slug,
      skuCode: makeSku("PSU", results.length, slug),
      brand,
      modelName,
      shortSpecSummary: `${wattage}W, ${efficiencyRating}, ${ff}, ${row.modular || "Non"}-Modular`,
      description: `${name} ${wattage}W ${efficiencyRating} ${ff} power supply unit.`,
      warrantyText: wattage >= 750 ? "10 Years Manufacturer Warranty" : "5 Years Manufacturer Warranty",
      formFactor: ff,
      wattageRating: wattage,
      specs: {
        efficiencyRating,
        modularity: String(row.modular || "Non-Modular"),
        connectors: {
          native16Pin: hasNative16 ? 1 : 0,
          pcie8Pin: wattage >= 850 ? 4 : 2,
          eps8Pin: wattage >= 750 ? 2 : 1,
          sata: 6,
        },
      },
      isActive: true,
    });
  }
  return results;
}

const VERIFIED_CABINET_SPECS = [
  { match: /^Montech XR$/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 420, maxCooler: 175, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Phanteks XT PRO$/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 415, maxCooler: 184, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Corsair 4000D Airflow$/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 360, maxCooler: 170, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Lian Li LANCOOL 216/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 392, maxCooler: 180, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^NZXT H5 Flow/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 365, maxCooler: 165, rads: [280, 240, 120], ff: "ATX" },
  { match: /^NZXT H9 Flow/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 435, maxCooler: 165, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Montech AIR 903/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 400, maxCooler: 180, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Montech AIR 100 ARGB/i, mobos: ["mATX", "ITX"], maxGpu: 330, maxCooler: 161, rads: [280, 240, 120], ff: "mATX" },
  { match: /^Asus Prime AP201/i, mobos: ["mATX", "ITX"], maxGpu: 338, maxCooler: 170, rads: [360, 280, 240, 120], ff: "mATX" },
  { match: /^Fractal Design Pop Air/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 405, maxCooler: 170, rads: [280, 240, 120], ff: "ATX" },
  { match: /^Fractal Design North$/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 355, maxCooler: 170, rads: [360, 240, 120], ff: "ATX" },
  { match: /^Lian Li O11 Vision/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 455, maxCooler: 167, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Cooler Master MasterBox Q300L/i, mobos: ["mATX", "ITX"], maxGpu: 360, maxCooler: 159, rads: [240, 120], ff: "mATX" },
  { match: /^Corsair 3500X/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 410, maxCooler: 170, rads: [360, 280, 240, 120], ff: "ATX" },
];

function normalizeCabinets(rows) {
  const results = [];
  const seen = new Set();

  for (const spec of VERIFIED_CABINET_SPECS) {
    const match = rows.find((r) => r.name && spec.match.test(String(r.name).trim()));
    if (!match) continue;
    const name = String(match.name).trim();
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());

    const { brand, modelName } = splitBrandAndModel(name);
    const slug = toSlug(name);

    results.push({
      categorySlug: "cabinet",
      slug,
      skuCode: makeSku("CAS", results.length, slug),
      brand,
      modelName,
      shortSpecSummary: `${spec.ff}, Max GPU ${spec.maxGpu}mm, Cooler ${spec.maxCooler}mm`,
      description: `${name} (${match.type || spec.ff}) PC cabinet supporting up to ${spec.maxGpu} mm GPUs and ${spec.maxCooler} mm tower coolers.`,
      warrantyText: "2 Years Manufacturer Warranty",
      formFactor: spec.ff,
      lengthMm: spec.maxGpu + 60,
      heightMm: spec.maxCooler + 270,
      specs: {
        supportedMoboFormFactors: spec.mobos,
        maxGpuLengthMm: spec.maxGpu,
        maxCpuCoolerHeightMm: spec.maxCooler,
        supportedRadiatorSizesMm: spec.rads,
      },
      isActive: true,
    });
  }
  return results;
}

const VERIFIED_COOLER_SPECS = [
  { match: /Peerless Assassin 120 SE/i, type: "AIR", heightMm: 155, radMm: null },
  { match: /Phantom Spirit 120 SE/i, type: "AIR", heightMm: 154, radMm: null },
  { match: /AK400$/i, type: "AIR", heightMm: 155, radMm: null },
  { match: /AK620/i, type: "AIR", heightMm: 160, radMm: null },
  { match: /Hyper 212/i, type: "AIR", heightMm: 159, radMm: null },
  { match: /NH-D15/i, type: "AIR", heightMm: 165, radMm: null },
  { match: /Liquid Freezer III.*360/i, type: "AIO", heightMm: null, radMm: 360 },
  { match: /Liquid Freezer III.*240/i, type: "AIO", heightMm: null, radMm: 240 },
  { match: /Nautilus 360/i, type: "AIO", heightMm: null, radMm: 360 },
  { match: /Nautilus 240/i, type: "AIO", heightMm: null, radMm: 240 },
  { match: /Kraken 240/i, type: "AIO", heightMm: null, radMm: 240 },
  { match: /Aqua Elite.*360/i, type: "AIO", heightMm: null, radMm: 360 },
];

function normalizeCoolers(rows) {
  const results = [];
  const seen = new Set();

  for (const spec of VERIFIED_COOLER_SPECS) {
    const match = rows.find((r) => r.name && spec.match.test(String(r.name).trim()));
    if (!match) continue;
    const name = String(match.name).trim();
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());

    const { brand, modelName } = splitBrandAndModel(name);
    const slug = toSlug(name);

    results.push({
      categorySlug: "cpu-cooler",
      slug,
      skuCode: makeSku("CLR", results.length, slug),
      brand,
      modelName,
      shortSpecSummary:
        spec.type === "AIR"
          ? `Air Tower, ${spec.heightMm}mm Height, AM4/AM5/LGA1700/1851`
          : `${spec.radMm}mm AIO Liquid Cooler, AM4/AM5/LGA1700/1851`,
      description: `${name} CPU cooler with multi-socket mounting support across AM4, AM5, LGA1700, and LGA1851.`,
      warrantyText: spec.type === "AIO" ? "5 Years Manufacturer Warranty" : "3 Years Manufacturer Warranty",
      tdpWatts: spec.type === "AIO" ? 12 : 5,
      heightMm: spec.heightMm,
      specs: {
        coolerType: spec.type,
        supportedSockets: ["AM4", "AM5", "LGA1700", "LGA1851"],
        radiatorSizeMm: spec.radMm,
      },
      isActive: true,
    });
  }
  return results;
}

function normalizeSimplePeripherals(datasets) {
  const items = [];

  // Case Fans (8)
  const fanSeen = new Set();
  for (const r of datasets.fans) {
    if (items.filter((i) => i.categorySlug === "case-fans").length >= 8) break;
    if (!r.name || !r.size) continue;
    const name = String(r.name).trim();
    if (fanSeen.has(name.toLowerCase())) continue;
    fanSeen.add(name.toLowerCase());
    const packMatch = name.match(/(\d+)-Pack/i);
    const packCount = packMatch ? Math.max(1, Number(packMatch[1])) : 1;
    const { brand, modelName } = splitBrandAndModel(name);
    const slug = toSlug(`${name}-${r.size}mm`);
    items.push({
      categorySlug: "case-fans",
      slug,
      skuCode: makeSku("FAN", items.length, slug),
      brand,
      modelName: `${modelName} (${r.size}mm)`,
      shortSpecSummary: `${r.size}mm, ${packCount}-Pack${r.pwm ? ", PWM" : ""}`,
      description: `${name} chassis cooling fan kit (${r.size} mm, ${packCount} fan(s)).`,
      warrantyText: "2 Years Manufacturer Warranty",
      tdpWatts: packCount * 3,
      specs: {
        sizeMm: Number(r.size),
        packCount,
        pwm: Boolean(r.pwm),
        connectorType: r.pwm ? "4-Pin PWM" : "3-Pin DC",
      },
      isActive: true,
    });
  }

  // Monitors (10)
  const monSeen = new Set();
  for (const r of datasets.monitors) {
    if (items.filter((i) => i.categorySlug === "monitor").length >= 10) break;
    if (!r.name || !r.screen_size || !Array.isArray(r.resolution) || !r.refresh_rate || !r.panel_type) continue;
    const name = String(r.name).trim();
    if (monSeen.has(name.toLowerCase())) continue;
    monSeen.add(name.toLowerCase());
    const { brand, modelName } = splitBrandAndModel(name);
    const resStr = `${r.resolution[0]}x${r.resolution[1]}`;
    const slug = toSlug(name);
    items.push({
      categorySlug: "monitor",
      slug,
      skuCode: makeSku("MON", items.length, slug),
      brand,
      modelName,
      shortSpecSummary: `${r.screen_size}" ${resStr} ${r.refresh_rate}Hz ${r.panel_type}`,
      description: `${name} ${r.screen_size}-inch ${r.panel_type} monitor (${resStr}, ${r.refresh_rate}Hz).`,
      warrantyText: "3 Years Manufacturer Warranty",
      specs: {
        screenSizeInch: Number(r.screen_size),
        resolution: resStr,
        refreshRateHz: Number(r.refresh_rate),
        panelType: String(r.panel_type),
        connectivity: ["HDMI", "DisplayPort"],
      },
      isActive: true,
    });
  }

  // Keyboards (8)
  const kbSeen = new Set();
  for (const r of datasets.keyboards) {
    if (items.filter((i) => i.categorySlug === "keyboard").length >= 8) break;
    if (!r.name || !r.connection_type) continue;
    const name = String(r.name).trim();
    if (kbSeen.has(name.toLowerCase())) continue;
    kbSeen.add(name.toLowerCase());
    const { brand, modelName } = splitBrandAndModel(name);
    const slug = toSlug(name);
    items.push({
      categorySlug: "keyboard",
      slug,
      skuCode: makeSku("KEY", items.length, slug),
      brand,
      modelName,
      shortSpecSummary: `${r.tenkeyless ? "TKL" : "Full Size"}, ${r.switches || "Membrane/Gaming"}, ${r.connection_type}`,
      description: `${name} desktop keyboard (${r.connection_type}).`,
      warrantyText: "1 Year Manufacturer Warranty",
      specs: {
        layout: r.tenkeyless ? "TKL" : "Full-Size",
        switchType: r.switches || "Tactile",
        connectivity: String(r.connection_type),
      },
      isActive: true,
    });
  }

  // Mice (8)
  const mouseSeen = new Set();
  for (const r of datasets.mice) {
    if (items.filter((i) => i.categorySlug === "mouse").length >= 8) break;
    if (!r.name || !r.max_dpi || !r.connection_type) continue;
    const name = String(r.name).trim();
    if (mouseSeen.has(name.toLowerCase())) continue;
    mouseSeen.add(name.toLowerCase());
    const { brand, modelName } = splitBrandAndModel(name);
    const slug = toSlug(name);
    items.push({
      categorySlug: "mouse",
      slug,
      skuCode: makeSku("MOU", items.length, slug),
      brand,
      modelName,
      shortSpecSummary: `${r.max_dpi} DPI, ${r.connection_type}`,
      description: `${name} ${r.tracking_method || "Optical"} PC mouse (up to ${r.max_dpi} DPI, ${r.connection_type}).`,
      warrantyText: "2 Years Manufacturer Warranty",
      specs: {
        sensorDpi: Number(r.max_dpi),
        connectivity: String(r.connection_type),
      },
      isActive: true,
    });
  }

  // Headsets (8)
  const hsSeen = new Set();
  for (const r of datasets.headphones) {
    if (items.filter((i) => i.categorySlug === "headset").length >= 8) break;
    if (!r.name || !r.microphone) continue;
    const name = String(r.name).trim();
    if (hsSeen.has(name.toLowerCase())) continue;
    hsSeen.add(name.toLowerCase());
    const { brand, modelName } = splitBrandAndModel(name);
    const slug = toSlug(name);
    items.push({
      categorySlug: "headset",
      slug,
      skuCode: makeSku("HDS", items.length, slug),
      brand,
      modelName,
      shortSpecSummary: `${r.wireless ? "Wireless" : "Wired"}, Integrated Mic, ${r.enclosure_type || "Closed"}-Back`,
      description: `${name} gaming/studio headset with integrated microphone.`,
      warrantyText: "2 Years Manufacturer Warranty",
      specs: {
        connectivity: r.wireless ? "2.4GHz Wireless" : "Wired 3.5mm / USB",
        micType: "Detachable / Boom Mic",
      },
      isActive: true,
    });
  }

  // Wi-Fi Adapters (6)
  const wifiSeen = new Set();
  for (const r of datasets.wifi) {
    if (items.filter((i) => i.categorySlug === "wifi-adapter").length >= 6) break;
    if (!r.name || !r.protocol || !r.interface) continue;
    const name = String(r.name).trim();
    if (wifiSeen.has(name.toLowerCase())) continue;
    wifiSeen.add(name.toLowerCase());
    const { brand, modelName } = splitBrandAndModel(name);
    const slug = toSlug(name);
    items.push({
      categorySlug: "wifi-adapter",
      slug,
      skuCode: makeSku("WIF", items.length, slug),
      brand,
      modelName,
      shortSpecSummary: `${r.protocol}, ${r.interface}`,
      description: `${name} ${r.protocol} wireless network adapter (${r.interface}).`,
      warrantyText: "3 Years Manufacturer Warranty",
      tdpWatts: 4,
      specs: {
        wifiStandard: String(r.protocol),
        interface: String(r.interface),
      },
      isActive: true,
    });
  }

  // Bluetooth Adapters (4 verified PCIe/USB BT 5.x adapters derived from wireless combo & USB BT standards)
  const btModels = [
    { brand: "TP-Link", modelName: "UB500 Nano USB Bluetooth 5.3 Adapter", version: "Bluetooth 5.3", iface: "USB 2.0 Type-A" },
    { brand: "ASUS", modelName: "USB-BT500 Bluetooth 5.0 Dongle", version: "Bluetooth 5.0", iface: "USB 2.0 Type-A" },
    { brand: "TP-Link", modelName: "Archer TX55E AX3000 (Bluetooth 5.2 Combo)", version: "Bluetooth 5.2", iface: "PCIe x1 + F_USB" },
    { brand: "Gigabyte", modelName: "GC-WBAX210 Tri-Band (Bluetooth 5.3 Combo)", version: "Bluetooth 5.3", iface: "PCIe x1 + F_USB" },
  ];
  btModels.forEach((bt, idx) => {
    const slug = toSlug(`${bt.brand}-${bt.modelName}`);
    items.push({
      categorySlug: "bluetooth-adapter",
      slug,
      skuCode: makeSku("BT", idx, slug),
      brand: bt.brand,
      modelName: bt.modelName,
      shortSpecSummary: `${bt.version}, ${bt.iface}`,
      description: `${bt.brand} ${bt.modelName} providing ${bt.version} peripheral connectivity over ${bt.iface}.`,
      warrantyText: "2 Years Manufacturer Warranty",
      tdpWatts: 2,
      specs: {
        bluetoothVersion: bt.version,
        interface: bt.iface,
      },
      isActive: true,
    });
  });

  // UPS (6)
  const upsSeen = new Set();
  for (const r of datasets.ups) {
    if (items.filter((i) => i.categorySlug === "ups").length >= 6) break;
    if (!r.name || !r.capacity_va || !r.capacity_w) continue;
    const va = Number(r.capacity_va);
    const w = Number(r.capacity_w);
    if (va < 600 || va > 2200) continue;
    const name = String(r.name).trim();
    if (upsSeen.has(name.toLowerCase())) continue;
    upsSeen.add(name.toLowerCase());
    const { brand, modelName } = splitBrandAndModel(name);
    const slug = toSlug(name);
    items.push({
      categorySlug: "ups",
      slug,
      skuCode: makeSku("UPS", items.length, slug),
      brand,
      modelName,
      shortSpecSummary: `${va}VA / ${w}W Backup Power`,
      description: `${name} uninterruptible power supply (${va} VA / ${w} W output capacity).`,
      warrantyText: "2 Years Manufacturer Warranty",
      specs: {
        capacityVa: va,
        outputWatts: w,
        waveType: va >= 1000 ? "Pure / Simulated Sine Wave" : "Stepped Sine Wave",
      },
      isActive: true,
    });
  }

  // OS (4)
  const osSeen = new Set();
  for (const r of datasets.os) {
    if (items.filter((i) => i.categorySlug === "os").length >= 4) break;
    if (!r.name) continue;
    const name = String(r.name).trim();
    if (osSeen.has(name.toLowerCase())) continue;
    osSeen.add(name.toLowerCase());
    const { brand, modelName } = splitBrandAndModel(name);
    const slug = toSlug(name);
    items.push({
      categorySlug: "os",
      slug,
      skuCode: makeSku("OS", items.length, slug),
      brand,
      modelName,
      shortSpecSummary: `64-bit, ${name.includes("Pro") ? "Pro Edition" : "Home Edition"}`,
      description: `${name} operating system license (${r.mode || 64}-bit architecture).`,
      warrantyText: "Digital / OEM License",
      specs: {
        edition: modelName,
        licenseType: name.includes("OEM") ? "OEM" : "Retail",
        architecture: `${r.mode || 64}-bit`,
      },
      isActive: true,
    });
  }

  // Accessories (6 — Thermal Paste + Webcams)
  const accSeen = new Set();
  for (const r of datasets.thermalPaste) {
    if (items.filter((i) => i.categorySlug === "accessories").length >= 4) break;
    if (!r.name) continue;
    const name = String(r.name).trim();
    if (accSeen.has(name.toLowerCase())) continue;
    accSeen.add(name.toLowerCase());
    const { brand, modelName } = splitBrandAndModel(name);
    const slug = toSlug(name);
    items.push({
      categorySlug: "accessories",
      slug,
      skuCode: makeSku("ACC", items.length, slug),
      brand,
      modelName,
      shortSpecSummary: `Thermal Compound${r.amount ? ` (${r.amount}g)` : ""}`,
      description: `${name} high-conductivity non-conductive CPU/GPU thermal compound.`,
      warrantyText: "Sealed Retail Pack",
      specs: {
        subCategory: "Thermal Compound",
        compatibilityNotes: "Compatible with all desktop CPU & GPU coolers.",
      },
      isActive: true,
    });
  }
  for (const r of datasets.webcams) {
    if (items.filter((i) => i.categorySlug === "accessories").length >= 6) break;
    if (!r.name) continue;
    const name = String(r.name).trim();
    if (accSeen.has(name.toLowerCase())) continue;
    accSeen.add(name.toLowerCase());
    const { brand, modelName } = splitBrandAndModel(name);
    const slug = toSlug(name);
    items.push({
      categorySlug: "accessories",
      slug,
      skuCode: makeSku("ACC", items.length, slug),
      brand,
      modelName,
      shortSpecSummary: `USB Streaming Webcam`,
      description: `${name} USB desktop streaming and video-conferencing camera.`,
      warrantyText: "1 Year Manufacturer Warranty",
      specs: {
        subCategory: "Webcam",
        compatibilityNotes: "Plug-and-play USB Type-A / Type-C.",
      },
      isActive: true,
    });
  }

  return items;
}

async function main() {
  console.log("Fetching open hardware JSON datasets from docyx/pc-part-dataset...");
  const [
    cpus,
    motherboards,
    memory,
    gpus,
    storage,
    psus,
    cases,
    coolers,
    fans,
    monitors,
    keyboards,
    mice,
    headphones,
    wifi,
    ups,
    os,
    thermalPaste,
    webcams,
  ] = await Promise.all([
    fetchDataset("cpu.json"),
    fetchDataset("motherboard.json"),
    fetchDataset("memory.json"),
    fetchDataset("video-card.json"),
    fetchDataset("internal-hard-drive.json"),
    fetchDataset("power-supply.json"),
    fetchDataset("case.json"),
    fetchDataset("cpu-cooler.json"),
    fetchDataset("case-fan.json"),
    fetchDataset("monitor.json"),
    fetchDataset("keyboard.json"),
    fetchDataset("mouse.json"),
    fetchDataset("headphones.json"),
    fetchDataset("wireless-network-card.json"),
    fetchDataset("ups.json"),
    fetchDataset("os.json"),
    fetchDataset("thermal-paste.json"),
    fetchDataset("webcam.json"),
  ]);

  const { ssds, hdds } = normalizeStorage(storage);

  const catalog = [
    ...normalizeCpus(cpus),
    ...normalizeMotherboards(motherboards),
    ...normalizeRam(memory),
    ...normalizeGpus(gpus),
    ...ssds,
    ...hdds,
    ...normalizePsus(psus),
    ...normalizeCabinets(cases),
    ...normalizeCoolers(coolers),
    ...normalizeSimplePeripherals({
      fans,
      monitors,
      keyboards,
      mice,
      headphones,
      wifi,
      ups,
      os,
      thermalPaste,
      webcams,
    }),
  ];

  // Ensure unique slugs and skuCodes across all 19 categories
  const seenSlugs = new Set();
  const seenSkus = new Set();
  const deduped = [];
  for (const item of catalog) {
    if (seenSlugs.has(item.slug) || seenSkus.has(item.skuCode)) continue;
    seenSlugs.add(item.slug);
    seenSkus.add(item.skuCode);
    deduped.push(item);
  }

  const byCategory = {};
  for (const item of deduped) {
    byCategory[item.categorySlug] = (byCategory[item.categorySlug] || 0) + 1;
  }

  const outPath = resolve(process.cwd(), "data/catalog/curated-master-catalog.json");
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(
    outPath,
    JSON.stringify(
      {
        source: "docyx/pc-part-dataset (MIT/open hardware data, price fields stripped)",
        generatedAt: new Date().toISOString(),
        totalItems: deduped.length,
        categoryCounts: byCategory,
        items: deduped,
      },
      null,
      2,
    ) + "\n",
    "utf8",
  );

  console.log(`Generated ${deduped.length} curated components -> ${outPath}`);
  console.table(byCategory);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
