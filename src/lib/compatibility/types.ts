import type { CoreProgressSummary, PcBuildPurpose } from "@/lib/builder/selection-rules";
import type { PublicComponentDto } from "@/services/catalogue.service";
import type { CompatibilityStatus } from "@/types/database.types";

export const COMPATIBILITY_ENGINE_VERSION = "21.1.0";

export type RuleOutcome = "COMPATIBLE" | "INCOMPATIBLE" | "NEEDS_REVIEW";

export type RuleSeverityClass = "HARD_FAILURE" | "ADVISORY" | "MISSING_DATA";

export interface ComponentInvolvement {
  id: string;
  label: string;
  categorySlug: string;
}

export interface CompatibilityRuleFinding {
  ruleId: string;
  ruleName: string;
  categoryPair: string;
  status: RuleOutcome;
  severityClass: RuleSeverityClass;
  componentsInvolved: ComponentInvolvement[];
  explanation: string;
  technicalValues: Record<string, string | number | boolean | null>;
  missingInfo: string[];
  suggestedAction: string | null;
  validatedAt: string;
}

export interface PsuPowerBreakdown {
  cpuWatts: number;
  gpuWatts: number;
  motherboardMemoryWatts: number;
  storageWatts: number;
  coolingAndFansWatts: number;
  peripheralsExpansionWatts: number;
  transientSpikeHeadroomWatts: number;
  headroomMultiplier: number;
}

export interface RequiredPowerConnectors {
  motherboard24Pin: number;
  cpuEps8Pin: number;
  gpu16Pin: number;
  gpu8Pin: number;
  sataPower: number;
}

export interface PsuPowerRecommendation {
  estimatedSystemLoadWatts: number;
  recommendedPsuWatts: number;
  breakdown: PsuPowerBreakdown;
  requiredConnectors: RequiredPowerConnectors;
  psuStatus: RuleOutcome;
  missingPowerData: string[];
  explanation: string;
  suggestedAction: string | null;
  isEstimatedNotice: string;
}

export interface BuilderSelectedSlotItem {
  component: PublicComponentDto;
  quantity: number;
}

export type BuilderVisualState =
  | "COMPATIBLE"
  | "COMPATIBLE_WITH_WARNINGS"
  | "INCOMPATIBLE"
  | "INCOMPLETE_SPECS"
  | "MISSING_COMPONENTS";

export interface CompatibilityEngineReport {
  engineVersion: string;
  validatedAt: string;
  overallOutcome: RuleOutcome;
  visualState: BuilderVisualState;
  dbStatus: CompatibilityStatus;
  findings: CompatibilityRuleFinding[];
  compatibleFindings: CompatibilityRuleFinding[];
  incompatibleFindings: CompatibilityRuleFinding[];
  needsReviewFindings: CompatibilityRuleFinding[];
  psuReport: PsuPowerRecommendation;
  errors: string[];
  warnings: string[];
  missingSpecGaps: string[];
  estimatedLoadWatts: number;
  recommendedPsuWatts: number;
  progress: CoreProgressSummary;
  purposeEvaluated: PcBuildPurpose | null;
}

export interface CompatibilityEngineConfig {
  headroomMultiplier?: number;
  gpuSpikeAllowanceRatio?: number;
}
