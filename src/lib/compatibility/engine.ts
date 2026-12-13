import { computeBuilderProgress, type PcBuildPurpose } from "@/lib/builder/selection-rules";
import { calculatePsuRequirements } from "@/lib/compatibility/psu-calculator";
import {
  checkCoolerCompatibility,
  checkCpuAndMotherboard,
  checkGpuAndCabinetAndMobo,
  checkMotherboardAndCabinet,
  checkPeripheralsAndSystem,
  checkPsuConnectorsAndFit,
  checkRamAndMotherboard,
  checkStorageCompatibility,
} from "@/lib/compatibility/rules";
import {
  COMPATIBILITY_ENGINE_VERSION,
  type BuilderSelectedSlotItem,
  type BuilderVisualState,
  type CompatibilityEngineConfig,
  type CompatibilityEngineReport,
  type CompatibilityRuleFinding,
  type RuleOutcome,
} from "@/lib/compatibility/types";
import type { CompatibilityStatus } from "@/types/database.types";

/**
 * Central deterministic, versioned hardware compatibility & PSU calculation engine.
 * Evaluates typed component specs without relying on UI state or AI guesses.
 */
export function evaluateHardwareCompatibility(
  items: BuilderSelectedSlotItem[],
  purpose?: PcBuildPurpose | null,
  config: CompatibilityEngineConfig = {},
): CompatibilityEngineReport {
  const validatedAt = new Date().toISOString();
  const progress = computeBuilderProgress(items.map((i) => i.component.category.slug));

  const bySlug = new Map<string, BuilderSelectedSlotItem[]>();
  for (const item of items) {
    const slug = item.component.category.slug;
    const arr = bySlug.get(slug) ?? [];
    arr.push(item);
    bySlug.set(slug, arr);
  }

  const cpu = bySlug.get("processor")?.[0]?.component ?? null;
  const mobo = bySlug.get("motherboard")?.[0]?.component ?? null;
  const rams = bySlug.get("ram") ?? [];
  const gpu = bySlug.get("gpu")?.[0]?.component ?? null;
  const psu = bySlug.get("psu")?.[0]?.component ?? null;
  const cabinet = bySlug.get("cabinet")?.[0]?.component ?? null;
  const cooler = bySlug.get("cpu-cooler")?.[0]?.component ?? null;
  const storageItems = [...(bySlug.get("ssd") ?? []), ...(bySlug.get("hdd") ?? [])];
  const monitors = bySlug.get("monitor") ?? [];
  const ups = bySlug.get("ups")?.[0]?.component ?? null;

  const psuReport = calculatePsuRequirements(items, config);

  const findings: CompatibilityRuleFinding[] = [
    ...checkCpuAndMotherboard(cpu, mobo, validatedAt),
    ...checkRamAndMotherboard(cpu, mobo, rams, validatedAt),
    ...checkGpuAndCabinetAndMobo(gpu, cabinet, mobo, validatedAt),
    ...checkCoolerCompatibility(cooler, cpu, cabinet, validatedAt),
    ...checkMotherboardAndCabinet(mobo, cabinet, validatedAt),
    ...checkStorageCompatibility(mobo, storageItems, validatedAt),
    ...checkPsuConnectorsAndFit(psu, gpu, cabinet, psuReport, validatedAt),
    ...checkPeripheralsAndSystem(cpu, gpu, monitors, ups, psuReport, validatedAt),
  ];

  // Purpose-specific advisories (separate from hardware hard conflicts)
  if (
    cpu &&
    !gpu &&
    cpu.hasIgpu !== false &&
    (purpose === "GAMING" ||
      purpose === "VIDEO_EDITING" ||
      purpose === "RENDERING_3D" ||
      purpose === "STREAMING")
  ) {
    findings.push({
      ruleId: "PURPOSE_GPU_ADVISORY",
      ruleName: "Workload GPU Advisory",
      categoryPair: "purpose <-> gpu",
      status: "NEEDS_REVIEW",
      severityClass: "ADVISORY",
      componentsInvolved: [
        { id: cpu.id, label: `${cpu.brand} ${cpu.modelName}`, categorySlug: "processor" },
      ],
      explanation:
        "Selected PC workload benefits substantially from a dedicated Graphics Card (GPU); integrated graphics alone will limit frame rates and GPU rendering.",
      technicalValues: { purpose, hasIgpu: cpu.hasIgpu ?? null },
      missingInfo: [],
      suggestedAction: "Consider adding a discrete GPU suited to your workload.",
      validatedAt,
    });
  }

  if (cpu && !cooler && cpu.specs?.includesStockCooler === false) {
    findings.push({
      ruleId: "CPU_STOCK_COOLER_CHECK",
      ruleName: "CPU Cooling Requirement",
      categoryPair: "processor <-> cpu-cooler",
      status: "NEEDS_REVIEW",
      severityClass: "ADVISORY",
      componentsInvolved: [
        { id: cpu.id, label: `${cpu.brand} ${cpu.modelName}`, categorySlug: "processor" },
      ],
      explanation: `${cpu.brand} ${cpu.modelName} does not include a stock retail cooler.`,
      technicalValues: { includesStockCooler: false },
      missingInfo: [],
      suggestedAction: "Select a compatible Air or AIO Liquid CPU Cooler.",
      validatedAt,
    });
  }

  // Missing component spec readiness audit across all selected parts
  const missingSpecGaps: string[] = [];
  for (const { component } of items) {
    if (!component.compatibilityReadiness.ready) {
      for (const attr of component.compatibilityReadiness.missingAttributes) {
        missingSpecGaps.push(`${component.brand} ${component.modelName}: ${attr}`);
      }
    }
  }

  const incompatibleFindings = findings.filter((f) => f.status === "INCOMPATIBLE");
  const needsReviewFindings = findings.filter((f) => f.status === "NEEDS_REVIEW");
  const compatibleFindings = findings.filter((f) => f.status === "COMPATIBLE");

  const errors = incompatibleFindings.map((f) => f.explanation);
  const warnings = needsReviewFindings.map((f) => f.explanation);
  if (
    missingSpecGaps.length > 0 &&
    needsReviewFindings.every((f) => f.severityClass !== "MISSING_DATA")
  ) {
    warnings.push(
      `Incomplete technical attributes (${missingSpecGaps.slice(0, 3).join(", ")}) require shop review.`,
    );
  }

  let visualState: BuilderVisualState;
  let overallOutcome: RuleOutcome;
  let dbStatus: CompatibilityStatus;

  if (incompatibleFindings.length > 0) {
    visualState = "INCOMPATIBLE";
    overallOutcome = "INCOMPATIBLE";
    dbStatus = "INCOMPATIBLE";
  } else if (!progress.isCoreComplete) {
    visualState = "MISSING_COMPONENTS";
    overallOutcome = "NEEDS_REVIEW";
    dbStatus = warnings.length > 0 ? "COMPATIBLE_WITH_WARNINGS" : "COMPATIBLE";
  } else if (
    missingSpecGaps.length > 0 ||
    needsReviewFindings.some((f) => f.severityClass === "MISSING_DATA")
  ) {
    visualState = "INCOMPLETE_SPECS";
    overallOutcome = "NEEDS_REVIEW";
    dbStatus = "COMPATIBLE_WITH_WARNINGS";
  } else if (needsReviewFindings.length > 0) {
    visualState = "COMPATIBLE_WITH_WARNINGS";
    overallOutcome = "NEEDS_REVIEW";
    dbStatus = "COMPATIBLE_WITH_WARNINGS";
  } else {
    visualState = "COMPATIBLE";
    overallOutcome = "COMPATIBLE";
    dbStatus = "COMPATIBLE";
  }

  return {
    engineVersion: COMPATIBILITY_ENGINE_VERSION,
    validatedAt,
    overallOutcome,
    visualState,
    dbStatus,
    findings,
    compatibleFindings,
    incompatibleFindings,
    needsReviewFindings,
    psuReport,
    errors,
    warnings,
    missingSpecGaps,
    estimatedLoadWatts: psuReport.estimatedSystemLoadWatts,
    recommendedPsuWatts: psuReport.recommendedPsuWatts,
    progress,
    purposeEvaluated: purpose ?? null,
  };
}
