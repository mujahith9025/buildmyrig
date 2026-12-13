import { z } from "zod";
import { PC_BUILD_PURPOSES } from "@/lib/builder/selection-rules";
import { uuidSchema } from "@/lib/validation/common";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";

export const compareComponentsQuerySchema = z
  .object({
    ids: z
      .array(uuidSchema)
      .min(2, "Select at least 2 components of the same category to compare.")
      .max(4, "You can compare up to 4 components side by side."),
    shop: z.string().trim().max(120).optional(),
    buildId: uuidSchema.optional(),
  })
  .strip();

export const compareBuildsRequestSchema = z
  .object({
    buildIds: z
      .array(uuidSchema)
      .min(2, "Select at least 2 saved builds to compare.")
      .max(4, "You can compare up to 4 saved builds at once."),
  })
  .strip();

export const saveComparisonSchema = z
  .object({
    comparisonType: z.enum(["COMPONENTS", "BUILDS"]),
    title: z.string().trim().min(2, "Provide a comparison title.").max(140),
    categorySlug: z.string().trim().max(64).optional().nullable(),
    itemIds: z
      .array(uuidSchema)
      .min(2, "At least 2 IDs are required.")
      .max(4, "Maximum 4 items per saved comparison."),
    shopSlug: z.string().trim().max(120).optional().nullable(),
  })
  .strip();

export const recommendationSlotItemSchema = z
  .object({
    componentId: uuidSchema,
    quantity: z.coerce.number().int().min(1).max(16).default(1),
  })
  .strip();

export const recommendationsRequestSchema = z
  .object({
    buildId: uuidSchema.optional().nullable(),
    purpose: z.enum(PC_BUILD_PURPOSES).optional().nullable(),
    shopSlug: z.string().trim().max(120).optional().nullable(),
    items: z.array(recommendationSlotItemSchema).max(30).default([]),
  })
  .strip();

export const alternativesRequestSchema = z
  .object({
    componentId: uuidSchema,
    purpose: z.enum(PC_BUILD_PURPOSES).optional().nullable(),
    shopSlug: z.string().trim().max(120).optional().nullable(),
    buildItems: z.array(recommendationSlotItemSchema).max(30).default([]),
    limit: z.coerce.number().int().min(1).max(12).default(6),
  })
  .strip();

export const recommendationDecisionSchema = z
  .object({
    buildId: uuidSchema.optional().nullable(),
    recommendationKey: z.string().trim().min(3).max(160),
    ruleCode: z.string().trim().min(2).max(80),
    suggestedComponentId: uuidSchema.optional().nullable(),
    decision: z.enum(["ACCEPTED", "REJECTED"]),
  })
  .strip();

export function sanitizeAndAssertComparisonInput<T>(payload: T): T {
  return assertCustomerPricePrivacy(payload);
}

export type CompareComponentsQuery = z.infer<typeof compareComponentsQuerySchema>;
export type CompareBuildsRequest = z.infer<typeof compareBuildsRequestSchema>;
export type SaveComparisonInput = z.infer<typeof saveComparisonSchema>;
export type RecommendationsRequestInput = z.infer<typeof recommendationsRequestSchema>;
export type AlternativesRequestInput = z.infer<typeof alternativesRequestSchema>;
export type RecommendationDecisionInput = z.infer<typeof recommendationDecisionSchema>;
