import { z } from "zod";
import { uuidSchema } from "@/lib/validation/common";

export const FOLLOW_UP_TYPES = [
  "CALL_CUSTOMER",
  "WHATSAPP_FOLLOW_UP",
  "CHECK_COMPONENT_AVAILABILITY",
  "DISCUSS_CONFIGURATION_CHANGES",
  "FOLLOW_UP_ON_QUOTATION",
  "CONFIRM_CUSTOMER_DECISION",
  "OTHER",
] as const;

export type FollowUpType = (typeof FOLLOW_UP_TYPES)[number];

export const FOLLOW_UP_TYPE_LABELS: Record<FollowUpType, string> = {
  CALL_CUSTOMER: "Call customer",
  WHATSAPP_FOLLOW_UP: "WhatsApp follow-up",
  CHECK_COMPONENT_AVAILABILITY: "Check component availability",
  DISCUSS_CONFIGURATION_CHANGES: "Discuss configuration changes",
  FOLLOW_UP_ON_QUOTATION: "Follow up on quotation",
  CONFIRM_CUSTOMER_DECISION: "Confirm customer decision",
  OTHER: "Other",
};

export const FOLLOW_UP_PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;
export type FollowUpPriority = (typeof FOLLOW_UP_PRIORITIES)[number];

export const FOLLOW_UP_STORED_STATUSES = ["PENDING", "COMPLETED", "CANCELLED"] as const;
export type FollowUpStoredStatus = (typeof FOLLOW_UP_STORED_STATUSES)[number];

export const FOLLOW_UP_DISPLAY_STATUSES = [
  "PENDING",
  "DUE_TODAY",
  "OVERDUE",
  "COMPLETED",
  "CANCELLED",
] as const;
export type FollowUpDisplayStatus = (typeof FOLLOW_UP_DISPLAY_STATUSES)[number];

/**
 * Computes live follow-up display state from persisted status & scheduled time.
 * Never marks a past-due follow-up COMPLETED automatically.
 */
export function computeEffectiveFollowUpStatus(
  storedStatus: FollowUpStoredStatus,
  scheduledForIso: string,
  now: Date = new Date(),
): FollowUpDisplayStatus {
  if (storedStatus === "COMPLETED") return "COMPLETED";
  if (storedStatus === "CANCELLED") return "CANCELLED";

  const scheduledMs = Date.parse(scheduledForIso);
  if (!Number.isFinite(scheduledMs)) return "PENDING";

  const nowMs = now.getTime();
  if (scheduledMs < nowMs) {
    return "OVERDUE";
  }

  const endOfTodayMs = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999,
  ).getTime();

  if (scheduledMs <= endOfTodayMs) {
    return "DUE_TODAY";
  }

  return "PENDING";
}

function stripTags(value: string): string {
  return value.replace(/[<>]/g, "");
}

export const createFollowUpSchema = z
  .object({
    enquiryId: uuidSchema,
    followUpType: z.enum(FOLLOW_UP_TYPES),
    scheduledFor: z.string().datetime({ offset: true }),
    assignedToUserId: uuidSchema.nullable().optional(),
    priority: z.enum(FOLLOW_UP_PRIORITIES).default("NORMAL"),
    note: z.string().trim().max(1000).transform(stripTags).nullable().optional(),
  })
  .strip();

export type CreateFollowUpInput = z.infer<typeof createFollowUpSchema>;

export const followUpActionSchema = z
  .object({
    action: z.enum(["COMPLETE", "RESCHEDULE", "CANCEL", "UPDATE_NOTE"]),
    scheduledFor: z.string().datetime({ offset: true }).optional(),
    assignedToUserId: uuidSchema.nullable().optional(),
    priority: z.enum(FOLLOW_UP_PRIORITIES).optional(),
    outcomeNote: z.string().trim().max(1000).transform(stripTags).nullable().optional(),
    note: z.string().trim().max(1000).transform(stripTags).nullable().optional(),
    reason: z.string().trim().max(255).transform(stripTags).nullable().optional(),
  })
  .strip();

export type FollowUpActionInput = z.infer<typeof followUpActionSchema>;

export const followUpFilterSchema = z
  .object({
    status: z.enum(["ALL", "TODAY_AND_OVERDUE", ...FOLLOW_UP_DISPLAY_STATUSES]).default("ALL"),
    priority: z.enum(["ALL", ...FOLLOW_UP_PRIORITIES]).default("ALL"),
    assignedTo: z.string().trim().max(64).default("ALL"),
    date: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    q: z.string().trim().max(80).transform(stripTags).optional(),
  })
  .strip();

export type FollowUpFilterInput = z.infer<typeof followUpFilterSchema>;

export const REPORT_DATE_RANGES = [
  "ALL",
  "TODAY",
  "LAST_7_DAYS",
  "LAST_30_DAYS",
  "CURRENT_MONTH",
  "CUSTOM",
] as const;

export type ReportDateRange = (typeof REPORT_DATE_RANGES)[number];

export const shopReportFilterSchema = z
  .object({
    range: z.enum(REPORT_DATE_RANGES).default("LAST_30_DAYS"),
    fromDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    toDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    status: z
      .enum([
        "ALL",
        "NEW",
        "WHATSAPP_INITIATED",
        "CONTACTED",
        "UNDER_DISCUSSION",
        "QUOTATION_SHARED",
        "CONFIRMED",
        "COMPLETED",
        "CANCELLED",
      ])
      .default("ALL"),
  })
  .strip();

export type ShopReportFilterInput = z.infer<typeof shopReportFilterSchema>;
