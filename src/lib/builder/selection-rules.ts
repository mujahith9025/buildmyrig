import type { CategoryDto } from "@/services/category.service";
import type { BuildWorkflowStatus } from "@/types/database.types";

export const BUILD_WORKFLOW_STATUS_LABELS: Record<BuildWorkflowStatus, string> = {
  DRAFT: "Draft",
  INCOMPLETE: "Incomplete",
  NEEDS_COMPATIBILITY_REVIEW: "Ready for Compatibility Review",
  INCOMPATIBLE: "Compatibility Issues Found",
  READY_FOR_ENQUIRY: "Ready for Enquiry",
};

/**
 * Determines authoritative customer-facing build status from actual compatibility & stock checks.
 * Never marks a build `READY_FOR_ENQUIRY` simply because it was saved.
 */
export function resolveBuildWorkflowStatus(params: {
  itemCount: number;
  isCoreComplete: boolean;
  visualState:
    | "COMPATIBLE"
    | "COMPATIBLE_WITH_WARNINGS"
    | "INCOMPATIBLE"
    | "INCOMPLETE_SPECS"
    | "MISSING_COMPONENTS";
  hasUnavailableItems?: boolean;
}): BuildWorkflowStatus {
  if (params.itemCount === 0) {
    return "DRAFT";
  }
  if (params.visualState === "INCOMPATIBLE" || params.hasUnavailableItems) {
    return "INCOMPATIBLE";
  }
  if (!params.isCoreComplete) {
    return "INCOMPLETE";
  }
  if (
    params.visualState === "INCOMPLETE_SPECS" ||
    params.visualState === "COMPATIBLE_WITH_WARNINGS"
  ) {
    return "NEEDS_COMPATIBILITY_REVIEW";
  }
  return "READY_FOR_ENQUIRY";
}

export const PC_BUILD_PURPOSES = [
  "GAMING",
  "OFFICE_PRODUCTIVITY",
  "PROGRAMMING_DEV",
  "VIDEO_EDITING",
  "RENDERING_3D",
  "STREAMING",
  "GENERAL_USE",
  "OTHER",
] as const;

export type PcBuildPurpose = (typeof PC_BUILD_PURPOSES)[number];

export const PC_BUILD_PURPOSE_LABELS: Record<PcBuildPurpose, string> = {
  GAMING: "Gaming",
  OFFICE_PRODUCTIVITY: "Office & Productivity",
  PROGRAMMING_DEV: "Programming & Dev",
  VIDEO_EDITING: "Video Editing",
  RENDERING_3D: "3D Rendering",
  STREAMING: "Streaming",
  GENERAL_USE: "General Use",
  OTHER: "Other",
};

/**
 * Core workstation & desktop hardware categories shown prominently in the primary builder slots.
 */
export const CORE_BUILDER_CATEGORY_SLUGS = new Set([
  "processor",
  "motherboard",
  "ram",
  "gpu",
  "ssd",
  "hdd",
  "psu",
  "cabinet",
  "cpu-cooler",
]);

/**
 * Multi-item defaults when category rows have conservative legacy caps.
 */
const MULTI_ITEM_CATEGORY_CAPS: Record<string, number> = {
  ram: 4,
  ssd: 6,
  hdd: 6,
  "case-fans": 10,
  monitor: 4,
  accessories: 10,
};

export interface EffectiveCategoryRules {
  slug: string;
  name: string;
  isCoreSlot: boolean;
  isRequiredSlot: boolean;
  allowMultiple: boolean;
  maxQuantity: number;
}

/**
 * Evaluates configurable business rules for a catalogue category row.
 * Storage is satisfied cleanly by selecting either SSD or HDD (managed by `getMissingCoreRequirements`).
 */
export function resolveCategoryBuilderRules(
  category: Pick<
    CategoryDto,
    "slug" | "name" | "is_required_in_build" | "allow_multiple" | "max_quantity"
  >,
): EffectiveCategoryRules {
  const defaultCap = MULTI_ITEM_CATEGORY_CAPS[category.slug];
  const allowMultiple = category.allow_multiple || Boolean(defaultCap);
  const maxQuantity = allowMultiple ? Math.max(category.max_quantity ?? 1, defaultCap ?? 2) : 1;

  const baseRequiredSlugs = new Set(["processor", "motherboard", "ram", "psu", "cabinet"]);
  const isRequiredSlot = category.is_required_in_build || baseRequiredSlugs.has(category.slug);

  return {
    slug: category.slug,
    name: category.name,
    isCoreSlot: CORE_BUILDER_CATEGORY_SLUGS.has(category.slug),
    isRequiredSlot,
    allowMultiple,
    maxQuantity,
  };
}

export interface CoreProgressSummary {
  totalCoreSteps: number;
  completedCoreSteps: number;
  optionalCategoriesSelected: number;
  missingRequiredLabels: string[];
  isCoreComplete: boolean;
}

/**
 * Computes required vs optional builder completion progress:
 * Core required steps (6): Processor, Motherboard, RAM, Storage (SSD or HDD), Power Supply, Cabinet.
 */
export function computeBuilderProgress(selectedCategorySlugs: string[]): CoreProgressSummary {
  const selectedSet = new Set(selectedCategorySlugs);
  const requiredChecks: Array<{ key: string; label: string; satisfied: boolean }> = [
    { key: "processor", label: "Processor", satisfied: selectedSet.has("processor") },
    { key: "motherboard", label: "Motherboard", satisfied: selectedSet.has("motherboard") },
    { key: "ram", label: "RAM", satisfied: selectedSet.has("ram") },
    {
      key: "storage",
      label: "Storage (SSD or HDD)",
      satisfied: selectedSet.has("ssd") || selectedSet.has("hdd"),
    },
    { key: "psu", label: "Power Supply", satisfied: selectedSet.has("psu") },
    { key: "cabinet", label: "Cabinet", satisfied: selectedSet.has("cabinet") },
  ];

  const completedCoreSteps = requiredChecks.filter((c) => c.satisfied).length;
  const missingRequiredLabels = requiredChecks.filter((c) => !c.satisfied).map((c) => c.label);

  const coreSlugsUsedForRequired = new Set([
    "processor",
    "motherboard",
    "ram",
    "ssd",
    "hdd",
    "psu",
    "cabinet",
  ]);
  const optionalCategoriesSelected = Array.from(selectedSet).filter(
    (slug) => !coreSlugsUsedForRequired.has(slug),
  ).length;

  return {
    totalCoreSteps: requiredChecks.length,
    completedCoreSteps,
    optionalCategoriesSelected,
    missingRequiredLabels,
    isCoreComplete: missingRequiredLabels.length === 0,
  };
}
