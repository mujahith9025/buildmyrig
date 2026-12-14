import { z } from "zod";
import {
  assertNoCommercialFields,
  componentUpsertSchema,
  SEEDED_CATEGORY_SLUGS,
  validateSpecsForCategory,
  assessCompatibilityReadiness,
} from "@/lib/validation/catalogue";

export const bulkImportItemSchema = componentUpsertSchema
  .omit({ categoryId: true })
  .extend({
    categorySlug: z.enum(SEEDED_CATEGORY_SLUGS),
  })
  .strip();

export const bulkImportPayloadSchema = z
  .object({
    onDuplicate: z.enum(["SKIP", "UPDATE"]).default("SKIP"),
    items: z.array(bulkImportItemSchema).min(1, "Provide at least 1 component.").max(400),
  })
  .strip();

export type BulkImportComponentItem = z.infer<typeof bulkImportItemSchema>;
export type BulkImportPayloadInput = z.infer<typeof bulkImportPayloadSchema>;

export interface BulkImportValidationOutcome {
  item: BulkImportComponentItem;
  validatedSpecs: Record<string, unknown>;
  ready: boolean;
  missingAttributes: string[];
}

export function validateBulkComponentEntry(
  item: BulkImportComponentItem,
): BulkImportValidationOutcome {
  assertNoCommercialFields(item);
  const validatedSpecs = validateSpecsForCategory(item.categorySlug, item.specs ?? {});
  const readiness = assessCompatibilityReadiness(item.categorySlug, item, validatedSpecs);
  return {
    item,
    validatedSpecs,
    ready: readiness.ready,
    missingAttributes: readiness.missingAttributes,
  };
}
