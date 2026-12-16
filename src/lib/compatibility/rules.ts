import { parseGpuRequiredConnectors } from "@/lib/compatibility/psu-calculator";
import type {
  BuilderSelectedSlotItem,
  CompatibilityRuleFinding,
  ComponentInvolvement,
  PsuPowerRecommendation,
} from "@/lib/compatibility/types";
import type { PublicComponentDto } from "@/services/catalogue.service";

function involve(c: PublicComponentDto): ComponentInvolvement {
  return {
    id: c.id,
    label: `${c.brand} ${c.modelName}`,
    categorySlug: c.category.slug,
  };
}

function normalizeStrList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((v) => String(v).trim().toLowerCase()).filter(Boolean);
}

export function checkCpuAndMotherboard(
  cpu: PublicComponentDto | null,
  mobo: PublicComponentDto | null,
  now: string,
): CompatibilityRuleFinding[] {
  if (!cpu || !mobo) return [];
  const findings: CompatibilityRuleFinding[] = [];
  const componentsInvolved = [involve(cpu), involve(mobo)];

  // 1. CPU & Motherboard Socket
  if (!cpu.socket || !mobo.socket) {
    findings.push({
      ruleId: "CPU_MOBO_SOCKET",
      ruleName: "CPU & Motherboard Socket",
      categoryPair: "processor <-> motherboard",
      status: "NEEDS_REVIEW",
      severityClass: "MISSING_DATA",
      componentsInvolved,
      explanation:
        "Processor or motherboard socket specification is missing; socket match cannot be confirmed.",
      technicalValues: { cpuSocket: cpu.socket ?? null, moboSocket: mobo.socket ?? null },
      missingInfo: [
        ...(!cpu.socket ? ["CPU socket"] : []),
        ...(!mobo.socket ? ["Motherboard socket"] : []),
      ],
      suggestedAction: "Verify socket compatibility with your selected shop.",
      validatedAt: now,
    });
  } else if (cpu.socket.toUpperCase() !== mobo.socket.toUpperCase()) {
    findings.push({
      ruleId: "CPU_MOBO_SOCKET",
      ruleName: "CPU & Motherboard Socket",
      categoryPair: "processor <-> motherboard",
      status: "INCOMPATIBLE",
      severityClass: "HARD_FAILURE",
      componentsInvolved,
      explanation: `${cpu.brand} ${cpu.modelName} uses socket ${cpu.socket}, which is physically incompatible with motherboard socket ${mobo.socket}.`,
      technicalValues: { cpuSocket: cpu.socket, moboSocket: mobo.socket },
      missingInfo: [],
      suggestedAction: `Replace the motherboard with a ${cpu.socket} board or switch to a ${mobo.socket} CPU.`,
      validatedAt: now,
    });
    return findings; // Do not evaluate chipset BIOS on mismatched sockets
  } else {
    findings.push({
      ruleId: "CPU_MOBO_SOCKET",
      ruleName: "CPU & Motherboard Socket",
      categoryPair: "processor <-> motherboard",
      status: "COMPATIBLE",
      severityClass: "ADVISORY",
      componentsInvolved,
      explanation: `Processor and motherboard both use socket ${cpu.socket}.`,
      technicalValues: { cpuSocket: cpu.socket, moboSocket: mobo.socket },
      missingInfo: [],
      suggestedAction: null,
      validatedAt: now,
    });
  }

  // 2. Chipset Generation & BIOS Compatibility (matching socket alone is NOT enough)
  const cpuGen =
    typeof cpu.specs?.architecture === "string"
      ? cpu.specs.architecture
      : typeof cpu.specs?.generation === "string"
        ? cpu.specs.generation
        : null;
  const supportedGens = normalizeStrList(mobo.specs?.supportedCpuGenerations);
  const biosUpdateFor = normalizeStrList(mobo.specs?.requiresBiosUpdateFor);
  const chipset = typeof mobo.specs?.chipset === "string" ? mobo.specs.chipset : null;
  const biosInfo = typeof mobo.specs?.biosInfo === "string" ? mobo.specs.biosInfo : null;

  if (supportedGens.length > 0 && cpuGen) {
    if (!supportedGens.includes(cpuGen.toLowerCase())) {
      findings.push({
        ruleId: "CPU_MOBO_CHIPSET_BIOS",
        ruleName: "Chipset Generation & BIOS Support",
        categoryPair: "processor <-> motherboard",
        status: "INCOMPATIBLE",
        severityClass: "HARD_FAILURE",
        componentsInvolved,
        explanation: `Motherboard chipset ${chipset ?? mobo.modelName} does not support CPU architecture/generation '${cpuGen}'.`,
        technicalValues: {
          chipset,
          cpuGeneration: cpuGen,
          supportedCpuGenerations: supportedGens.join(", "),
        },
        missingInfo: [],
        suggestedAction: `Choose a motherboard chipset verified for ${cpuGen} processors.`,
        validatedAt: now,
      });
    } else if (biosUpdateFor.includes(cpuGen.toLowerCase())) {
      findings.push({
        ruleId: "CPU_MOBO_CHIPSET_BIOS",
        ruleName: "Chipset Generation & BIOS Support",
        categoryPair: "processor <-> motherboard",
        status: "NEEDS_REVIEW",
        severityClass: "ADVISORY",
        componentsInvolved,
        explanation: `Motherboard supports ${cpuGen} via BIOS update; older retail board inventory may require Q-Flash / BIOS update before first boot.`,
        technicalValues: { chipset, cpuGeneration: cpuGen, biosInfo },
        missingInfo: [],
        suggestedAction:
          "Ask the selected shop to verify factory BIOS revision or flash the latest BIOS prior to assembly.",
        validatedAt: now,
      });
    } else {
      findings.push({
        ruleId: "CPU_MOBO_CHIPSET_BIOS",
        ruleName: "Chipset Generation & BIOS Support",
        categoryPair: "processor <-> motherboard",
        status: "COMPATIBLE",
        severityClass: "ADVISORY",
        componentsInvolved,
        explanation: `Chipset ${chipset ?? "platform"} natively supports ${cpuGen} processors${biosInfo ? ` (${biosInfo})` : ""}.`,
        technicalValues: { chipset, cpuGeneration: cpuGen, biosInfo },
        missingInfo: [],
        suggestedAction: null,
        validatedAt: now,
      });
    }
  } else {
    const missing: string[] = [];
    if (!cpuGen) missing.push("CPU architecture/generation");
    if (supportedGens.length === 0) missing.push("Motherboard supported CPU generation list");
    if (!biosInfo) missing.push("Motherboard BIOS revision details");

    findings.push({
      ruleId: "CPU_MOBO_CHIPSET_BIOS",
      ruleName: "Chipset Generation & BIOS Support",
      categoryPair: "processor <-> motherboard",
      status: "NEEDS_REVIEW",
      severityClass: "MISSING_DATA",
      componentsInvolved,
      explanation:
        "Socket matches, but complete chipset CPU-support and factory BIOS data are unavailable; BIOS compatibility cannot be guaranteed automatically.",
      technicalValues: { socket: cpu.socket, chipset, cpuGeneration: cpuGen, biosInfo },
      missingInfo: missing,
      suggestedAction: "Confirm BIOS version compatibility for this CPU with your selected shop.",
      validatedAt: now,
    });
  }

  return findings;
}

export function checkRamAndMotherboard(
  cpu: PublicComponentDto | null,
  mobo: PublicComponentDto | null,
  ramItems: BuilderSelectedSlotItem[],
  now: string,
): CompatibilityRuleFinding[] {
  if (ramItems.length === 0) return [];
  const findings: CompatibilityRuleFinding[] = [];

  // Validate CPU memory generation support even before a Motherboard is chosen
  if (cpu) {
    const cpuSpecsRamTypes = normalizeStrList(cpu.specs?.supportedRamTypes).map((s) =>
      s.toUpperCase(),
    );
    const cpuSupportedDdr =
      cpuSpecsRamTypes.length > 0
        ? cpuSpecsRamTypes
        : cpu.ddrGeneration
          ? [cpu.ddrGeneration.toUpperCase()]
          : [];

    if (cpuSupportedDdr.length > 0) {
      for (const item of ramItems) {
        const ram = item.component;
        if (!ram.ddrGeneration) continue;
        const ramDdr = ram.ddrGeneration.toUpperCase();
        if (!cpuSupportedDdr.includes(ramDdr)) {
          findings.push({
            ruleId: "RAM_CPU_DDR",
            ruleName: "CPU Memory Generation Support",
            categoryPair: "ram <-> processor",
            status: "INCOMPATIBLE",
            severityClass: "HARD_FAILURE",
            componentsInvolved: [involve(cpu), involve(ram)],
            explanation: `${ram.brand} ${ram.modelName} is ${ramDdr}, whereas processor ${cpu.brand} ${cpu.modelName} supports ${cpuSupportedDdr.join(" / ")}.`,
            technicalValues: {
              cpuSupportedDdr: cpuSupportedDdr.join(" / "),
              ramDdr,
            },
            missingInfo: [],
            suggestedAction: `Select a ${cpuSupportedDdr.join(" or ")} memory kit compatible with your processor.`,
            validatedAt: now,
          });
        } else if (!mobo) {
          findings.push({
            ruleId: "RAM_CPU_DDR",
            ruleName: "CPU Memory Generation Support",
            categoryPair: "ram <-> processor",
            status: "COMPATIBLE",
            severityClass: "ADVISORY",
            componentsInvolved: [involve(cpu), involve(ram)],
            explanation: `Processor ${cpu.brand} ${cpu.modelName} supports ${ramDdr} memory.`,
            technicalValues: { cpuSupportedDdr: cpuSupportedDdr.join(" / "), ramDdr },
            missingInfo: [],
            suggestedAction: null,
            validatedAt: now,
          });
        }
      }
    }
  }

  if (!mobo) return findings;
  const moboDdr = mobo.ddrGeneration;
  const maxSlots = typeof mobo.specs?.ramSlots === "number" ? mobo.specs.ramSlots : null;
  const maxRamGb = typeof mobo.specs?.maxRamGb === "number" ? mobo.specs.maxRamGb : null;
  const maxBoardMhz =
    typeof mobo.specs?.maxMemorySpeedMhz === "number" ? mobo.specs.maxMemorySpeedMhz : null;
  const maxCpuMhz =
    typeof cpu?.specs?.maxMemorySpeedMhz === "number" ? cpu.specs.maxMemorySpeedMhz : null;
  const supportsEcc = typeof mobo.specs?.supportsEcc === "boolean" ? mobo.specs.supportsEcc : null;

  let totalSticks = 0;
  let totalGb = 0;
  let missingCapacityMeta = false;
  let maxSelectedMhz = 0;
  let hasEccRam = false;

  for (const item of ramItems) {
    const ram = item.component;
    const involved = [involve(mobo), involve(ram)];

    if (!moboDdr || !ram.ddrGeneration) {
      findings.push({
        ruleId: "RAM_MOBO_DDR",
        ruleName: "Memory DDR Generation",
        categoryPair: "ram <-> motherboard",
        status: "NEEDS_REVIEW",
        severityClass: "MISSING_DATA",
        componentsInvolved: involved,
        explanation: "DDR memory generation metadata is incomplete on motherboard or RAM kit.",
        technicalValues: { moboDdr: moboDdr ?? null, ramDdr: ram.ddrGeneration ?? null },
        missingInfo: [
          ...(!moboDdr ? ["Motherboard DDR generation"] : []),
          ...(!ram.ddrGeneration ? ["RAM DDR generation"] : []),
        ],
        suggestedAction: "Confirm DDR4 vs DDR5 memory compatibility with the shop.",
        validatedAt: now,
      });
    } else if (moboDdr.toUpperCase() !== ram.ddrGeneration.toUpperCase()) {
      findings.push({
        ruleId: "RAM_MOBO_DDR",
        ruleName: "Memory DDR Generation",
        categoryPair: "ram <-> motherboard",
        status: "INCOMPATIBLE",
        severityClass: "HARD_FAILURE",
        componentsInvolved: involved,
        explanation: `${ram.brand} ${ram.modelName} is ${ram.ddrGeneration}, whereas ${mobo.modelName} requires ${moboDdr}.`,
        technicalValues: { moboDdr, ramDdr: ram.ddrGeneration },
        missingInfo: [],
        suggestedAction: `Replace RAM with a ${moboDdr} memory kit.`,
        validatedAt: now,
      });
    } else {
      findings.push({
        ruleId: "RAM_MOBO_DDR",
        ruleName: "Memory DDR Generation",
        categoryPair: "ram <-> motherboard",
        status: "COMPATIBLE",
        severityClass: "ADVISORY",
        componentsInvolved: involved,
        explanation: `Both motherboard and RAM kit support ${moboDdr}.`,
        technicalValues: { ddrGeneration: moboDdr },
        missingInfo: [],
        suggestedAction: null,
        validatedAt: now,
      });
    }

    const sticksPerKit =
      typeof ram.specs?.sticksInKit === "number" && ram.specs.sticksInKit > 0
        ? ram.specs.sticksInKit
        : null;
    const kitGb = typeof ram.specs?.totalCapacityGb === "number" ? ram.specs.totalCapacityGb : null;
    if (sticksPerKit === null || kitGb === null) {
      missingCapacityMeta = true;
    } else {
      totalSticks += sticksPerKit * item.quantity;
      totalGb += kitGb * item.quantity;
    }

    if (typeof ram.specs?.frequencyMhz === "number") {
      maxSelectedMhz = Math.max(maxSelectedMhz, ram.specs.frequencyMhz);
    }
    if (
      typeof ram.specs?.memoryType === "string" &&
      ram.specs.memoryType.toUpperCase().includes("ECC") &&
      !ram.specs.memoryType.toUpperCase().includes("NON-ECC")
    ) {
      hasEccRam = true;
    }
  }

  const allRamInvolved = [involve(mobo), ...ramItems.map((r) => involve(r.component))];

  // Slots & Max Capacity check
  if (maxSlots === null || maxRamGb === null || missingCapacityMeta) {
    findings.push({
      ruleId: "RAM_MOBO_CAPACITY_SLOTS",
      ruleName: "Memory Slots & Total Capacity",
      categoryPair: "ram <-> motherboard",
      status: "NEEDS_REVIEW",
      severityClass: "MISSING_DATA",
      componentsInvolved: allRamInvolved,
      explanation:
        "Motherboard DIMM slot limit, max memory capacity, or kit stick/capacity data is incomplete.",
      technicalValues: { totalSticks, totalGb, maxSlots, maxRamGb },
      missingInfo: [
        ...(maxSlots === null ? ["Motherboard DIMM slot count"] : []),
        ...(maxRamGb === null ? ["Motherboard max RAM capacity"] : []),
        ...(missingCapacityMeta ? ["RAM module count or capacity"] : []),
      ],
      suggestedAction: "Verify total DIMM count and motherboard capacity ceiling.",
      validatedAt: now,
    });
  } else if (totalSticks > maxSlots || totalGb > maxRamGb) {
    const reasons: string[] = [];
    if (totalSticks > maxSlots) {
      reasons.push(`Selected kits use ${totalSticks} DIMM slots (motherboard has ${maxSlots})`);
    }
    if (totalGb > maxRamGb) {
      reasons.push(`Total memory ${totalGb}GB exceeds motherboard limit (${maxRamGb}GB)`);
    }
    findings.push({
      ruleId: "RAM_MOBO_CAPACITY_SLOTS",
      ruleName: "Memory Slots & Total Capacity",
      categoryPair: "ram <-> motherboard",
      status: "INCOMPATIBLE",
      severityClass: "HARD_FAILURE",
      componentsInvolved: allRamInvolved,
      explanation: reasons.join("; ") + ".",
      technicalValues: { totalSticks, maxSlots, totalGb, maxRamGb },
      missingInfo: [],
      suggestedAction: `Reduce RAM quantity/capacity to fit within ${maxSlots} slots and ${maxRamGb}GB.`,
      validatedAt: now,
    });
  } else {
    findings.push({
      ruleId: "RAM_MOBO_CAPACITY_SLOTS",
      ruleName: "Memory Slots & Total Capacity",
      categoryPair: "ram <-> motherboard",
      status: "COMPATIBLE",
      severityClass: "ADVISORY",
      componentsInvolved: allRamInvolved,
      explanation: `${totalGb}GB across ${totalSticks} DIMMs fits within motherboard ${maxSlots}-slot / ${maxRamGb}GB limit.`,
      technicalValues: { totalSticks, maxSlots, totalGb, maxRamGb },
      missingInfo: [],
      suggestedAction: null,
      validatedAt: now,
    });
  }

  // Frequency / XMP / ECC advisory check (Never assumes max advertised RAM speed runs automatically)
  if (hasEccRam && supportsEcc === false) {
    findings.push({
      ruleId: "RAM_FREQ_ECC",
      ruleName: "ECC & Memory Frequency Support",
      categoryPair: "ram <-> motherboard",
      status: "INCOMPATIBLE",
      severityClass: "HARD_FAILURE",
      componentsInvolved: allRamInvolved,
      explanation: `ECC RAM kit is unsupported by ${mobo.brand} ${mobo.modelName}.`,
      technicalValues: { hasEccRam, supportsEcc },
      missingInfo: [],
      suggestedAction: "Select a standard Non-ECC unbuffered memory kit.",
      validatedAt: now,
    });
  } else if (maxSelectedMhz > 0) {
    const effectiveCeiling =
      maxBoardMhz && maxCpuMhz
        ? Math.min(maxBoardMhz, maxCpuMhz)
        : (maxBoardMhz ?? maxCpuMhz ?? null);
    if (effectiveCeiling !== null && maxSelectedMhz > effectiveCeiling) {
      findings.push({
        ruleId: "RAM_FREQ_ECC",
        ruleName: "ECC & Memory Frequency Support",
        categoryPair: "ram <-> motherboard",
        status: "NEEDS_REVIEW",
        severityClass: "ADVISORY",
        componentsInvolved: allRamInvolved,
        explanation: `Selected RAM is rated up to ${maxSelectedMhz} MHz, above documented platform ceiling (${effectiveCeiling} MHz); modules may downclock to JEDEC/supported frequency.`,
        technicalValues: { ramMhz: maxSelectedMhz, maxBoardMhz, maxCpuMhz },
        missingInfo: [],
        suggestedAction: "Check QVL memory support or expect JEDEC fallback clocks.",
        validatedAt: now,
      });
    } else if (effectiveCeiling === null) {
      findings.push({
        ruleId: "RAM_FREQ_ECC",
        ruleName: "ECC & Memory Frequency Support",
        categoryPair: "ram <-> motherboard",
        status: "NEEDS_REVIEW",
        severityClass: "MISSING_DATA",
        componentsInvolved: allRamInvolved,
        explanation: `RAM rated at ${maxSelectedMhz} MHz; actual XMP/EXPO stability depends on motherboard QVL and CPU memory controller.`,
        technicalValues: { ramMhz: maxSelectedMhz },
        missingInfo: ["Motherboard/CPU max supported memory frequency"],
        suggestedAction: "Confirm QVL memory frequency compatibility with your shop.",
        validatedAt: now,
      });
    }
  }

  return findings;
}

export function checkGpuAndCabinetAndMobo(
  gpu: PublicComponentDto | null,
  cabinet: PublicComponentDto | null,
  mobo: PublicComponentDto | null,
  now: string,
): CompatibilityRuleFinding[] {
  if (!gpu) return [];
  const findings: CompatibilityRuleFinding[] = [];

  if (cabinet) {
    const maxLen =
      typeof cabinet.specs?.maxGpuLengthMm === "number" ? cabinet.specs.maxGpuLengthMm : null;
    const slotWidth = typeof gpu.specs?.slotWidth === "number" ? gpu.specs.slotWidth : null;
    const maxSlotWidth =
      typeof cabinet.specs?.maxGpuSlotWidth === "number" ? cabinet.specs.maxGpuSlotWidth : null;
    const involved = [involve(gpu), involve(cabinet)];

    if (gpu.lengthMm === null || maxLen === null) {
      findings.push({
        ruleId: "GPU_CABINET_CLEARANCE",
        ruleName: "GPU Length & Cabinet Clearance",
        categoryPair: "gpu <-> cabinet",
        status: "NEEDS_REVIEW",
        severityClass: "MISSING_DATA",
        componentsInvolved: involved,
        explanation:
          "GPU length or cabinet maximum GPU clearance is missing; physical fit cannot be guaranteed.",
        technicalValues: { gpuLengthMm: gpu.lengthMm ?? null, maxGpuLengthMm: maxLen },
        missingInfo: [
          ...(gpu.lengthMm === null ? ["GPU physical length (mm)"] : []),
          ...(maxLen === null ? ["Cabinet max GPU length clearance (mm)"] : []),
        ],
        suggestedAction:
          "Measure or confirm GPU card length against cabinet interior space with the shop.",
        validatedAt: now,
      });
    } else if (gpu.lengthMm > maxLen) {
      findings.push({
        ruleId: "GPU_CABINET_CLEARANCE",
        ruleName: "GPU Length & Cabinet Clearance",
        categoryPair: "gpu <-> cabinet",
        status: "INCOMPATIBLE",
        severityClass: "HARD_FAILURE",
        componentsInvolved: involved,
        explanation: `${gpu.brand} ${gpu.modelName} is ${gpu.lengthMm} mm long, exceeding ${cabinet.modelName}'s ${maxLen} mm GPU clearance.`,
        technicalValues: { gpuLengthMm: gpu.lengthMm, maxGpuLengthMm: maxLen },
        missingInfo: [],
        suggestedAction: `Choose a larger cabinet supporting >= ${gpu.lengthMm} mm GPUs or pick a shorter GPU.`,
        validatedAt: now,
      });
    } else if (slotWidth !== null && maxSlotWidth !== null && slotWidth > maxSlotWidth) {
      findings.push({
        ruleId: "GPU_CABINET_CLEARANCE",
        ruleName: "GPU Thickness & Expansion Slots",
        categoryPair: "gpu <-> cabinet",
        status: "INCOMPATIBLE",
        severityClass: "HARD_FAILURE",
        componentsInvolved: involved,
        explanation: `GPU requires ${slotWidth} expansion slots, exceeding cabinet clearance (${maxSlotWidth} slots).`,
        technicalValues: { gpuSlotWidth: slotWidth, cabinetMaxSlots: maxSlotWidth },
        missingInfo: [],
        suggestedAction: "Select a wider chassis or narrower GPU variant.",
        validatedAt: now,
      });
    } else {
      findings.push({
        ruleId: "GPU_CABINET_CLEARANCE",
        ruleName: "GPU Length & Cabinet Clearance",
        categoryPair: "gpu <-> cabinet",
        status: "COMPATIBLE",
        severityClass: "ADVISORY",
        componentsInvolved: involved,
        explanation: `GPU (${gpu.lengthMm} mm) fits comfortably within cabinet clearance (${maxLen} mm).`,
        technicalValues: { gpuLengthMm: gpu.lengthMm, maxGpuLengthMm: maxLen },
        missingInfo: [],
        suggestedAction: null,
        validatedAt: now,
      });
    }
  }

  if (mobo) {
    const expSlots = normalizeStrList(mobo.specs?.expansionSlots);
    const involved = [involve(gpu), involve(mobo)];
    if (expSlots.length > 0) {
      const hasX16 = expSlots.some((s) => s.includes("x16"));
      findings.push({
        ruleId: "GPU_MOBO_EXPANSION",
        ruleName: "GPU & Motherboard PCIe Interface",
        categoryPair: "gpu <-> motherboard",
        status: hasX16 ? "COMPATIBLE" : "INCOMPATIBLE",
        severityClass: hasX16 ? "ADVISORY" : "HARD_FAILURE",
        componentsInvolved: involved,
        explanation: hasX16
          ? "Motherboard provides a PCIe x16 graphics expansion slot."
          : "Documented motherboard expansion slots lack a PCIe x16 slot for discrete GPUs.",
        technicalValues: { expansionSlots: expSlots.join(", ") },
        missingInfo: [],
        suggestedAction: hasX16 ? null : "Choose a motherboard with a PCIe x16 expansion slot.",
        validatedAt: now,
      });
    }
  }

  return findings;
}

export function checkCoolerCompatibility(
  cooler: PublicComponentDto | null,
  cpu: PublicComponentDto | null,
  cabinet: PublicComponentDto | null,
  now: string,
): CompatibilityRuleFinding[] {
  if (!cooler) return [];
  const findings: CompatibilityRuleFinding[] = [];

  if (cpu) {
    const supportedSockets = normalizeStrList(cooler.specs?.supportedSockets);
    const involved = [involve(cooler), involve(cpu)];
    if (!cpu.socket || supportedSockets.length === 0) {
      findings.push({
        ruleId: "COOLER_CPU_SOCKET",
        ruleName: "CPU Cooler Socket Mounting",
        categoryPair: "cpu-cooler <-> processor",
        status: "NEEDS_REVIEW",
        severityClass: "MISSING_DATA",
        componentsInvolved: involved,
        explanation: "CPU socket or cooler supported mounting bracket list is missing.",
        technicalValues: {
          cpuSocket: cpu.socket ?? null,
          supportedSockets: supportedSockets.join(", "),
        },
        missingInfo: [
          ...(!cpu.socket ? ["CPU socket"] : []),
          ...(supportedSockets.length === 0 ? ["Cooler supported socket brackets"] : []),
        ],
        suggestedAction: "Confirm mounting hardware for your CPU socket is included in the box.",
        validatedAt: now,
      });
    } else if (!supportedSockets.includes(cpu.socket.toLowerCase())) {
      findings.push({
        ruleId: "COOLER_CPU_SOCKET",
        ruleName: "CPU Cooler Socket Mounting",
        categoryPair: "cpu-cooler <-> processor",
        status: "INCOMPATIBLE",
        severityClass: "HARD_FAILURE",
        componentsInvolved: involved,
        explanation: `${cooler.brand} ${cooler.modelName} does not list support for CPU socket ${cpu.socket}.`,
        technicalValues: { cpuSocket: cpu.socket, supportedSockets: supportedSockets.join(", ") },
        missingInfo: [],
        suggestedAction: `Select a cooler explicitly supporting ${cpu.socket} mounting brackets.`,
        validatedAt: now,
      });
    } else {
      findings.push({
        ruleId: "COOLER_CPU_SOCKET",
        ruleName: "CPU Cooler Socket Mounting",
        categoryPair: "cpu-cooler <-> processor",
        status: "COMPATIBLE",
        severityClass: "ADVISORY",
        componentsInvolved: involved,
        explanation: `CPU cooler includes mounting compatibility for socket ${cpu.socket}.`,
        technicalValues: { cpuSocket: cpu.socket },
        missingInfo: [],
        suggestedAction: null,
        validatedAt: now,
      });
    }
  }

  if (cabinet) {
    const coolerType = String(cooler.specs?.coolerType ?? "AIR");
    const involved = [involve(cooler), involve(cabinet)];

    if (coolerType === "AIR") {
      const maxCoolerHeight =
        typeof cabinet.specs?.maxCpuCoolerHeightMm === "number"
          ? cabinet.specs.maxCpuCoolerHeightMm
          : null;
      if (cooler.heightMm === null || maxCoolerHeight === null) {
        findings.push({
          ruleId: "COOLER_CABINET_CLEARANCE",
          ruleName: "Air Cooler Height Clearance",
          categoryPair: "cpu-cooler <-> cabinet",
          status: "NEEDS_REVIEW",
          severityClass: "MISSING_DATA",
          componentsInvolved: involved,
          explanation: "Air cooler height or cabinet CPU cooler clearance is missing.",
          technicalValues: {
            coolerHeightMm: cooler.heightMm ?? null,
            maxCoolerHeightMm: maxCoolerHeight,
          },
          missingInfo: [
            ...(cooler.heightMm === null ? ["Air cooler height (mm)"] : []),
            ...(maxCoolerHeight === null ? ["Cabinet max CPU cooler height (mm)"] : []),
          ],
          suggestedAction: "Verify side-panel clearance with the selected shop.",
          validatedAt: now,
        });
      } else if (cooler.heightMm > maxCoolerHeight) {
        findings.push({
          ruleId: "COOLER_CABINET_CLEARANCE",
          ruleName: "Air Cooler Height Clearance",
          categoryPair: "cpu-cooler <-> cabinet",
          status: "INCOMPATIBLE",
          severityClass: "HARD_FAILURE",
          componentsInvolved: involved,
          explanation: `Air cooler height (${cooler.heightMm} mm) exceeds cabinet clearance (${maxCoolerHeight} mm).`,
          technicalValues: { coolerHeightMm: cooler.heightMm, maxCoolerHeightMm: maxCoolerHeight },
          missingInfo: [],
          suggestedAction: `Select a low-profile cooler <= ${maxCoolerHeight} mm or a wider chassis.`,
          validatedAt: now,
        });
      } else {
        findings.push({
          ruleId: "COOLER_CABINET_CLEARANCE",
          ruleName: "Air Cooler Height Clearance",
          categoryPair: "cpu-cooler <-> cabinet",
          status: "COMPATIBLE",
          severityClass: "ADVISORY",
          componentsInvolved: involved,
          explanation: `Air cooler (${cooler.heightMm} mm) clears cabinet side panel (${maxCoolerHeight} mm max).`,
          technicalValues: { coolerHeightMm: cooler.heightMm, maxCoolerHeightMm: maxCoolerHeight },
          missingInfo: [],
          suggestedAction: null,
          validatedAt: now,
        });
      }
    } else {
      // Liquid AIO / Custom Loop Radiator Clearance
      const radSize =
        typeof cooler.specs?.radiatorSizeMm === "number" ? cooler.specs.radiatorSizeMm : null;
      const supportedRads = Array.isArray(cabinet.specs?.supportedRadiatorSizesMm)
        ? cabinet.specs.supportedRadiatorSizesMm.filter((n): n is number => typeof n === "number")
        : [];

      if (radSize === null || supportedRads.length === 0) {
        findings.push({
          ruleId: "COOLER_CABINET_CLEARANCE",
          ruleName: "Liquid Cooler Radiator Support",
          categoryPair: "cpu-cooler <-> cabinet",
          status: "NEEDS_REVIEW",
          severityClass: "MISSING_DATA",
          componentsInvolved: involved,
          explanation: "Radiator size or cabinet supported radiator mounting sizes are missing.",
          technicalValues: {
            radiatorSizeMm: radSize,
            supportedRadiatorSizesMm: supportedRads.join(", "),
          },
          missingInfo: [
            ...(radSize === null ? ["AIO radiator size (mm)"] : []),
            ...(supportedRads.length === 0 ? ["Cabinet supported radiator mounts (mm)"] : []),
          ],
          suggestedAction: "Confirm top/front radiator mounting & RAM clearance with the shop.",
          validatedAt: now,
        });
      } else if (!supportedRads.includes(radSize)) {
        findings.push({
          ruleId: "COOLER_CABINET_CLEARANCE",
          ruleName: "Liquid Cooler Radiator Support",
          categoryPair: "cpu-cooler <-> cabinet",
          status: "INCOMPATIBLE",
          severityClass: "HARD_FAILURE",
          componentsInvolved: involved,
          explanation: `${cooler.brand} ${cooler.modelName} uses a ${radSize} mm radiator, which is not listed in ${cabinet.modelName}'s supported mounts (${supportedRads.join(", ")} mm).`,
          technicalValues: {
            radiatorSizeMm: radSize,
            supportedRadiatorSizesMm: supportedRads.join(", "),
          },
          missingInfo: [],
          suggestedAction: `Switch to a supported radiator size (${supportedRads.join(", ")} mm) or another cabinet.`,
          validatedAt: now,
        });
      } else {
        findings.push({
          ruleId: "COOLER_CABINET_CLEARANCE",
          ruleName: "Liquid Cooler Radiator Support",
          categoryPair: "cpu-cooler <-> cabinet",
          status: "COMPATIBLE",
          severityClass: "ADVISORY",
          componentsInvolved: involved,
          explanation: `Cabinet supports ${radSize} mm liquid cooler radiator mounting.`,
          technicalValues: { radiatorSizeMm: radSize },
          missingInfo: [],
          suggestedAction: null,
          validatedAt: now,
        });
      }
    }
  }

  return findings;
}

export function checkMotherboardAndCabinet(
  mobo: PublicComponentDto | null,
  cabinet: PublicComponentDto | null,
  now: string,
): CompatibilityRuleFinding[] {
  if (!mobo || !cabinet) return [];
  const supported = normalizeStrList(cabinet.specs?.supportedMoboFormFactors);
  const involved = [involve(mobo), involve(cabinet)];

  if (!mobo.formFactor || supported.length === 0) {
    return [
      {
        ruleId: "MOBO_CABINET_FORM_FACTOR",
        ruleName: "Motherboard & Cabinet Form Factor",
        categoryPair: "motherboard <-> cabinet",
        status: "NEEDS_REVIEW",
        severityClass: "MISSING_DATA",
        componentsInvolved: involved,
        explanation: "Motherboard form factor or cabinet supported form factors are incomplete.",
        technicalValues: {
          moboFormFactor: mobo.formFactor ?? null,
          supported: supported.join(", "),
        },
        missingInfo: [
          ...(!mobo.formFactor ? ["Motherboard form factor"] : []),
          ...(supported.length === 0 ? ["Cabinet supported motherboard form factors"] : []),
        ],
        suggestedAction: "Verify chassis standoff compatibility with the shop.",
        validatedAt: now,
      },
    ];
  }

  const moboNorm = mobo.formFactor.toLowerCase();
  const matches = supported.some(
    (s) =>
      s === moboNorm ||
      (moboNorm === "micro-atx" && s === "matx") ||
      (moboNorm === "matx" && s === "micro-atx"),
  );

  if (!matches) {
    return [
      {
        ruleId: "MOBO_CABINET_FORM_FACTOR",
        ruleName: "Motherboard & Cabinet Form Factor",
        categoryPair: "motherboard <-> cabinet",
        status: "INCOMPATIBLE",
        severityClass: "HARD_FAILURE",
        componentsInvolved: involved,
        explanation: `${mobo.formFactor} motherboard is unsupported by ${cabinet.modelName} (supports: ${supported.join(", ")}).`,
        technicalValues: { moboFormFactor: mobo.formFactor, supported: supported.join(", ") },
        missingInfo: [],
        suggestedAction: `Select a ${supported.join("/")} motherboard or a cabinet supporting ${mobo.formFactor}.`,
        validatedAt: now,
      },
    ];
  }

  return [
    {
      ruleId: "MOBO_CABINET_FORM_FACTOR",
      ruleName: "Motherboard & Cabinet Form Factor",
      categoryPair: "motherboard <-> cabinet",
      status: "COMPATIBLE",
      severityClass: "ADVISORY",
      componentsInvolved: involved,
      explanation: `Cabinet supports ${mobo.formFactor} motherboard mounting standoffs.`,
      technicalValues: { moboFormFactor: mobo.formFactor },
      missingInfo: [],
      suggestedAction: null,
      validatedAt: now,
    },
  ];
}

export function checkPsuConnectorsAndFit(
  psu: PublicComponentDto | null,
  gpu: PublicComponentDto | null,
  cabinet: PublicComponentDto | null,
  psuReport: PsuPowerRecommendation,
  now: string,
): CompatibilityRuleFinding[] {
  if (!psu) return [];
  const findings: CompatibilityRuleFinding[] = [];

  // 1. PSU Wattage Finding (mirrors dedicated calculator)
  findings.push({
    ruleId: "PSU_WATTAGE_HEADROOM",
    ruleName: "PSU Wattage & Transient Headroom",
    categoryPair: "psu <-> system-load",
    status: psuReport.psuStatus,
    severityClass:
      psuReport.psuStatus === "INCOMPATIBLE"
        ? "HARD_FAILURE"
        : psuReport.missingPowerData.length > 0
          ? "MISSING_DATA"
          : "ADVISORY",
    componentsInvolved: [involve(psu)],
    explanation: psuReport.explanation,
    technicalValues: {
      psuWattage: psu.wattageRating ?? null,
      estimatedLoadWatts: psuReport.estimatedSystemLoadWatts,
      recommendedPsuWatts: psuReport.recommendedPsuWatts,
    },
    missingInfo: psuReport.missingPowerData,
    suggestedAction: psuReport.suggestedAction,
    validatedAt: now,
  });

  // 2. PSU Connectors Check (wattage alone does NOT confirm PSU compatibility!)
  const rawConn = psu.specs?.connectors as Record<string, unknown> | undefined;
  const gpuConn = gpu
    ? parseGpuRequiredConnectors(gpu.specs ?? {})
    : { pin16: 0, pin8: 0, missing: false };
  const involved = gpu ? [involve(psu), involve(gpu)] : [involve(psu)];

  if (!rawConn || typeof rawConn !== "object" || (gpu && gpuConn.missing)) {
    findings.push({
      ruleId: "PSU_CONNECTORS_FIT",
      ruleName: "PSU Power Connectors (CPU/GPU/SATA)",
      categoryPair: "psu <-> gpu/motherboard",
      status: "NEEDS_REVIEW",
      severityClass: "MISSING_DATA",
      componentsInvolved: involved,
      explanation:
        "Wattage alone cannot verify PSU compatibility—PSU connector counts or GPU power connector specifications are missing.",
      technicalValues: {
        required16Pin: psuReport.requiredConnectors.gpu16Pin,
        required8Pin: psuReport.requiredConnectors.gpu8Pin,
        requiredEps8Pin: psuReport.requiredConnectors.cpuEps8Pin,
        requiredSata: psuReport.requiredConnectors.sataPower,
      },
      missingInfo: [
        ...(!rawConn ? ["PSU connector inventory (16-pin / PCIe 8-pin / EPS / SATA)"] : []),
        ...(gpu && gpuConn.missing ? ["GPU required power connectors"] : []),
      ],
      suggestedAction: "Verify PSU native cable count against GPU & motherboard requirements.",
      validatedAt: now,
    });
  } else {
    const psu16 = typeof rawConn.native16Pin === "number" ? rawConn.native16Pin : 0;
    const psu8 = typeof rawConn.pcie8Pin === "number" ? rawConn.pcie8Pin : 0;
    const psuEps = typeof rawConn.eps8Pin === "number" ? rawConn.eps8Pin : 1;
    const psuSata = typeof rawConn.sata === "number" ? rawConn.sata : 0;

    const req16 = psuReport.requiredConnectors.gpu16Pin;
    const req8 = psuReport.requiredConnectors.gpu8Pin;
    const reqEps = psuReport.requiredConnectors.cpuEps8Pin;
    const reqSata = psuReport.requiredConnectors.sataPower;

    const connIssues: string[] = [];
    if (req16 > psu16) {
      connIssues.push(`Requires ${req16}x 16-pin (12VHPWR) cable, PSU has ${psu16} native`);
    }
    if (req8 > psu8) {
      connIssues.push(`Requires ${req8}x 8-pin PCIe power cables, PSU provides ${psu8}`);
    }
    if (reqEps > psuEps) {
      connIssues.push(`Requires ${reqEps}x 8-pin EPS CPU connector(s), PSU has ${psuEps}`);
    }
    if (reqSata > psuSata) {
      connIssues.push(`Requires ${reqSata}x SATA power connector(s), PSU provides ${psuSata}`);
    }

    if (connIssues.length > 0) {
      findings.push({
        ruleId: "PSU_CONNECTORS_FIT",
        ruleName: "PSU Power Connectors (CPU/GPU/SATA)",
        categoryPair: "psu <-> gpu/motherboard",
        status: "INCOMPATIBLE",
        severityClass: "HARD_FAILURE",
        componentsInvolved: involved,
        explanation: connIssues.join("; ") + ".",
        technicalValues: { psu16, req16, psu8, req8, psuEps, reqEps, psuSata, reqSata },
        missingInfo: [],
        suggestedAction:
          "Choose a PSU with matching native PCIe 16-pin / 8-pin and EPS connectors.",
        validatedAt: now,
      });
    } else {
      findings.push({
        ruleId: "PSU_CONNECTORS_FIT",
        ruleName: "PSU Power Connectors (CPU/GPU/SATA)",
        categoryPair: "psu <-> gpu/motherboard",
        status: "COMPATIBLE",
        severityClass: "ADVISORY",
        componentsInvolved: involved,
        explanation: "PSU provides sufficient native PCIe, EPS CPU, and SATA power connectors.",
        technicalValues: { psu16, req16, psu8, req8, psuEps, reqEps, psuSata, reqSata },
        missingInfo: [],
        suggestedAction: null,
        validatedAt: now,
      });
    }
  }

  // 3. PSU Form Factor vs Cabinet
  if (cabinet && psu.formFactor) {
    const supportedPsus = normalizeStrList(cabinet.specs?.supportedPsuFormFactors);
    if (supportedPsus.length > 0 && !supportedPsus.includes(psu.formFactor.toLowerCase())) {
      findings.push({
        ruleId: "PSU_CABINET_FORM_FACTOR",
        ruleName: "PSU & Cabinet Form Factor",
        categoryPair: "psu <-> cabinet",
        status: "INCOMPATIBLE",
        severityClass: "HARD_FAILURE",
        componentsInvolved: [involve(psu), involve(cabinet)],
        explanation: `${psu.formFactor} PSU does not fit inside ${cabinet.modelName} (supports: ${supportedPsus.join(", ")}).`,
        technicalValues: {
          psuFormFactor: psu.formFactor,
          supportedPsuFormFactors: supportedPsus.join(", "),
        },
        missingInfo: [],
        suggestedAction: `Select an ${supportedPsus.join("/")} power supply or an ATX-compatible cabinet.`,
        validatedAt: now,
      });
    }
  }

  return findings;
}

export function checkStorageCompatibility(
  mobo: PublicComponentDto | null,
  storageItems: BuilderSelectedSlotItem[],
  now: string,
): CompatibilityRuleFinding[] {
  if (!mobo || storageItems.length === 0) return [];
  const m2SlotCount = typeof mobo.specs?.m2SlotCount === "number" ? mobo.specs.m2SlotCount : null;
  const sataPorts = typeof mobo.specs?.sataPorts === "number" ? mobo.specs.sataPorts : null;
  const storageMeta = (mobo.specs?.storageSlots ?? {}) as Record<string, unknown>;
  const moboSupportsM2Sata =
    typeof storageMeta.supportsM2Sata === "boolean" ? storageMeta.supportsM2Sata : null;
  const sharedLaneNote =
    typeof storageMeta.sharedLaneNote === "string" ? storageMeta.sharedLaneNote : null;

  let m2Drives = 0;
  let sataDrives = 0;
  let hasM2SataDrive = false;
  let missingDriveMeta = false;

  for (const item of storageItems) {
    const comp = item.component;
    const form = (comp.formFactor ?? "").toLowerCase();
    const iface = String(comp.specs?.interface ?? "").toLowerCase();

    if (!form || !iface) {
      missingDriveMeta = true;
    }

    if (form.includes("m.2") || iface.includes("m.2")) {
      m2Drives += item.quantity;
      if (iface.includes("sata")) {
        hasM2SataDrive = true;
      }
    } else if (
      iface.includes("sata") ||
      form.includes("2.5") ||
      form.includes("3.5") ||
      comp.category.slug === "hdd"
    ) {
      sataDrives += item.quantity;
    } else if (iface.includes("nvme") || iface.includes("pcie")) {
      m2Drives += item.quantity;
    }
  }

  const involved = [involve(mobo), ...storageItems.map((s) => involve(s.component))];

  if (m2SlotCount !== null && m2Drives > m2SlotCount) {
    return [
      {
        ruleId: "STORAGE_MOBO_INTERFACE",
        ruleName: "Storage Slot & Interface Capacity",
        categoryPair: "storage <-> motherboard",
        status: "INCOMPATIBLE",
        severityClass: "HARD_FAILURE",
        componentsInvolved: involved,
        explanation: `Selected configuration uses ${m2Drives} M.2 drive(s), exceeding motherboard's ${m2SlotCount} M.2 slot(s).`,
        technicalValues: { m2Drives, m2SlotCount, sataDrives, sataPorts },
        missingInfo: [],
        suggestedAction: `Reduce M.2 drives to <= ${m2SlotCount} or use 2.5"/3.5" SATA storage.`,
        validatedAt: now,
      },
    ];
  }

  if (sataPorts !== null && sataDrives > sataPorts) {
    return [
      {
        ruleId: "STORAGE_MOBO_INTERFACE",
        ruleName: "Storage Slot & Interface Capacity",
        categoryPair: "storage <-> motherboard",
        status: "INCOMPATIBLE",
        severityClass: "HARD_FAILURE",
        componentsInvolved: involved,
        explanation: `Selected configuration uses ${sataDrives} SATA drive(s), exceeding motherboard's ${sataPorts} SATA port(s).`,
        technicalValues: { sataDrives, sataPorts, m2Drives, m2SlotCount },
        missingInfo: [],
        suggestedAction: `Reduce SATA drive quantity to <= ${sataPorts}.`,
        validatedAt: now,
      },
    ];
  }

  if (hasM2SataDrive && moboSupportsM2Sata === false) {
    return [
      {
        ruleId: "STORAGE_MOBO_INTERFACE",
        ruleName: "M.2 Protocol Compatibility",
        categoryPair: "storage <-> motherboard",
        status: "INCOMPATIBLE",
        severityClass: "HARD_FAILURE",
        componentsInvolved: involved,
        explanation:
          "Selected M.2 SATA drive is incompatible because the motherboard's M.2 slots support NVMe PCIe mode only.",
        technicalValues: { hasM2SataDrive, moboSupportsM2Sata },
        missingInfo: [],
        suggestedAction: 'Switch to an M.2 NVMe PCIe SSD or standard 2.5" SATA SSD.',
        validatedAt: now,
      },
    ];
  }

  if (
    missingDriveMeta ||
    m2SlotCount === null ||
    sataPorts === null ||
    (hasM2SataDrive && moboSupportsM2Sata === null) ||
    sharedLaneNote
  ) {
    return [
      {
        ruleId: "STORAGE_MOBO_INTERFACE",
        ruleName: "Storage Slot & Protocol Verification",
        categoryPair: "storage <-> motherboard",
        status: "NEEDS_REVIEW",
        severityClass: sharedLaneNote ? "ADVISORY" : "MISSING_DATA",
        componentsInvolved: involved,
        explanation: sharedLaneNote
          ? `Storage lane sharing note: ${sharedLaneNote}. Confirm slot allocation with your shop.`
          : "Storage protocol (NVMe vs M.2 SATA) or motherboard slot count requires manual review.",
        technicalValues: { m2Drives, m2SlotCount, sataDrives, sataPorts },
        missingInfo: [
          ...(missingDriveMeta ? ["Drive interface/form factor"] : []),
          ...(m2SlotCount === null ? ["Motherboard M.2 slot count"] : []),
          ...(sataPorts === null ? ["Motherboard SATA port count"] : []),
          ...(hasM2SataDrive && moboSupportsM2Sata === null
            ? ["Motherboard M.2 SATA protocol support"]
            : []),
        ],
        suggestedAction: "Verify M.2 key/protocol and lane-sharing rules before installation.",
        validatedAt: now,
      },
    ];
  }

  return [
    {
      ruleId: "STORAGE_MOBO_INTERFACE",
      ruleName: "Storage Slot & Interface Capacity",
      categoryPair: "storage <-> motherboard",
      status: "COMPATIBLE",
      severityClass: "ADVISORY",
      componentsInvolved: involved,
      explanation: `${m2Drives} M.2 (${m2SlotCount} slots) and ${sataDrives} SATA (${sataPorts} ports) fit motherboard storage capacity.`,
      technicalValues: { m2Drives, m2SlotCount, sataDrives, sataPorts },
      missingInfo: [],
      suggestedAction: null,
      validatedAt: now,
    },
  ];
}

export function checkPeripheralsAndSystem(
  cpu: PublicComponentDto | null,
  gpu: PublicComponentDto | null,
  monitors: BuilderSelectedSlotItem[],
  ups: PublicComponentDto | null,
  psuReport: PsuPowerRecommendation,
  now: string,
): CompatibilityRuleFinding[] {
  const findings: CompatibilityRuleFinding[] = [];

  if (cpu && !gpu) {
    if (cpu.hasIgpu === false) {
      findings.push({
        ruleId: "DISPLAY_OUTPUT_CHECK",
        ruleName: "Video Output Readiness",
        categoryPair: "processor <-> gpu",
        status: "INCOMPATIBLE",
        severityClass: "HARD_FAILURE",
        componentsInvolved: [involve(cpu)],
        explanation: `${cpu.brand} ${cpu.modelName} has no integrated graphics; without a dedicated GPU this system cannot output video to a monitor.`,
        technicalValues: { hasIgpu: false, gpuSelected: false },
        missingInfo: [],
        suggestedAction:
          "Add a dedicated Graphics Card (GPU) or select a processor with integrated graphics.",
        validatedAt: now,
      });
    } else if (cpu.hasIgpu === null) {
      findings.push({
        ruleId: "DISPLAY_OUTPUT_CHECK",
        ruleName: "Video Output Readiness",
        categoryPair: "processor <-> gpu",
        status: "NEEDS_REVIEW",
        severityClass: "MISSING_DATA",
        componentsInvolved: [involve(cpu)],
        explanation:
          "Integrated graphics availability on this CPU is undocumented; verify whether a discrete GPU is required.",
        technicalValues: { hasIgpu: null },
        missingInfo: ["CPU integrated graphics status"],
        suggestedAction: "Confirm display output capability with your selected shop.",
        validatedAt: now,
      });
    }
  }

  for (const mItem of monitors) {
    const mon = mItem.component;
    const hz = typeof mon.specs?.refreshRateHz === "number" ? mon.specs.refreshRateHz : null;
    const res = typeof mon.specs?.resolution === "string" ? mon.specs.resolution : null;
    if (hz !== null && hz >= 144 && !gpu) {
      findings.push({
        ruleId: "MONITOR_GPU_SUITABILITY",
        ruleName: "Monitor Refresh & GPU Suitability",
        categoryPair: "monitor <-> gpu",
        status: "NEEDS_REVIEW",
        severityClass: "ADVISORY",
        componentsInvolved: [involve(mon)],
        explanation: `High-refresh ${hz}Hz${res ? ` (${res})` : ""} monitor selected without a discrete GPU; integrated graphics may limit high-refresh gaming.`,
        technicalValues: { refreshRateHz: hz, resolution: res },
        missingInfo: [],
        suggestedAction: "Consider adding a discrete GPU to drive high refresh rates cleanly.",
        validatedAt: now,
      });
    }
  }

  if (ups) {
    const outWatts = typeof ups.specs?.outputWatts === "number" ? ups.specs.outputWatts : null;
    if (outWatts === null) {
      findings.push({
        ruleId: "UPS_CAPACITY_CHECK",
        ruleName: "UPS Power Backup Capacity",
        categoryPair: "ups <-> system-load",
        status: "NEEDS_REVIEW",
        severityClass: "MISSING_DATA",
        componentsInvolved: [involve(ups)],
        explanation: "Selected UPS lacks documented active Watt output capacity.",
        technicalValues: { estimatedLoadWatts: psuReport.estimatedSystemLoadWatts },
        missingInfo: ["UPS continuous output rating (W)"],
        suggestedAction: "Confirm UPS output wattage exceeds peak system load plus monitor draw.",
        validatedAt: now,
      });
    } else if (
      psuReport.estimatedSystemLoadWatts > 0 &&
      outWatts < psuReport.estimatedSystemLoadWatts
    ) {
      findings.push({
        ruleId: "UPS_CAPACITY_CHECK",
        ruleName: "UPS Power Backup Capacity",
        categoryPair: "ups <-> system-load",
        status: "NEEDS_REVIEW",
        severityClass: "ADVISORY",
        componentsInvolved: [involve(ups)],
        explanation: `UPS output (${outWatts}W) is lower than estimated peak system load (${psuReport.estimatedSystemLoadWatts}W), which may trigger overload alarms under heavy load.`,
        technicalValues: {
          upsOutputWatts: outWatts,
          estimatedLoadWatts: psuReport.estimatedSystemLoadWatts,
        },
        missingInfo: [],
        suggestedAction: `Upgrade to a UPS rated above ${psuReport.estimatedSystemLoadWatts + 100}W to cover PC + monitor.`,
        validatedAt: now,
      });
    } else {
      findings.push({
        ruleId: "UPS_CAPACITY_CHECK",
        ruleName: "UPS Power Backup Capacity",
        categoryPair: "ups <-> system-load",
        status: "COMPATIBLE",
        severityClass: "ADVISORY",
        componentsInvolved: [involve(ups)],
        explanation: `UPS continuous capacity (${outWatts}W) exceeds estimated PC load (${psuReport.estimatedSystemLoadWatts}W).`,
        technicalValues: {
          upsOutputWatts: outWatts,
          estimatedLoadWatts: psuReport.estimatedSystemLoadWatts,
        },
        missingInfo: [],
        suggestedAction: null,
        validatedAt: now,
      });
    }
  }

  return findings;
}
