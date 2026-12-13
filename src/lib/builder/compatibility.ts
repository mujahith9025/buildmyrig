import {
  evaluateHardwareCompatibility,
  type BuilderSelectedSlotItem,
  type BuilderVisualState,
  type CompatibilityEngineReport,
  type CompatibilityRuleFinding,
  type PsuPowerRecommendation,
  type RuleOutcome,
  COMPATIBILITY_ENGINE_VERSION,
} from "@/lib/compatibility";
import type { PcBuildPurpose } from "@/lib/builder/selection-rules";

export type {
  BuilderSelectedSlotItem,
  BuilderVisualState,
  CompatibilityRuleFinding,
  PsuPowerRecommendation,
  RuleOutcome,
};
export { COMPATIBILITY_ENGINE_VERSION };

export type BuilderCompatibilityEvaluation = CompatibilityEngineReport;

/**
 * Evaluates current hardware compatibility, power headroom, shop-readiness specs,
 * and purpose advisories using the versioned Phase 21 compatibility engine.
 */
export function evaluateBuilderConfiguration(
  items: BuilderSelectedSlotItem[],
  purpose?: PcBuildPurpose | null,
): BuilderCompatibilityEvaluation {
  return evaluateHardwareCompatibility(items, purpose);
}
