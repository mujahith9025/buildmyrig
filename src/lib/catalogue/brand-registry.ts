export interface BrandVisualProfile {
  key: string;
  displayName: string;
  monogram: string;
  accentHex: string;
  tagline: string;
  tier: "FLAGSHIP" | "STANDARD";
}

const BRAND_ALIASES: Record<string, string> = {
  asus: "ASUS",
  amd: "AMD",
  intel: "Intel",
  nvidia: "NVIDIA",
  msi: "MSI",
  gigabyte: "Gigabyte",
  asrock: "ASRock",
  corsair: "Corsair",
  "g.skill": "G.Skill",
  kingston: "Kingston",
  "kingston fury": "Kingston FURY",
  crucial: "Crucial",
  teamgroup: "Team Group",
  "team group": "Team Group",
  adata: "ADATA",
  xpg: "XPG",
  samsung: "Samsung",
  "western digital": "Western Digital",
  wd: "Western Digital",
  seagate: "Seagate",
  nzxt: "NZXT",
  "lian li": "Lian Li",
  "fractal design": "Fractal Design",
  phanteks: "Phanteks",
  "cooler master": "Cooler Master",
  deepcool: "DeepCool",
  noctua: "Noctua",
  thermalright: "Thermalright",
  arctic: "ARCTIC",
  "be quiet!": "be quiet!",
  montech: "Montech",
  seasonic: "Seasonic",
  thermaltake: "Thermaltake",
  evga: "EVGA",
  zotac: "Zotac",
  sapphire: "Sapphire",
  powercolor: "PowerColor",
  xfx: "XFX",
  pny: "PNY",
  galax: "GALAX",
  colorful: "Colorful",
  inno3d: "Inno3D",
  palit: "Palit",
  kfa2: "KFA2",
  logitech: "Logitech",
  razer: "Razer",
  hyperx: "HyperX",
  steelseries: "SteelSeries",
  lg: "LG",
  acer: "Acer",
  dell: "Dell",
  benq: "BenQ",
  aoc: "AOC",
  viewsonic: "ViewSonic",
  "tp-link": "TP-Link",
  apc: "APC",
  cyberpower: "CyberPower",
  microsoft: "Microsoft",
  hyte: "HYTE",
  "super flower": "Super Flower",
  antec: "Antec",
  fsp: "FSP",
  "id-cooling": "ID-COOLING",
  sabrent: "Sabrent",
  kioxia: "KIOXIA",
  solidigm: "Solidigm",
  lexar: "Lexar",
  "patriot memory": "Patriot",
  patriot: "Patriot",
  "silicon power": "Silicon Power",
  keychron: "Keychron",
  in: "In Win",
  ugreen: "UGREEN",
  zebronics: "Zebronics",
  "ant esports": "Ant Esports",
};

const FLAGSHIP_PROFILES: Record<string, Omit<BrandVisualProfile, "key">> = {
  amd: {
    displayName: "AMD",
    monogram: "AMD",
    accentHex: "#ED1C24",
    tagline: "Ryzen & Radeon Architecture",
    tier: "FLAGSHIP",
  },
  intel: {
    displayName: "Intel",
    monogram: "INTC",
    accentHex: "#0071C5",
    tagline: "Core Ultra & Core Processors",
    tier: "FLAGSHIP",
  },
  nvidia: {
    displayName: "NVIDIA",
    monogram: "NVDA",
    accentHex: "#76B900",
    tagline: "GeForce RTX Graphics",
    tier: "FLAGSHIP",
  },
  asus: {
    displayName: "ASUS",
    monogram: "ASUS",
    accentHex: "#00539F",
    tagline: "ROG, TUF & Prime Series",
    tier: "FLAGSHIP",
  },
  msi: {
    displayName: "MSI",
    monogram: "MSI",
    accentHex: "#E21A22",
    tagline: "MAG, MPG & Gaming Trio",
    tier: "FLAGSHIP",
  },
  gigabyte: {
    displayName: "Gigabyte",
    monogram: "GB",
    accentHex: "#FF6400",
    tagline: "AORUS & Ultra Durable",
    tier: "FLAGSHIP",
  },
  asrock: {
    displayName: "ASRock",
    monogram: "ASR",
    accentHex: "#0099DC",
    tagline: "Steel Legend & Taichi",
    tier: "FLAGSHIP",
  },
  corsair: {
    displayName: "Corsair",
    monogram: "COR",
    accentHex: "#EAB308",
    tagline: "Vengeance, RMx & Airflow",
    tier: "FLAGSHIP",
  },
  "g.skill": {
    displayName: "G.Skill",
    monogram: "GSK",
    accentHex: "#D81E27",
    tagline: "Trident Z5 & Flare X5",
    tier: "FLAGSHIP",
  },
  kingston: {
    displayName: "Kingston",
    monogram: "KNG",
    accentHex: "#D9232A",
    tagline: "FURY Memory & NVMe",
    tier: "FLAGSHIP",
  },
  "kingston fury": {
    displayName: "Kingston FURY",
    monogram: "FURY",
    accentHex: "#D9232A",
    tagline: "Beast & Renegade Memory",
    tier: "FLAGSHIP",
  },
  crucial: {
    displayName: "Crucial",
    monogram: "CRC",
    accentHex: "#0075C9",
    tagline: "Micron DDR5 & Gen5 NVMe",
    tier: "FLAGSHIP",
  },
  "team group": {
    displayName: "Team Group",
    monogram: "TGR",
    accentHex: "#DC2626",
    tagline: "T-Force Delta & Cardea",
    tier: "FLAGSHIP",
  },
  adata: {
    displayName: "ADATA",
    monogram: "ADA",
    accentHex: "#2563EB",
    tagline: "XPG Lancer & Legend SSD",
    tier: "FLAGSHIP",
  },
  xpg: {
    displayName: "XPG",
    monogram: "XPG",
    accentHex: "#DC2626",
    tagline: "Core Reactor & Lancer",
    tier: "FLAGSHIP",
  },
  samsung: {
    displayName: "Samsung",
    monogram: "SAM",
    accentHex: "#1428A0",
    tagline: "PRO NVMe & Odyssey Displays",
    tier: "FLAGSHIP",
  },
  "western digital": {
    displayName: "Western Digital",
    monogram: "WD",
    accentHex: "#005AA7",
    tagline: "WD_BLACK SN850X & Blue",
    tier: "FLAGSHIP",
  },
  seagate: {
    displayName: "Seagate",
    monogram: "SGT",
    accentHex: "#6EBE49",
    tagline: "FireCuda & Barracuda",
    tier: "FLAGSHIP",
  },
  nzxt: {
    displayName: "NZXT",
    monogram: "NZXT",
    accentHex: "#7A3BFF",
    tagline: "H-Series Flow & Kraken",
    tier: "FLAGSHIP",
  },
  "lian li": {
    displayName: "Lian Li",
    monogram: "LL",
    accentHex: "#38BDF8",
    tagline: "O11, Lancool & UNI Fan",
    tier: "FLAGSHIP",
  },
  "fractal design": {
    displayName: "Fractal Design",
    monogram: "FRAC",
    accentHex: "#D97706",
    tagline: "North, Pop Air & Terra",
    tier: "FLAGSHIP",
  },
  phanteks: {
    displayName: "Phanteks",
    monogram: "PHK",
    accentHex: "#0EA5E9",
    tagline: "NV5 & XT Pro Airflow",
    tier: "FLAGSHIP",
  },
  "cooler master": {
    displayName: "Cooler Master",
    monogram: "CM",
    accentHex: "#8B5CF6",
    tagline: "Hyper, MWE Gold & NR200",
    tier: "FLAGSHIP",
  },
  deepcool: {
    displayName: "DeepCool",
    monogram: "DC",
    accentHex: "#10B981",
    tagline: "AK620, LS720 & CH Series",
    tier: "FLAGSHIP",
  },
  noctua: {
    displayName: "Noctua",
    monogram: "NOC",
    accentHex: "#A16207",
    tagline: "NH-D15 Silent Precision",
    tier: "FLAGSHIP",
  },
  thermalright: {
    displayName: "Thermalright",
    monogram: "TR",
    accentHex: "#F97316",
    tagline: "Peerless Assassin & Phantom",
    tier: "FLAGSHIP",
  },
  arctic: {
    displayName: "ARCTIC",
    monogram: "ARC",
    accentHex: "#0EA5E9",
    tagline: "Liquid Freezer III & P12",
    tier: "FLAGSHIP",
  },
  "be quiet!": {
    displayName: "be quiet!",
    monogram: "BQ",
    accentHex: "#F97316",
    tagline: "Pure Base & Dark Rock",
    tier: "FLAGSHIP",
  },
  montech: {
    displayName: "Montech",
    monogram: "MNT",
    accentHex: "#38BDF8",
    tagline: "AIR 903, XR & KING 95",
    tier: "FLAGSHIP",
  },
  seasonic: {
    displayName: "Seasonic",
    monogram: "SEA",
    accentHex: "#EAB308",
    tagline: "FOCUS GX & VERTEX PSUs",
    tier: "FLAGSHIP",
  },
  thermaltake: {
    displayName: "Thermaltake",
    monogram: "TT",
    accentHex: "#DC2626",
    tagline: "Toughpower & View Series",
    tier: "FLAGSHIP",
  },
  evga: {
    displayName: "EVGA",
    monogram: "EVGA",
    accentHex: "#64748B",
    tagline: "SuperNOVA Power Series",
    tier: "FLAGSHIP",
  },
  zotac: {
    displayName: "Zotac",
    monogram: "ZOT",
    accentHex: "#F59E0B",
    tagline: "Trinity & AMP Extreme",
    tier: "FLAGSHIP",
  },
  sapphire: {
    displayName: "Sapphire",
    monogram: "SAP",
    accentHex: "#2563EB",
    tagline: "NITRO+ & PULSE Radeon",
    tier: "FLAGSHIP",
  },
  powercolor: {
    displayName: "PowerColor",
    monogram: "PWC",
    accentHex: "#EF4444",
    tagline: "Red Devil & Hellhound",
    tier: "FLAGSHIP",
  },
  xfx: {
    displayName: "XFX",
    monogram: "XFX",
    accentHex: "#EA580C",
    tagline: "MERC & QICK Radeon GPUs",
    tier: "FLAGSHIP",
  },
  pny: {
    displayName: "PNY",
    monogram: "PNY",
    accentHex: "#38BDF8",
    tagline: "XLR8 Gaming & VERTO",
    tier: "FLAGSHIP",
  },
  galax: {
    displayName: "GALAX",
    monogram: "GLX",
    accentHex: "#8B5CF6",
    tagline: "1-Click OC GeForce",
    tier: "FLAGSHIP",
  },
  colorful: {
    displayName: "Colorful",
    monogram: "CLR",
    accentHex: "#EF4444",
    tagline: "iGame & Ultra W Series",
    tier: "FLAGSHIP",
  },
  logitech: {
    displayName: "Logitech",
    monogram: "LOGI",
    accentHex: "#00B8FC",
    tagline: "G PRO & Lightspeed Gear",
    tier: "FLAGSHIP",
  },
  razer: {
    displayName: "Razer",
    monogram: "RZR",
    accentHex: "#44D62C",
    tagline: "DeathAdder & BlackWidow",
    tier: "FLAGSHIP",
  },
  hyperx: {
    displayName: "HyperX",
    monogram: "HX",
    accentHex: "#E11D48",
    tagline: "Cloud & Alloy Peripherals",
    tier: "FLAGSHIP",
  },
  steelseries: {
    displayName: "SteelSeries",
    monogram: "SS",
    accentHex: "#FF5200",
    tagline: "Arctis, Apex & Aerox",
    tier: "FLAGSHIP",
  },
  lg: {
    displayName: "LG",
    monogram: "LG",
    accentHex: "#A50034",
    tagline: "UltraGear OLED & IPS",
    tier: "FLAGSHIP",
  },
  acer: {
    displayName: "Acer",
    monogram: "ACER",
    accentHex: "#83B81A",
    tagline: "Predator & Nitro Hardware",
    tier: "FLAGSHIP",
  },
  dell: {
    displayName: "Dell",
    monogram: "DELL",
    accentHex: "#007DB8",
    tagline: "UltraSharp & Alienware",
    tier: "FLAGSHIP",
  },
  benq: {
    displayName: "BenQ",
    monogram: "BENQ",
    accentHex: "#7C3AED",
    tagline: "MOBIUZ & PD Creator Displays",
    tier: "FLAGSHIP",
  },
  "tp-link": {
    displayName: "TP-Link",
    monogram: "TPL",
    accentHex: "#0EA5E9",
    tagline: "Archer Wi-Fi & Bluetooth",
    tier: "FLAGSHIP",
  },
  apc: {
    displayName: "APC",
    monogram: "APC",
    accentHex: "#DC2626",
    tagline: "Back-UPS Surge Protection",
    tier: "FLAGSHIP",
  },
  cyberpower: {
    displayName: "CyberPower",
    monogram: "CYB",
    accentHex: "#2563EB",
    tagline: "Sinewave Backup Systems",
    tier: "FLAGSHIP",
  },
  microsoft: {
    displayName: "Microsoft",
    monogram: "MS",
    accentHex: "#00A4EF",
    tagline: "Windows Desktop Licensing",
    tier: "FLAGSHIP",
  },
  hyte: {
    displayName: "HYTE",
    monogram: "HYTE",
    accentHex: "#EC4899",
    tagline: "Y60 & Y70 Panoramic Cases",
    tier: "FLAGSHIP",
  },
};

const FALLBACK_ACCENTS = [
  "#FF6A3D",
  "#38BDF8",
  "#10B981",
  "#8B5CF6",
  "#F59E0B",
  "#0EA5E9",
  "#EC4899",
  "#22C55E",
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function normalizeBrandKey(rawBrand: string): string {
  const cleaned = rawBrand.trim().toLowerCase();
  const aliased = BRAND_ALIASES[cleaned] ?? rawBrand.trim();
  return aliased.toLowerCase();
}

export function normalizeBrandDisplayName(rawBrand: string): string {
  const cleaned = rawBrand.trim();
  if (!cleaned) return "Hardware";
  return BRAND_ALIASES[cleaned.toLowerCase()] ?? cleaned;
}

export function getBrandVisualProfile(rawBrand: string): BrandVisualProfile {
  const displayName = normalizeBrandDisplayName(rawBrand);
  const key = displayName.toLowerCase();
  const flagship = FLAGSHIP_PROFILES[key];
  if (flagship) {
    return { key, ...flagship };
  }

  const words = displayName
    .replace(/[^a-zA-Z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const monogram =
    words.length >= 2
      ? `${words[0]![0] ?? ""}${words[1]![0] ?? ""}`.toUpperCase()
      : displayName
          .replace(/[^a-zA-Z0-9]/g, "")
          .slice(0, 3)
          .toUpperCase() || "PC";

  const accentHex = FALLBACK_ACCENTS[hashString(key) % FALLBACK_ACCENTS.length]!;
  return {
    key,
    displayName,
    monogram,
    accentHex,
    tagline: `${displayName} Hardware`,
    tier: "STANDARD",
  };
}
