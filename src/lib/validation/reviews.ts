import { z } from "zod";
import { AppError } from "@/lib/api/errors";
import { safeSearchQuerySchema, uuidSchema } from "@/lib/validation/common";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import type { EnquiryStatus, ReviewModerationStatus } from "@/types/database.types";

export const REVIEW_MODERATION_STATUSES: readonly ReviewModerationStatus[] = [
  "PENDING_MODERATION",
  "PUBLISHED",
  "REJECTED",
  "HIDDEN",
  "FLAGGED",
] as const;

export const REVIEW_REPORT_CATEGORIES = [
  "SPAM",
  "ABUSIVE",
  "FAKE_INTERACTION",
  "CONTAINS_MALICIOUS_LINK",
  "IMPERSONATION",
  "MODERATION_RECONSIDERATION",
] as const;

export type ReviewReportCategory = (typeof REVIEW_REPORT_CATEGORIES)[number];

const starRatingSchema = z.coerce
  .number()
  .int()
  .min(1, "Rating must be 1–5.")
  .max(5, "Rating must be 1–5.");

export const createReviewSchema = z
  .object({
    enquiryId: uuidSchema,
    shopId: uuidSchema,
    overallRating: starRatingSchema,
    communicationRating: starRatingSchema.optional().nullable(),
    availabilityRating: starRatingSchema.optional().nullable(),
    serviceRating: starRatingSchema.optional().nullable(),
    enquiryHandlingRating: starRatingSchema.optional().nullable(),
    title: z
      .string()
      .trim()
      .max(140, "Review title cannot exceed 140 characters.")
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v.replace(/[<>]/g, "") : null)),
    reviewText: z
      .string()
      .trim()
      .min(10, "Review must be at least 10 characters.")
      .max(2000, "Review cannot exceed 2000 characters."),
  })
  .strip();

export const editReviewSchema = z
  .object({
    overallRating: starRatingSchema.optional(),
    communicationRating: starRatingSchema.optional().nullable(),
    availabilityRating: starRatingSchema.optional().nullable(),
    serviceRating: starRatingSchema.optional().nullable(),
    enquiryHandlingRating: starRatingSchema.optional().nullable(),
    title: z
      .string()
      .trim()
      .max(140)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v.replace(/[<>]/g, "") : null)),
    reviewText: z.string().trim().min(10).max(2000).optional(),
  })
  .strip();

export const shopReviewResponseSchema = z
  .object({
    responseText: z
      .string()
      .trim()
      .min(5, "Response must be at least 5 characters.")
      .max(1200, "Response cannot exceed 1200 characters."),
  })
  .strip();

export const flagReviewSchema = z
  .object({
    reasonCategory: z.enum(REVIEW_REPORT_CATEGORIES),
    details: z.string().trim().min(5, "Provide report details.").max(800),
  })
  .strip();

export const adminModerateReviewSchema = z
  .object({
    action: z.enum(["PUBLISH", "REJECT", "HIDE", "RESTORE"]),
    reason: z.string().trim().max(500).optional().nullable(),
  })
  .strip()
  .refine(
    (d) =>
      d.action === "REJECT" || d.action === "HIDE"
        ? Boolean(d.reason && d.reason.length >= 3)
        : true,
    {
      message: "A documented moderation reason is required when rejecting or hiding a review.",
      path: ["reason"],
    },
  );

export const shopReviewFilterSchema = z
  .object({
    rating: z.coerce.number().int().min(1).max(5).optional(),
    sort: z.enum(["newest", "oldest", "rating_desc", "rating_asc"]).default("newest"),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(40).default(20),
  })
  .strip();

export const adminReviewFilterSchema = z
  .object({
    status: z.enum(["ALL", ...REVIEW_MODERATION_STATUSES]).default("ALL"),
    shopId: uuidSchema.optional(),
    q: safeSearchQuerySchema.optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(40).default(20),
  })
  .strip();

/**
 * Only COMPLETED enquiries prove a fulfilled customer-shop interaction eligible for review.
 */
export function isEnquiryEligibleForReview(status: EnquiryStatus): boolean {
  return status === "COMPLETED";
}

const URL_REGEX = /(https?:\/\/|www\.|[a-z0-9-]+\.(?:com|net|org|ru|xyz|tk|click|link)\b)/i;
const EMAIL_OR_PHONE_REGEX = /([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|(?:\+?\d[\d\s-]{8,14}\d))/i;

export function sanitizeReviewText(raw: string): string {
  return raw.replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
}

/**
 * Checks submitted review text for malicious links, repeated-spam patterns, or abuse signals
 * without permanently auto-rejecting honest negative reviews. Suspicious matches route to
 * `FLAGGED` for Super Admin review.
 */
export function assessReviewAbuseSignals(text: string): {
  sanitizedText: string;
  flagged: boolean;
  flagReason: string | null;
} {
  const sanitized = sanitizeReviewText(text);

  if (URL_REGEX.test(sanitized)) {
    return {
      sanitizedText: sanitized,
      flagged: true,
      flagReason: "Contains external link/URL; queued for Super Admin moderation verification.",
    };
  }

  // Excessive repetitive character or single-token spam check (does not block genuine concise reviews)
  if (/(.)\1{9,}/.test(sanitized)) {
    return {
      sanitizedText: sanitized,
      flagged: true,
      flagReason: "Repetitive character pattern flagged for Super Admin moderation check.",
    };
  }

  return {
    sanitizedText: sanitized,
    flagged: false,
    flagReason: null,
  };
}

/**
 * Prevents shop owner public responses from leaking customer email addresses or phone numbers.
 */
export function sanitizeAndGuardShopResponseText(raw: string): string {
  const clean = sanitizeReviewText(raw);
  if (EMAIL_OR_PHONE_REGEX.test(clean)) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Public shop responses must not include personal phone numbers or email addresses.",
      400,
    );
  }
  return clean;
}

export function assertNoReviewCommercialLeak<T>(payload: T): T {
  return assertCustomerPricePrivacy(payload);
}

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type EditReviewInput = z.infer<typeof editReviewSchema>;
export type ShopReviewResponseInput = z.infer<typeof shopReviewResponseSchema>;
export type FlagReviewInput = z.infer<typeof flagReviewSchema>;
export type AdminModerateReviewInput = z.infer<typeof adminModerateReviewSchema>;
