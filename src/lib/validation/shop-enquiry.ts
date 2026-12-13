import { z } from "zod";
import { AppError } from "@/lib/api/errors";
import { PC_BUILD_PURPOSES } from "@/lib/builder/selection-rules";
import { safeSearchQuerySchema, uuidSchema } from "@/lib/validation/common";
import type { EnquiryStatus } from "@/types/database.types";

export const SHOP_ENQUIRY_STATUS_OPTIONS = [
  "NEW",
  "WHATSAPP_INITIATED",
  "CONTACTED",
  "UNDER_DISCUSSION",
  "QUOTATION_SHARED",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
] as const satisfies readonly EnquiryStatus[];

/**
 * Staff members may perform customer outreach transitions; financial/terminal statuses
 * require Shop OWNER or MANAGER authorization.
 */
export const STAFF_ALLOWED_ENQUIRY_STATUSES = new Set<EnquiryStatus>([
  "CONTACTED",
  "UNDER_DISCUSSION",
]);

export const TERMINAL_ENQUIRY_STATUSES = new Set<EnquiryStatus>([
  "QUOTATION_SHARED",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
]);

export const SHOP_ENQUIRY_DATE_FILTERS = ["ALL", "TODAY", "LAST_7_DAYS", "LAST_30_DAYS"] as const;
export const SHOP_ENQUIRY_FOLLOWUP_FILTERS = [
  "ALL",
  "DUE_OR_OVERDUE",
  "SCHEDULED",
  "NONE",
] as const;
export const SHOP_ENQUIRY_SORT_OPTIONS = ["newest", "oldest", "recently_updated"] as const;

export const shopEnquiryFilterSchema = z
  .object({
    q: safeSearchQuerySchema.optional(),
    status: z.enum(["ALL", ...SHOP_ENQUIRY_STATUS_OPTIONS]).default("ALL"),
    purpose: z.enum(["ALL", ...PC_BUILD_PURPOSES]).default("ALL"),
    dateFilter: z.enum(SHOP_ENQUIRY_DATE_FILTERS).default("ALL"),
    followUpFilter: z.enum(SHOP_ENQUIRY_FOLLOWUP_FILTERS).default("ALL"),
    sort: z.enum(SHOP_ENQUIRY_SORT_OPTIONS).default("newest"),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(30).default(12),
  })
  .strip();

export type ShopEnquiryFilterInput = z.infer<typeof shopEnquiryFilterSchema>;

export const SHOP_COMMUNICATION_CHANNELS = [
  "PHONE_CALL",
  "WHATSAPP",
  "CUSTOMER_CONTACTED_SHOP",
  "IN_STORE_VISIT",
  "EMAIL",
  "QUOTATION_DISCUSSED",
] as const;

export const COMMUNICATION_CHANNEL_LABELS: Record<
  (typeof SHOP_COMMUNICATION_CHANNELS)[number],
  string
> = {
  PHONE_CALL: "Called Customer",
  WHATSAPP: "WhatsApp Conversation Initiated",
  CUSTOMER_CONTACTED_SHOP: "Customer Contacted Shop",
  IN_STORE_VISIT: "Customer Visited Shop",
  EMAIL: "Email Communication",
  QUOTATION_DISCUSSED: "Quotation Discussed",
};

export const shopEnquiryActionSchema = z
  .object({
    action: z.enum([
      "UPDATE_STATUS",
      "ADD_NOTE",
      "EDIT_NOTE",
      "DELETE_NOTE",
      "LOG_COMMUNICATION",
      "SCHEDULE_FOLLOW_UP",
      "REVALIDATE_AVAILABILITY",
    ]),
    expectedVersion: z.coerce.number().int().positive().nullable().optional(),
    noteId: uuidSchema.optional(),
    toStatus: z.enum(SHOP_ENQUIRY_STATUS_OPTIONS).optional(),
    quotationRef: z
      .string()
      .trim()
      .max(80)
      .transform((v) => v.replace(/[<>]/g, ""))
      .nullable()
      .optional(),
    reason: z
      .string()
      .trim()
      .max(255)
      .transform((v) => v.replace(/[<>]/g, ""))
      .optional(),
    noteText: z
      .string()
      .trim()
      .max(2000)
      .transform((v) => v.replace(/[<>]/g, ""))
      .optional(),
    internalQuoteRef: z
      .string()
      .trim()
      .max(80)
      .transform((v) => v.replace(/[<>]/g, ""))
      .nullable()
      .optional(),
    nextFollowUpAt: z
      .string()
      .datetime({ message: "Follow-up date must be a valid ISO timestamp." })
      .nullable()
      .optional(),
    communicationChannel: z.enum(SHOP_COMMUNICATION_CHANNELS).optional(),
  })
  .strip();

export type ShopEnquiryActionInput = z.infer<typeof shopEnquiryActionSchema>;

const RESTRICTED_SHOP_ENQUIRY_SPOOF_KEYS = new Set([
  "shopId",
  "shop_id",
  "customerId",
  "customer_id",
  "authorUserId",
  "author_user_id",
]);

export function assertNoClientCrossShopSpoofFields(payload: unknown): void {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return;
  }
  for (const key of Object.keys(payload as Record<string, unknown>)) {
    if (RESTRICTED_SHOP_ENQUIRY_SPOOF_KEYS.has(key)) {
      throw new AppError(
        "FORBIDDEN",
        `Tenant-protected field '${key}' cannot be supplied by the browser.`,
        403,
      );
    }
  }
}
