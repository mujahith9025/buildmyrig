import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const DATASET_BASE = "https://raw.githubusercontent.com/docyx/pc-part-dataset/main/data/json";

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
  return (
    String(input)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 150) || "component-item"
  );
}

function hashSlug6(slug) {
  let h = 2166136261;
  for (let i = 0; i < slug.length; i += 1) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).toUpperCase().padStart(6, "0").slice(0, 6);
}

function makeSku(prefix, _index, slug) {
  const token = slug.replace(/-/g, "").toUpperCase().slice(0, 12);
  return `${prefix}-${hashSlug6(slug)}-${token}`;
}

function splitBrandAndModel(fullName) {
  const trimmed = String(fullName).trim();
  const knownMultiWord = [
    "Cooler Master",
    "Lian Li",
    "Fractal Design",
    "be quiet!",
    "Western Digital",
    "Team Group",
    "G.Skill",
    "Silicon Power",
    "Patriot Memory",
    "Kingston FURY",
    "TP-Link",
    "ID-COOLING",
    "Super Flower",
    "Ant Esports",
    "Turtle Beach",
  ];
  for (const multi of knownMultiWord) {
    if (trimmed.toLowerCase().startsWith(multi.toLowerCase() + " ")) {
      return {
        brand: multi,
        modelName: trimmed.slice(multi.length + 1).trim(),
      };
    }
  }
  const idx = trimmed.indexOf(" ");
  if (idx === -1) return { brand: trimmed.slice(0, 80), modelName: trimmed.slice(0, 200) };
  return {
    brand: trimmed.slice(0, idx).slice(0, 80),
    modelName: trimmed.slice(idx + 1).trim().slice(0, 200),
  };
}

/**
 * Selects candidates evenly across brands via round-robin so every major brand
 * has broad representation across the expanded catalog.
 */
function pickBalancedByBrand(candidates, maxCount, skuPrefix) {
  const byBrand = new Map();
  for (const item of candidates) {
    const bKey = item.brand.toLowerCase();
    const list = byBrand.get(bKey) ?? [];
    list.push(item);
    byBrand.set(bKey, list);
  }

  const queues = Array.from(byBrand.values());
  const selected = [];
  let cursor = 0;
  while (selected.length < maxCount) {
    let pickedAny = false;
    for (const q of queues) {
      if (cursor < q.length && selected.length < maxCount) {
        selected.push(q[cursor]);
        pickedAny = true;
      }
    }
    if (!pickedAny) break;
    cursor += 1;
  }

  return selected.map((item, idx) => ({
    ...item,
    skuCode: makeSku(skuPrefix, idx, item.slug),
  }));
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
    if (!row.name || !row.core_count || !row.tdp) continue;
    const name = String(row.name).trim();
    const slug = toSlug(name);
    if (seen.has(slug)) continue;

    let socket = null;
    let supportedRamTypes = [];
    let pcieGen = "PCIe 4.0";

    if (/^AMD Ryzen [3579] 9\d{3}/i.test(name) || /^AMD Ryzen [3579] [78]\d{3}/i.test(name)) {
      socket = "AM5";
      supportedRamTypes = ["DDR5"];
      pcieGen = /^AMD Ryzen.*8\d{3}G/i.test(name) ? "PCIe 4.0" : "PCIe 5.0";
    } else if (/^AMD Ryzen [3579] [345]\d{3}/i.test(name)) {
      socket = "AM4";
      supportedRamTypes = ["DDR4"];
      pcieGen = /3\d{3}|5\d{3}/i.test(name) && !/5500|4\d{3}|5600G|5700G/i.test(name) ? "PCIe 4.0" : "PCIe 3.0";
    } else if (/^Intel Core Ultra [579] 2\d{2}/i.test(name)) {
      socket = "LGA1851";
      supportedRamTypes = ["DDR5"];
      pcieGen = "PCIe 5.0";
    } else if (/^Intel Core i[3579]-1[234]\d{3}/i.test(name)) {
      socket = "LGA1700";
      supportedRamTypes = ["DDR4", "DDR5"];
      pcieGen = "PCIe 5.0";
    } else if (/^Intel Core i[3579]-1[01]\d{3}/i.test(name)) {
      socket = "LGA1200";
      supportedRamTypes = ["DDR4"];
      pcieGen = /i[3579]-11\d{3}/i.test(name) ? "PCIe 4.0" : "PCIe 3.0";
    } else {
      continue;
    }

    seen.add(slug);
    const { brand, modelName } = splitBrandAndModel(name);
    const cores = Math.max(2, Math.round(Number(row.core_count)));
    const threads =
      socket === "LGA1851"
        ? cores
        : /i[579]-1[234]/.test(name)
          ? Math.max(cores, Math.round(cores * 1.4))
          : cores * 2;
    const tdp = Math.max(15, Math.round(Number(row.tdp)));
    const hasIgpu = Boolean(row.graphics && String(row.graphics).toLowerCase() !== "none");

    results.push({
      categorySlug: "processor",
      slug,
      skuCode: "",
      brand,
      modelName,
      shortSpecSummary: `${cores} Cores / ${threads} Threads, ${socket}, ${tdp}W TDP`,
      description: `${name} desktop processor (${row.microarchitecture || "Modern"} architecture, ${cores} cores, ${threads} threads${row.boost_clock ? `, up to ${row.boost_clock} GHz boost` : ""}, ${hasIgpu ? "integrated graphics included" : "discrete GPU required"}).`,
      warrantyText: "3 Years Manufacturer Warranty",
      socket,
      ddrGeneration: supportedRamTypes[0],
      tdpWatts: tdp,
      peakWatts: Math.round(tdp * 1.35),
      hasIgpu,
      specs: {
        cores,
        threads,
        baseClockGhz: row.core_clock ? Number(row.core_clock) : undefined,
        boostClockGhz: row.boost_clock ? Number(row.boost_clock) : undefined,
        supportedRamTypes,
        includesStockCooler: tdp <= 65 && !/K$|KF$|X$|XT$/i.test(modelName),
        pcieGen,
      },
      isActive: true,
    });
  }

  return pickBalancedByBrand(results, 160, "CPU");
}

function normalizeMotherboards(rows) {
  const results = [];
  const seen = new Set();

  for (const row of rows) {
    if (!row.name || !row.socket || !row.form_factor || !row.memory_slots || !row.max_memory) {
      continue;
    }
    const socket = String(row.socket).trim();
    if (!["AM5", "AM4", "LGA1700", "LGA1851", "LGA1200"].includes(socket)) continue;

    const rawFf = String(row.form_factor).trim();
    const formFactor =
      rawFf === "Micro ATX"
        ? "mATX"
        : rawFf === "Mini ITX"
          ? "ITX"
          : rawFf === "EATX" || rawFf === "E-ATX"
            ? "E-ATX"
            : rawFf === "ATX"
              ? "ATX"
              : null;
    if (!formFactor) continue;

    const name = String(row.name).trim();
    const slug = toSlug(name);
    if (seen.has(slug)) continue;

    const chipsetMatch = name.match(
      /\b(X870E|X870|B850|B840|X670E|X670|B650E|B650|A620|X570|B550|A520|X470|B450|A320|Z890|B860|H810|Z790|B760|H770|Z690|B660|H670|H610|Z590|B560|H570|H510|Z490|B460|H410)\b/i,
    );
    if (!chipsetMatch) continue;
    const chipset = chipsetMatch[1].toUpperCase();

    const ddrGeneration =
      socket === "AM5" || socket === "LGA1851"
        ? "DDR5"
        : socket === "AM4" || socket === "LGA1200"
          ? "DDR4"
          : /\bD4\b|DDR4/i.test(name)
            ? "DDR4"
            : "DDR5";

    const ramSlots = Math.max(2, Math.round(Number(row.memory_slots)));
    const maxRamGb = Math.max(32, Math.round(Number(row.max_memory)));
    seen.add(slug);

    const { brand, modelName } = splitBrandAndModel(name);
    results.push({
      categorySlug: "motherboard",
      slug,
      skuCode: "",
      brand,
      modelName,
      shortSpecSummary: `${socket}, ${chipset}, ${ddrGeneration}, ${formFactor}`,
      description: `${name} ${formFactor} motherboard supporting ${socket} processors, ${ramSlots}x ${ddrGeneration} DIMMs up to ${maxRamGb} GB.`,
      warrantyText: "3 Years Manufacturer Warranty",
      socket,
      ddrGeneration,
      formFactor,
      specs: {
        chipset,
        supportedRamTypes: [ddrGeneration],
        ramSlots,
        maxRamGb,
        m2SlotCount:
          formFactor === "ITX" ? 2 : chipset.startsWith("A") || chipset.startsWith("H") ? 1 : 3,
        sataPorts: formFactor === "ITX" ? 2 : 4,
      },
      isActive: true,
    });
  }

  return pickBalancedByBrand(results, 300, "MB");
}

function normalizeRam(rows) {
  const results = [];
  const seen = new Set();

  for (const row of rows) {
    if (!row.name || !Array.isArray(row.speed) || !Array.isArray(row.modules)) continue;
    const genNum = Number(row.speed[0]);
    const freq = Math.round(Number(row.speed[1]));
    const sticks = Math.round(Number(row.modules[0]));
    const perStick = Math.round(Number(row.modules[1]));
    if (![4, 5].includes(genNum) || freq < 2666 || sticks < 1 || perStick < 8) continue;

    const ddrGeneration = `DDR${genNum}`;
    const totalCapacityGb = sticks * perStick;
    if (![8, 16, 32, 48, 64, 96, 128].includes(totalCapacityGb)) continue;

    const { brand, modelName } = splitBrandAndModel(row.name);
    const slug = toSlug(`${brand}-${modelName}-${ddrGeneration}-${freq}-${sticks}x${perStick}`);
    if (seen.has(slug)) continue;
    seen.add(slug);

    results.push({
      categorySlug: "ram",
      slug,
      skuCode: "",
      brand,
      modelName: `${modelName} (${sticks}x${perStick}GB ${ddrGeneration}-${freq})`.slice(0, 200),
      shortSpecSummary: `${totalCapacityGb}GB (${sticks}x${perStick}GB) ${ddrGeneration}-${freq}MHz`,
      description: `${totalCapacityGb}GB ${ddrGeneration} desktop memory kit rated at ${freq} MHz${row.cas_latency ? `, CL${row.cas_latency}` : ""}.`,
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

  return pickBalancedByBrand(results, 240, "RAM");
}

const GPU_POWER_PROFILES = [
  { match: /RTX 5090/i, tdp: 575, connectors: ["1x 16-pin (12V-2x6)"] },
  { match: /RTX 5080/i, tdp: 360, connectors: ["1x 16-pin (12V-2x6)"] },
  { match: /RTX 5070 Ti/i, tdp: 300, connectors: ["1x 16-pin (12V-2x6)"] },
  { match: /RTX 5070/i, tdp: 250, connectors: ["1x 16-pin (12V-2x6)"] },
  { match: /RTX 5060 Ti/i, tdp: 180, connectors: ["1x 8-pin"] },
  { match: /RTX 5060/i, tdp: 145, connectors: ["1x 8-pin"] },
  { match: /RTX 4090/i, tdp: 450, connectors: ["1x 16-pin (12VHPWR)"] },
  { match: /RTX 4080 SUPER/i, tdp: 320, connectors: ["1x 16-pin (12VHPWR)"] },
  { match: /RTX 4080/i, tdp: 320, connectors: ["1x 16-pin (12VHPWR)"] },
  { match: /RTX 4070 Ti SUPER/i, tdp: 285, connectors: ["1x 16-pin (12VHPWR)"] },
  { match: /RTX 4070 Ti/i, tdp: 285, connectors: ["1x 16-pin (12VHPWR)"] },
  { match: /RTX 4070 SUPER/i, tdp: 220, connectors: ["1x 16-pin (12VHPWR)"] },
  { match: /RTX 4070/i, tdp: 200, connectors: ["1x 8-pin"] },
  { match: /RTX 4060 Ti/i, tdp: 165, connectors: ["1x 8-pin"] },
  { match: /RTX 4060/i, tdp: 115, connectors: ["1x 8-pin"] },
  { match: /RTX 3090 Ti/i, tdp: 450, connectors: ["1x 16-pin (12VHPWR)"] },
  { match: /RTX 3090/i, tdp: 350, connectors: ["2x 8-pin"] },
  { match: /RTX 3080 Ti/i, tdp: 350, connectors: ["2x 8-pin"] },
  { match: /RTX 3080/i, tdp: 320, connectors: ["2x 8-pin"] },
  { match: /RTX 3070 Ti/i, tdp: 290, connectors: ["2x 8-pin"] },
  { match: /RTX 3070/i, tdp: 220, connectors: ["2x 8-pin"] },
  { match: /RTX 3060 Ti/i, tdp: 200, connectors: ["1x 8-pin"] },
  { match: /RTX 3060/i, tdp: 170, connectors: ["1x 8-pin"] },
  { match: /RTX 3050/i, tdp: 130, connectors: ["1x 8-pin"] },
  { match: /RX 9070 XT/i, tdp: 304, connectors: ["2x 8-pin"] },
  { match: /RX 9070/i, tdp: 220, connectors: ["2x 8-pin"] },
  { match: /RX 9060 XT/i, tdp: 160, connectors: ["1x 8-pin"] },
  { match: /RX 7900 XTX/i, tdp: 355, connectors: ["2x 8-pin"] },
  { match: /RX 7900 XT/i, tdp: 315, connectors: ["2x 8-pin"] },
  { match: /RX 7900 GRE/i, tdp: 260, connectors: ["2x 8-pin"] },
  { match: /RX 7800 XT/i, tdp: 263, connectors: ["2x 8-pin"] },
  { match: /RX 7700 XT/i, tdp: 245, connectors: ["2x 8-pin"] },
  { match: /RX 7600 XT/i, tdp: 190, connectors: ["1x 8-pin"] },
  { match: /RX 7600/i, tdp: 165, connectors: ["1x 8-pin"] },
  { match: /RX 6950 XT/i, tdp: 335, connectors: ["2x 8-pin"] },
  { match: /RX 6800 XT/i, tdp: 300, connectors: ["2x 8-pin"] },
  { match: /RX 6800/i, tdp: 250, connectors: ["2x 8-pin"] },
  { match: /RX 6750 XT/i, tdp: 250, connectors: ["2x 8-pin"] },
  { match: /RX 6700 XT/i, tdp: 230, connectors: ["2x 8-pin"] },
  { match: /RX 6650 XT/i, tdp: 176, connectors: ["1x 8-pin"] },
  { match: /RX 6600 XT/i, tdp: 160, connectors: ["1x 8-pin"] },
  { match: /RX 6600/i, tdp: 132, connectors: ["1x 8-pin"] },
  { match: /Arc B580/i, tdp: 190, connectors: ["1x 8-pin"] },
  { match: /Arc B570/i, tdp: 150, connectors: ["1x 8-pin"] },
  { match: /Arc A770/i, tdp: 225, connectors: ["1x 8-pin + 1x 6-pin"] },
  { match: /Arc A750/i, tdp: 225, connectors: ["1x 8-pin + 1x 6-pin"] },
  { match: /Arc A580/i, tdp: 185, connectors: ["2x 8-pin"] },
  { match: /Arc A380/i, tdp: 75, connectors: ["PCIe Bus"] },
];

function normalizeGpus(rows) {
  const results = [];
  const seen = new Set();

  for (const row of rows) {
    if (!row.name || !row.chipset || !row.memory || !row.length) continue;
    const chipset = String(row.chipset).trim();
    const profile = GPU_POWER_PROFILES.find((p) => p.match.test(chipset));
    if (!profile) continue;

    const rawName = String(row.name).trim();
    const chipsetToken = chipset.toLowerCase().split(" ")[1] || "";
    const fullName =
      chipsetToken && rawName.toLowerCase().includes(chipsetToken)
        ? rawName
        : `${rawName} ${chipset}`;
    const { brand, modelName } = splitBrandAndModel(fullName);
    const slug = toSlug(`${brand}-${modelName}`);
    if (seen.has(slug)) continue;
    seen.add(slug);

    const lengthMm = Math.max(120, Math.round(Number(row.length)));
    const vramGb = Math.max(4, Math.round(Number(row.memory)));

    results.push({
      categorySlug: "gpu",
      slug,
      skuCode: "",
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

  return pickBalancedByBrand(results, 300, "GPU");
}

function normalizeStorage(rows) {
  const ssdCandidates = [];
  const hddCandidates = [];
  const seenSsd = new Set();
  const seenHdd = new Set();

  for (const row of rows) {
    if (!row.name || !row.capacity || !row.form_factor || !row.interface) continue;

    const name = String(row.name).trim();
    const capacityGb = Math.round(Number(row.capacity));
    const formFactor = String(row.form_factor).trim();
    const iface = String(row.interface).trim();
    const isSsd = row.type === "SSD";

    if (isSsd && capacityGb >= 240 && (iface.includes("PCIe") || iface.includes("SATA"))) {
      const slug = toSlug(`${name}-${capacityGb}gb`);
      if (seenSsd.has(slug)) continue;
      seenSsd.add(slug);

      const { brand, modelName } = splitBrandAndModel(name);
      const isGen5 = iface.includes("5.0");
      const isNvme = iface.includes("PCIe");
      const capLabel = capacityGb >= 1000 ? `${+(capacityGb / 1000).toFixed(1)}TB` : `${capacityGb}GB`;

      ssdCandidates.push({
        categorySlug: "ssd",
        slug,
        skuCode: "",
        brand,
        modelName: `${modelName} (${capLabel})`.slice(0, 200),
        shortSpecSummary: `${capLabel}, ${formFactor}, ${iface}`,
        description: `${name} ${capLabel} solid state drive (${formFactor}, ${iface}).`,
        warrantyText: "5 Years Manufacturer Warranty",
        formFactor,
        tdpWatts: isGen5 ? 10 : isNvme ? 6 : 3,
        specs: {
          capacityGb,
          interface: iface,
          readMbps: isGen5 ? 12000 : iface.includes("4.0") ? 5500 : isNvme ? 3500 : 560,
          writeMbps: isGen5 ? 10500 : iface.includes("4.0") ? 4500 : isNvme ? 3000 : 520,
        },
        isActive: true,
      });
    } else if (!isSsd && capacityGb >= 1000 && Number(row.type) >= 5400) {
      const slug = toSlug(`${name}-${capacityGb}gb`);
      if (seenHdd.has(slug)) continue;
      seenHdd.add(slug);

      const { brand, modelName } = splitBrandAndModel(name);
      const tbLabel = `${+(capacityGb / 1000).toFixed(1)}TB`;

      hddCandidates.push({
        categorySlug: "hdd",
        slug,
        skuCode: "",
        brand,
        modelName: `${modelName} (${tbLabel})`.slice(0, 200),
        shortSpecSummary: `${tbLabel}, ${formFactor}, ${Number(row.type)} RPM`,
        description: `${name} ${tbLabel} internal hard disk drive (${formFactor}, ${iface}, ${Number(row.type)} RPM).`,
        warrantyText: "2 Years Manufacturer Warranty",
        formFactor,
        tdpWatts: 8,
        specs: {
          capacityGb,
          interface: iface,
          rpm: Math.round(Number(row.type)),
        },
        isActive: true,
      });
    }
  }

  return {
    ssds: pickBalancedByBrand(ssdCandidates, 180, "SSD"),
    hdds: pickBalancedByBrand(hddCandidates, 80, "HDD"),
  };
}

function normalizePsus(rows) {
  const results = [];
  const seen = new Set();

  for (const row of rows) {
    if (!row.name || !row.wattage || !row.efficiency || !row.type) continue;
    const wattage = Math.round(Number(row.wattage));
    if (wattage < 450 || wattage > 1650) continue;

    const rawFf = String(row.type).trim();
    const ff = rawFf === "ATX" ? "ATX" : rawFf.startsWith("SFX") ? "SFX" : null;
    if (!ff) continue;

    const name = String(row.name).trim();
    const slug = toSlug(name);
    if (seen.has(slug)) continue;
    seen.add(slug);

    const { brand, modelName } = splitBrandAndModel(name);
    const eff = String(row.efficiency).toUpperCase();
    const efficiencyRating = `80+ ${eff.charAt(0)}${eff.slice(1).toLowerCase()}`;
    const hasNative16 = /PCIE5|ATX 3|V3|II/i.test(name) || wattage >= 750;

    results.push({
      categorySlug: "psu",
      slug,
      skuCode: "",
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
          pcie8Pin: wattage >= 850 ? 4 : wattage >= 650 ? 3 : 2,
          eps8Pin: wattage >= 750 ? 2 : 1,
          sata: 6,
        },
      },
      isActive: true,
    });
  }

  return pickBalancedByBrand(results, 180, "PSU");
}

const VERIFIED_CABINET_SPECS = [
  { match: /^Corsair 4000D Airflow/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 360, maxCooler: 170, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Corsair 5000D Airflow/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 400, maxCooler: 170, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Corsair 3000D Airflow/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 360, maxCooler: 170, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Corsair 3500X/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 410, maxCooler: 170, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Corsair 2000D/i, mobos: ["ITX"], maxGpu: 365, maxCooler: 90, rads: [360, 240, 120], ff: "ITX" },
  { match: /^Lian Li LANCOOL 216/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 392, maxCooler: 180, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Lian Li LANCOOL 207/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 375, maxCooler: 180, rads: [360, 240, 120], ff: "ATX" },
  { match: /^Lian Li O11 Dynamic/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 420, maxCooler: 155, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Lian Li O11 Vision/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 455, maxCooler: 167, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Lian Li A3-mATX/i, mobos: ["mATX", "ITX"], maxGpu: 415, maxCooler: 165, rads: [360, 280, 240, 120], ff: "mATX" },
  { match: /^NZXT H5 Flow/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 365, maxCooler: 165, rads: [280, 240, 120], ff: "ATX" },
  { match: /^NZXT H6 Flow/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 365, maxCooler: 163, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^NZXT H7 Flow/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 400, maxCooler: 185, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^NZXT H9 Flow/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 435, maxCooler: 165, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Fractal Design North/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 355, maxCooler: 170, rads: [360, 240, 120], ff: "ATX" },
  { match: /^Fractal Design Pop Air/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 405, maxCooler: 170, rads: [280, 240, 120], ff: "ATX" },
  { match: /^Fractal Design Pop Mini Air/i, mobos: ["mATX", "ITX"], maxGpu: 365, maxCooler: 170, rads: [240, 120], ff: "mATX" },
  { match: /^Fractal Design Terra/i, mobos: ["ITX"], maxGpu: 322, maxCooler: 77, rads: [120], ff: "ITX" },
  { match: /^Montech XR/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 420, maxCooler: 175, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Montech AIR 903/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 400, maxCooler: 180, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Montech AIR 100/i, mobos: ["mATX", "ITX"], maxGpu: 330, maxCooler: 161, rads: [280, 240, 120], ff: "mATX" },
  { match: /^Montech KING 95/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 420, maxCooler: 175, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Phanteks XT PRO/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 415, maxCooler: 184, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Phanteks NV5/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 440, maxCooler: 180, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Cooler Master MasterBox Q300L/i, mobos: ["mATX", "ITX"], maxGpu: 360, maxCooler: 159, rads: [240, 120], ff: "mATX" },
  { match: /^Cooler Master NR200/i, mobos: ["ITX"], maxGpu: 330, maxCooler: 155, rads: [280, 240, 120], ff: "ITX" },
  { match: /^Asus Prime AP201/i, mobos: ["mATX", "ITX"], maxGpu: 338, maxCooler: 170, rads: [360, 280, 240, 120], ff: "mATX" },
  { match: /^HYTE Y70/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 422, maxCooler: 180, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^HYTE Y60/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 375, maxCooler: 160, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^DeepCool CH370/i, mobos: ["mATX", "ITX"], maxGpu: 320, maxCooler: 165, rads: [360, 240, 120], ff: "mATX" },
  { match: /^DeepCool CC560/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 370, maxCooler: 163, rads: [360, 240, 120], ff: "ATX" },
  { match: /^be quiet! Pure Base 500DX/i, mobos: ["ATX", "mATX", "ITX"], maxGpu: 369, maxCooler: 190, rads: [360, 280, 240, 120], ff: "ATX" },
  { match: /^Thermaltake View 270/i, mobos: ["E-ATX", "ATX", "mATX", "ITX"], maxGpu: 420, maxCooler: 180, rads: [360, 240, 120], ff: "ATX" },
];

function normalizeCabinets(rows) {
  const results = [];
  const seen = new Set();

  for (const spec of VERIFIED_CABINET_SPECS) {
    const matches = rows.filter((r) => r.name && spec.match.test(String(r.name).trim())).slice(0, 3);
    for (const match of matches) {
      const name = String(match.name).trim();
      const colorLabel = match.color ? ` (${String(match.color).trim()})` : "";
      const fullTitle = name.includes("(") ? name : `${name}${colorLabel}`;
      const slug = toSlug(fullTitle);
      if (seen.has(slug)) continue;
      seen.add(slug);

      const { brand, modelName } = splitBrandAndModel(fullTitle);
      results.push({
        categorySlug: "cabinet",
        slug,
        skuCode: makeSku("CAS", results.length, slug),
        brand,
        modelName,
        shortSpecSummary: `${spec.ff}, Max GPU ${spec.maxGpu}mm, Cooler ${spec.maxCooler}mm`,
        description: `${fullTitle} (${match.type || spec.ff}) PC cabinet supporting up to ${spec.maxGpu} mm GPUs and ${spec.maxCooler} mm tower coolers.`,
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
  }

  return results;
}

const VERIFIED_COOLER_SPECS = [
  { match: /Peerless Assassin 120/i, type: "AIR", heightMm: 155, radMm: null },
  { match: /Phantom Spirit 120/i, type: "AIR", heightMm: 154, radMm: null },
  { match: /Assassin X 120/i, type: "AIR", heightMm: 148, radMm: null },
  { match: /AK400/i, type: "AIR", heightMm: 155, radMm: null },
  { match: /AK620/i, type: "AIR", heightMm: 160, radMm: null },
  { match: /AG400/i, type: "AIR", heightMm: 150, radMm: null },
  { match: /Hyper 212/i, type: "AIR", heightMm: 159, radMm: null },
  { match: /NH-D15/i, type: "AIR", heightMm: 165, radMm: null },
  { match: /NH-U12A/i, type: "AIR", heightMm: 158, radMm: null },
  { match: /NH-U12S/i, type: "AIR", heightMm: 158, radMm: null },
  { match: /Dark Rock Pro 5/i, type: "AIR", heightMm: 168, radMm: null },
  { match: /Pure Rock 2/i, type: "AIR", heightMm: 155, radMm: null },
  { match: /FROZN A410/i, type: "AIR", heightMm: 152, radMm: null },
  { match: /Liquid Freezer III.*360/i, type: "AIO", heightMm: null, radMm: 360 },
  { match: /Liquid Freezer III.*280/i, type: "AIO", heightMm: null, radMm: 280 },
  { match: /Liquid Freezer III.*240/i, type: "AIO", heightMm: null, radMm: 240 },
  { match: /Nautilus 360/i, type: "AIO", heightMm: null, radMm: 360 },
  { match: /Nautilus 240/i, type: "AIO", heightMm: null, radMm: 240 },
  { match: /iCUE.*H150i|iCUE LINK.*360/i, type: "AIO", heightMm: null, radMm: 360 },
  { match: /iCUE.*H100i|iCUE LINK.*240/i, type: "AIO", heightMm: null, radMm: 240 },
  { match: /Kraken 360/i, type: "AIO", heightMm: null, radMm: 360 },
  { match: /Kraken 240/i, type: "AIO", heightMm: null, radMm: 240 },
  { match: /Aqua Elite.*360/i, type: "AIO", heightMm: null, radMm: 360 },
  { match: /Frozen Prism.*360|Frozen Notte.*360/i, type: "AIO", heightMm: null, radMm: 360 },
  { match: /Frozen Prism.*240|Frozen Notte.*240/i, type: "AIO", heightMm: null, radMm: 240 },
  { match: /GA II.*360|Galahad.*360/i, type: "AIO", heightMm: null, radMm: 360 },
  { match: /LS720|LT720/i, type: "AIO", heightMm: null, radMm: 360 },
  { match: /LS520|LT520/i, type: "AIO", heightMm: null, radMm: 240 },
  { match: /MAG CORELIQUID.*360/i, type: "AIO", heightMm: null, radMm: 360 },
  { match: /MAG CORELIQUID.*240/i, type: "AIO", heightMm: null, radMm: 240 },
];

function normalizeCoolers(rows) {
  const results = [];
  const seen = new Set();

  for (const spec of VERIFIED_COOLER_SPECS) {
    const matches = rows.filter((r) => r.name && spec.match.test(String(r.name).trim())).slice(0, 3);
    for (const match of matches) {
      const name = String(match.name).trim();
      const slug = toSlug(name);
      if (seen.has(slug)) continue;
      seen.add(slug);

      const { brand, modelName } = splitBrandAndModel(name);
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
          supportedSockets: ["AM4", "AM5", "LGA1700", "LGA1851", "LGA1200"],
          radiatorSizeMm: spec.radMm,
        },
        isActive: true,
      });
    }
  }

  return results;
}

function normalizeSimplePeripherals(datasets) {
  const items = [];

  // Case Fans (up to 60)
  const fanCandidates = [];
  const fanSeen = new Set();
  for (const r of datasets.fans) {
    if (!r.name || !r.size) continue;
    const name = String(r.name).trim();
    const slug = toSlug(`${name}-${r.size}mm`);
    if (fanSeen.has(slug)) continue;
    fanSeen.add(slug);
    const packMatch = name.match(/(\d+)-Pack/i);
    const packCount = packMatch ? Math.max(1, Number(packMatch[1])) : 1;
    const { brand, modelName } = splitBrandAndModel(name);
    fanCandidates.push({
      categorySlug: "case-fans",
      slug,
      skuCode: "",
      brand,
      modelName: `${modelName} (${r.size}mm)`.slice(0, 200),
      shortSpecSummary: `${r.size}mm, ${packCount}-Pack${r.pwm ? ", PWM" : ""}`,
      description: `${name} chassis cooling fan kit (${r.size} mm, ${packCount} fan(s)).`,
      warrantyText: "2 Years Manufacturer Warranty",
      tdpWatts: packCount * 3,
      specs: {
        sizeMm: Math.round(Number(r.size)),
        packCount,
        pwm: Boolean(r.pwm),
        connectorType: r.pwm ? "4-Pin PWM" : "3-Pin DC",
      },
      isActive: true,
    });
  }
  items.push(...pickBalancedByBrand(fanCandidates, 60, "FAN"));

  // Monitors (up to 120)
  const monCandidates = [];
  const monSeen = new Set();
  for (const r of datasets.monitors) {
    if (!r.name || !r.screen_size || !Array.isArray(r.resolution) || !r.refresh_rate || !r.panel_type) continue;
    const name = String(r.name).trim();
    const slug = toSlug(name);
    if (monSeen.has(slug)) continue;
    monSeen.add(slug);
    const { brand, modelName } = splitBrandAndModel(name);
    const resStr = `${r.resolution[0]}x${r.resolution[1]}`;
    monCandidates.push({
      categorySlug: "monitor",
      slug,
      skuCode: "",
      brand,
      modelName,
      shortSpecSummary: `${r.screen_size}" ${resStr} ${r.refresh_rate}Hz ${r.panel_type}`,
      description: `${name} ${r.screen_size}-inch ${r.panel_type} monitor (${resStr}, ${r.refresh_rate}Hz).`,
      warrantyText: "3 Years Manufacturer Warranty",
      specs: {
        screenSizeInch: Number(r.screen_size),
        resolution: resStr,
        refreshRateHz: Math.round(Number(r.refresh_rate)),
        panelType: String(r.panel_type),
        connectivity: ["HDMI", "DisplayPort"],
      },
      isActive: true,
    });
  }
  items.push(...pickBalancedByBrand(monCandidates, 120, "MON"));

  // Keyboards (up to 80)
  const kbCandidates = [];
  const kbSeen = new Set();
  for (const r of datasets.keyboards) {
    if (!r.name || !r.connection_type) continue;
    const name = String(r.name).trim();
    const slug = toSlug(name);
    if (kbSeen.has(slug)) continue;
    kbSeen.add(slug);
    const { brand, modelName } = splitBrandAndModel(name);
    kbCandidates.push({
      categorySlug: "keyboard",
      slug,
      skuCode: "",
      brand,
      modelName,
      shortSpecSummary: `${r.tenkeyless ? "TKL" : "Full Size"}, ${r.switches || "Mechanical/Gaming"}, ${r.connection_type}`.slice(0, 255),
      description: `${name} desktop keyboard (${r.connection_type}).`,
      warrantyText: "1 Year Manufacturer Warranty",
      specs: {
        layout: r.tenkeyless ? "TKL" : "Full-Size",
        switchType: String(r.switches || "Tactile"),
        connectivity: String(r.connection_type),
      },
      isActive: true,
    });
  }
  items.push(...pickBalancedByBrand(kbCandidates, 80, "KEY"));

  // Mice (up to 80)
  const mouseCandidates = [];
  const mouseSeen = new Set();
  for (const r of datasets.mice) {
    if (!r.name || !r.max_dpi || !r.connection_type) continue;
    const name = String(r.name).trim();
    const slug = toSlug(name);
    if (mouseSeen.has(slug)) continue;
    mouseSeen.add(slug);
    const { brand, modelName } = splitBrandAndModel(name);
    mouseCandidates.push({
      categorySlug: "mouse",
      slug,
      skuCode: "",
      brand,
      modelName,
      shortSpecSummary: `${r.max_dpi} DPI, ${r.connection_type}`.slice(0, 255),
      description: `${name} ${r.tracking_method || "Optical"} PC mouse (up to ${r.max_dpi} DPI, ${r.connection_type}).`,
      warrantyText: "2 Years Manufacturer Warranty",
      specs: {
        sensorDpi: Math.max(400, Math.round(Number(r.max_dpi))),
        connectivity: String(r.connection_type),
      },
      isActive: true,
    });
  }
  items.push(...pickBalancedByBrand(mouseCandidates, 80, "MOU"));

  // Headsets (up to 60)
  const hsCandidates = [];
  const hsSeen = new Set();
  for (const r of datasets.headphones) {
    if (!r.name || !r.microphone) continue;
    const name = String(r.name).trim();
    const slug = toSlug(name);
    if (hsSeen.has(slug)) continue;
    hsSeen.add(slug);
    const { brand, modelName } = splitBrandAndModel(name);
    hsCandidates.push({
      categorySlug: "headset",
      slug,
      skuCode: "",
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
  items.push(...pickBalancedByBrand(hsCandidates, 60, "HDS"));

  // Wi-Fi Adapters (up to 40)
  const wifiCandidates = [];
  const wifiSeen = new Set();
  for (const r of datasets.wifi) {
    if (!r.name || !r.protocol || !r.interface) continue;
    const name = String(r.name).trim();
    const slug = toSlug(name);
    if (wifiSeen.has(slug)) continue;
    wifiSeen.add(slug);
    const { brand, modelName } = splitBrandAndModel(name);
    wifiCandidates.push({
      categorySlug: "wifi-adapter",
      slug,
      skuCode: "",
      brand,
      modelName,
      shortSpecSummary: `${r.protocol}, ${r.interface}`.slice(0, 255),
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
  items.push(...pickBalancedByBrand(wifiCandidates, 40, "WIF"));

  // Bluetooth Adapters (10 curated BT 5.x adapters)
  const btModels = [
    { brand: "TP-Link", modelName: "UB500 Nano USB Bluetooth 5.3 Adapter", version: "Bluetooth 5.3", iface: "USB 2.0 Type-A" },
    { brand: "TP-Link", modelName: "UB500 Plus Long-Range USB Bluetooth 5.3 Adapter", version: "Bluetooth 5.3", iface: "USB 2.0 Type-A" },
    { brand: "ASUS", modelName: "USB-BT500 Bluetooth 5.0 Dongle", version: "Bluetooth 5.0", iface: "USB 2.0 Type-A" },
    { brand: "TP-Link", modelName: "Archer TX55E AX3000 (Bluetooth 5.2 Combo)", version: "Bluetooth 5.2", iface: "PCIe x1 + F_USB" },
    { brand: "TP-Link", modelName: "Archer TXE75E AXE5400 (Bluetooth 5.3 Combo)", version: "Bluetooth 5.3", iface: "PCIe x1 + F_USB" },
    { brand: "Gigabyte", modelName: "GC-WBAX210 Tri-Band (Bluetooth 5.3 Combo)", version: "Bluetooth 5.3", iface: "PCIe x1 + F_USB" },
    { brand: "ASUS", modelName: "PCE-AXE5400 Wi-Fi 6E & Bluetooth 5.2 Card", version: "Bluetooth 5.2", iface: "PCIe x1 + F_USB" },
    { brand: "MSI", modelName: "HERALD-BE Wi-Fi 7 & Bluetooth 5.4 Card", version: "Bluetooth 5.4", iface: "PCIe x1 + F_USB" },
    { brand: "UGREEN", modelName: "CM748 USB Bluetooth 5.4 Low-Energy Dongle", version: "Bluetooth 5.4", iface: "USB 2.0 Type-A" },
    { brand: "Zebronics", modelName: "ZEB-BT53 USB Bluetooth 5.3 Mini Adapter", version: "Bluetooth 5.3", iface: "USB 2.0 Type-A" },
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

  // UPS (up to 35)
  const upsCandidates = [];
  const upsSeen = new Set();
  for (const r of datasets.ups) {
    if (!r.name || !r.capacity_va || !r.capacity_w) continue;
    const va = Math.round(Number(r.capacity_va));
    const w = Math.round(Number(r.capacity_w));
    if (va < 500 || va > 3000 || w < 300) continue;
    const name = String(r.name).trim();
    const slug = toSlug(name);
    if (upsSeen.has(slug)) continue;
    upsSeen.add(slug);
    const { brand, modelName } = splitBrandAndModel(name);
    upsCandidates.push({
      categorySlug: "ups",
      slug,
      skuCode: "",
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
  items.push(...pickBalancedByBrand(upsCandidates, 35, "UPS"));

  // OS (up to 12)
  const osCandidates = [];
  const osSeen = new Set();
  for (const r of datasets.os) {
    if (!r.name) continue;
    const name = String(r.name).trim();
    const slug = toSlug(name);
    if (osSeen.has(slug)) continue;
    osSeen.add(slug);
    const { brand, modelName } = splitBrandAndModel(name);
    if (modelName.length < 2) continue;
    osCandidates.push({
      categorySlug: "os",
      slug,
      skuCode: "",
      brand,
      modelName,
      shortSpecSummary: `${r.mode || 64}-bit, ${name.includes("Pro") ? "Pro Edition" : "Home Edition"}`,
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
  items.push(...pickBalancedByBrand(osCandidates, 12, "OS"));

  // Accessories (Thermal Paste + Webcams up to 40)
  const accCandidates = [];
  const accSeen = new Set();
  for (const r of datasets.thermalPaste) {
    if (!r.name) continue;
    const name = String(r.name).trim();
    const slug = toSlug(name);
    if (accSeen.has(slug)) continue;
    accSeen.add(slug);
    const { brand, modelName } = splitBrandAndModel(name);
    accCandidates.push({
      categorySlug: "accessories",
      slug,
      skuCode: "",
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
    if (!r.name) continue;
    const name = String(r.name).trim();
    const slug = toSlug(name);
    if (accSeen.has(slug)) continue;
    accSeen.add(slug);
    const { brand, modelName } = splitBrandAndModel(name);
    accCandidates.push({
      categorySlug: "accessories",
      slug,
      skuCode: "",
      brand,
      modelName,
      shortSpecSummary: "USB Streaming Webcam",
      description: `${name} USB desktop streaming and video-conferencing camera.`,
      warrantyText: "1 Year Manufacturer Warranty",
      specs: {
        subCategory: "Webcam",
        compatibilityNotes: "Plug-and-play USB Type-A / Type-C.",
      },
      isActive: true,
    });
  }
  items.push(...pickBalancedByBrand(accCandidates, 40, "ACC"));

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
