import { z } from "zod";
import { AppError } from "@/lib/api/errors";
import { PC_BUILD_PURPOSES } from "@/lib/builder/selection-rules";
import { uuidSchema } from "@/lib/validation/common";
import { publicShopSlugSchema } from "@/lib/validation/shop";

const RESTRICTED_CLIENT_IDENTITY_KEYS = new Set([
  "customerId",
  "customer_id",
  "userId",
  "user_id",
  "ownerId",
  "owner_id",
  "version",
  "workflowStatus",
  "workflow_status",
  "compatibilityStatus",
  "compatibility_status",
]);

/**
 * Prevents browsers from spoofing build ownership, version counters, or computed compatibility statuses.
 */
export function assertNoClientBuildSpoofFields(payload: unknown): void {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return;
  }
  for (const key of Object.keys(payload as Record<string, unknown>)) {
    if (RESTRICTED_CLIENT_IDENTITY_KEYS.has(key)) {
      throw new AppError(
        "FORBIDDEN",
        `Protected field '${key}' is derived server-side and cannot be supplied by the client.`,
        403,
      );
    }
  }
}

export const renameBuildRequestSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Build name must be at least 2 characters.")
      .max(140, "Build name must be 140 characters or fewer."),
  })
  .strip();

export const duplicateBuildRequestSchema = z
  .object({
    name: z.string().trim().min(2).max(140).optional(),
  })
  .strip();

export const builderItemInputSchema = z
  .object({
    componentId: uuidSchema,
    quantity: z.coerce
      .number()
      .int()
      .min(1, "Minimum quantity is 1.")
      .max(24, "Maximum quantity per line is 24."),
  })
  .strip();

export const builderDraftUpdateSchema = z
  .object({
    shopSlug: publicShopSlugSchema,
    buildId: uuidSchema.nullable().optional(),
    name: z
      .string()
      .trim()
      .min(1, "Build name is required.")
      .max(140, "Build name must be 140 characters or fewer.")
      .default("Untitled Custom Build"),
    purpose: z.enum(PC_BUILD_PURPOSES).nullable().optional(),
    purposeNotes: z
      .string()
      .trim()
      .max(400, "Purpose description must be 400 characters or fewer.")
      .nullable()
      .optional(),
    items: z.array(builderItemInputSchema).max(40).default([]),
  })
  .strip();

export const saveBuildRequestSchema = z
  .object({
    buildId: uuidSchema.nullable().optional(),
    shopSlug: publicShopSlugSchema,
    name: z
      .string()
      .trim()
      .min(2, "Enter a build name of at least 2 characters.")
      .max(140, "Build name must be 140 characters or fewer."),
    purpose: z.enum(PC_BUILD_PURPOSES).nullable().optional(),
    purposeNotes: z
      .string()
      .trim()
      .max(400, "Purpose description must be 400 characters or fewer.")
      .nullable()
      .optional(),
    buildStatus: z.enum(["DRAFT", "SAVED"]).default("SAVED"),
    items: z
      .array(builderItemInputSchema)
      .min(1, "Select at least one component before saving your configuration.")
      .max(40),
  })
  .strip();

export const compatibilityCheckRequestSchema = z
  .object({
    shopSlug: publicShopSlugSchema.nullable().optional(),
    purpose: z.enum(PC_BUILD_PURPOSES).nullable().optional(),
    items: z.array(builderItemInputSchema).max(40).default([]),
  })
  .strip();

export type BuilderItemInput = z.infer<typeof builderItemInputSchema>;
export type BuilderDraftUpdateInput = z.infer<typeof builderDraftUpdateSchema>;
export type SaveBuildRequestInput = z.infer<typeof saveBuildRequestSchema>;
export type CompatibilityCheckRequestInput = z.infer<typeof compatibilityCheckRequestSchema>;
