import { z } from "zod";
import { emailFieldSchema, phoneFieldSchema } from "@/lib/validation/auth";
import type { RuleOutcome } from "@/lib/compatibility/types";

export const EXPECTED_PURCHASE_TIMEFRAMES = [
  "IMMEDIATE_THIS_WEEK",
  "WITHIN_2_WEEKS",
  "THIS_MONTH",
  "1_TO_3_MONTHS",
  "JUST_EXPLORING",
] as const;

export type PurchaseTimeframe = (typeof EXPECTED_PURCHASE_TIMEFRAMES)[number];

export const PURCHASE_TIMEFRAME_LABELS: Record<PurchaseTimeframe, string> = {
  IMMEDIATE_THIS_WEEK: "Immediately (This Week)",
  WITHIN_2_WEEKS: "Within 2 Weeks",
  THIS_MONTH: "Within This Month",
  "1_TO_3_MONTHS": "1 to 3 Months",
  JUST_EXPLORING: "Just Researching / Comparing Options",
};

export const BUILD_SUBMISSION_READINESS_STATUSES = [
  "DRAFT",
  "INCOMPLETE_CONFIGURATION",
  "COMPATIBILITY_ISSUES_FOUND",
  "MANUAL_REVIEW_REQUIRED",
  "READY_FOR_ENQUIRY",
] as const;

export type BuildSubmissionReadinessStatus = (typeof BUILD_SUBMISSION_READINESS_STATUSES)[number];

export const BUILD_READINESS_META: Record<
  BuildSubmissionReadinessStatus,
  { label: string; description: string; badgeVariant: "success" | "warning" | "error" | "neutral" }
> = {
  DRAFT: {
    label: "Draft",
    description: "No components are currently selected in this configuration.",
    badgeVariant: "neutral",
  },
  INCOMPLETE_CONFIGURATION: {
    label: "Incomplete Configuration",
    description: "Select all required core hardware categories before preparing for enquiry.",
    badgeVariant: "warning",
  },
  COMPATIBILITY_ISSUES_FOUND: {
    label: "Compatibility Issues Found",
    description:
      "Resolve blocking hardware conflicts, unavailable shop items, shop status issues, or missing contact details before proceeding.",
    badgeVariant: "error",
  },
  MANUAL_REVIEW_REQUIRED: {
    label: "Manual Review Required",
    description:
      "All core components fit, with pending advisories or undocumented catalogue specifications for the shop technician to confirm.",
    badgeVariant: "warning",
  },
  READY_FOR_ENQUIRY: {
    label: "Ready for Enquiry",
    description:
      "All required parts, shop stock checks, hardware compatibility rules, and contact fields are verified.",
    badgeVariant: "success",
  },
};

function optionalTrimmedText(maxLen: number) {
  return z
    .string()
    .trim()
    .max(maxLen, `Must be ${maxLen} characters or fewer.`)
    .transform((v) => (v.length > 0 ? v.replace(/[<>]/g, "") : null))
    .nullable()
    .optional();
}

export const contactOverrideSchema = z
  .object({
    fullName: z.string().trim().min(2, "Contact name must be at least 2 characters.").max(120),
    phone: phoneFieldSchema,
    email: emailFieldSchema,
    city: optionalTrimmedText(100),
    pincode: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "Enter a valid 6-digit Indian PIN code.")
      .nullable()
      .optional()
      .or(z.literal("").transform(() => null)),
  })
  .strip();

export const customerRequirementsSchema = z
  .object({
    intendedUsage: optionalTrimmedText(300),
    gamingRequirements: optionalTrimmedText(400),
    preferredSoftware: optionalTrimmedText(400),
    workloadRequirements: optionalTrimmedText(400),
    targetPerformance: optionalTrimmedText(300),
    monitorPreferences: optionalTrimmedText(240),
    specialRequirements: optionalTrimmedText(400),
    additionalNotes: optionalTrimmedText(600),
    expectedPurchaseTimeframe: z.enum(EXPECTED_PURCHASE_TIMEFRAMES).nullable().optional(),
    contactOverride: contactOverrideSchema.nullable().optional(),
  })
  .strip();

export type BuildCustomerRequirements = z.infer<typeof customerRequirementsSchema>;

export const prepareBuildSummaryRequestSchema = z
  .object({
    requirements: customerRequirementsSchema.default({}),
    prepareSnapshot: z.boolean().default(false),
    acknowledgeManualReview: z.boolean().default(false),
    expectedVersion: z.coerce.number().int().positive().nullable().optional(),
  })
  .strip();

export type PrepareBuildSummaryRequestInput = z.infer<typeof prepareBuildSummaryRequestSchema>;

export interface ValidationIssueItem {
  code: string;
  title: string;
  message: string;
  category?: string | null;
}

export interface PreparedEnquirySnapshot {
  snapshotVersion: "22.1.0";
  preparedAt: string;
  buildId: string;
  buildVersion: number;
  customerId: string;
  buildName: string;
  purpose: string | null;
  shop: {
    id: string;
    slug: string;
    name: string;
    city: string;
    state: string;
    addressLine1: string;
    contactPhone: string;
    whatsappNumber: string | null;
  };
  customerContact: {
    fullName: string;
    phone: string;
    email: string;
    city: string | null;
    pincode: string | null;
  };
  items: Array<{
    categoryId: string;
    categorySlug: string;
    categoryName: string;
    componentId: string | null;
    skuCode: string;
    brand: string;
    modelName: string;
    quantity: number;
    specs: Record<string, unknown>;
    availabilityAtPreparation: string;
    primaryImageUrl: string | null;
  }>;
  compatibility: {
    overallOutcome: RuleOutcome;
    engineVersion: string;
    findingsCount: number;
    needsReviewCount: number;
    incompatibleCount: number;
    missingSpecGaps: string[];
  };
  psuRecommendation: {
    estimatedSystemLoadWatts: number;
    recommendedPsuWatts: number;
    psuStatus: RuleOutcome;
  };
  requirements: BuildCustomerRequirements;
  readinessStatus: BuildSubmissionReadinessStatus;
}
