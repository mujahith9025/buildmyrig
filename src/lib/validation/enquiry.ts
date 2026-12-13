import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { AppError } from "@/lib/api/errors";
import { customerRequirementsSchema } from "@/lib/validation/build-summary";
import { safeSearchQuerySchema, uuidSchema } from "@/lib/validation/common";
import {
  SHOP_ENQUIRY_DATE_FILTERS,
  SHOP_ENQUIRY_STATUS_OPTIONS,
} from "@/lib/validation/shop-enquiry";

const REF_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export const ENQUIRY_REFERENCE_REGEX = /^BMR-ENQ-\d{4}-[2-9A-HJ-NP-Z]{6,8}$/;

/**
 * Generates a collision-resistant, non-sequential, human-friendly enquiry reference
 * (e.g., BMR-ENQ-2026-7K9P4M). Uses CSPRNG bytes to prevent guessing sequential IDs.
 */
export function generateEnquiryReferenceCode(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const bytes = randomBytes(6);
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    const idx = bytes[i]! % REF_CODE_ALPHABET.length;
    suffix += REF_CODE_ALPHABET[idx];
  }
  return `BMR-ENQ-${year}-${suffix}`;
}

export function computeEnquiryBuildHash(input: {
  shopId: string;
  buildId: string;
  items: Array<{ componentId: string | null; skuCode: string; quantity: number }>;
}): string {
  const canonical = {
    shopId: input.shopId,
    buildId: input.buildId,
    items: [...input.items]
      .sort((a, b) => (a.componentId ?? a.skuCode).localeCompare(b.componentId ?? b.skuCode))
      .map((i) => ({ id: i.componentId ?? i.skuCode, q: i.quantity })),
  };
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}

const RESTRICTED_CLIENT_ENQUIRY_KEYS = new Set([
  "enquiryNo",
  "enquiry_no",
  "status",
  "enquiryStatus",
  "enquiry_status",
  "customerId",
  "customer_id",
  "shopId",
  "shop_id",
  "whatsappOpenedAt",
  "whatsapp_opened_at",
  "whatsappUrlGeneratedAt",
  "whatsapp_url_generated_at",
]);

export function assertNoClientEnquirySpoofFields(payload: unknown): void {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return;
  }
  for (const key of Object.keys(payload as Record<string, unknown>)) {
    if (RESTRICTED_CLIENT_ENQUIRY_KEYS.has(key)) {
      throw new AppError(
        "FORBIDDEN",
        `Protected enquiry field '${key}' is assigned server-side and cannot be supplied by the client.`,
        403,
      );
    }
  }
}

export const createEnquiryRequestSchema = z
  .object({
    buildId: uuidSchema,
    idempotencyKey: z
      .string()
      .trim()
      .min(8, "Invalid submission idempotency key.")
      .max(128, "Submission idempotency key is too long.")
      .regex(/^[A-Za-z0-9_-]+$/, "Invalid idempotency key format."),
    expectedVersion: z.coerce.number().int().positive().nullable().optional(),
    acknowledgeManualReview: z.boolean().default(false),
    requirements: customerRequirementsSchema.optional(),
  })
  .strip();

export type CreateEnquiryRequestInput = z.infer<typeof createEnquiryRequestSchema>;

export const CUSTOMER_ENQUIRY_SORT_OPTIONS = ["newest", "oldest", "recently_updated"] as const;

export const customerEnquiryFilterSchema = z
  .object({
    q: safeSearchQuerySchema.optional(),
    status: z.enum(["ALL", ...SHOP_ENQUIRY_STATUS_OPTIONS]).default("ALL"),
    shopId: z.union([z.literal("ALL"), uuidSchema]).default("ALL"),
    dateFilter: z.enum(SHOP_ENQUIRY_DATE_FILTERS).default("ALL"),
    sort: z.enum(CUSTOMER_ENQUIRY_SORT_OPTIONS).default("newest"),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(30).default(12),
  })
  .strip();

export type CustomerEnquiryFilterInput = z.infer<typeof customerEnquiryFilterSchema>;
