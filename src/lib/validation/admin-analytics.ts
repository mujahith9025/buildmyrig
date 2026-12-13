import { z } from "zod";
import { safeSearchQuerySchema, uuidSchema } from "@/lib/validation/common";

export const ADMIN_ANALYTICS_DATE_RANGES = [
  "ALL",
  "TODAY",
  "LAST_7_DAYS",
  "LAST_30_DAYS",
  "CURRENT_MONTH",
  "PREVIOUS_MONTH",
  "CURRENT_YEAR",
  "CUSTOM",
] as const;

export type AdminAnalyticsDateRange = (typeof ADMIN_ANALYTICS_DATE_RANGES)[number];

export const ADMIN_DATE_RANGE_LABELS: Record<AdminAnalyticsDateRange, string> = {
  ALL: "All Time",
  TODAY: "Today",
  LAST_7_DAYS: "Last 7 Days",
  LAST_30_DAYS: "Last 30 Days",
  CURRENT_MONTH: "Current Month",
  PREVIOUS_MONTH: "Previous Month",
  CURRENT_YEAR: "Current Year",
  CUSTOM: "Custom Range",
};

export const ADMIN_EXPORT_TYPES = [
  "PLATFORM_OVERVIEW",
  "SHOP_PERFORMANCE",
  "CUSTOMER_TRENDS",
  "ENQUIRY_STATISTICS",
  "COMPONENT_CATALOGUE",
  "INVENTORY_SUMMARY",
  "FOLLOW_UP_REPORTS",
  "AUDIT_LOGS",
] as const;

export type AdminExportType = (typeof ADMIN_EXPORT_TYPES)[number];

export const ADMIN_EXPORT_LABELS: Record<AdminExportType, string> = {
  PLATFORM_OVERVIEW: "Platform Overview",
  SHOP_PERFORMANCE: "Shop Performance",
  CUSTOMER_TRENDS: "Customer Registration Trends",
  ENQUIRY_STATISTICS: "Enquiry Statistics",
  COMPONENT_CATALOGUE: "Component Catalogue Summary",
  INVENTORY_SUMMARY: "Shop Inventory Summary",
  FOLLOW_UP_REPORTS: "Follow-Up Reports",
  AUDIT_LOGS: "Audit-Log Reports",
};

export const adminAnalyticsFilterSchema = z
  .object({
    range: z.enum(ADMIN_ANALYTICS_DATE_RANGES).default("LAST_30_DAYS"),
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
    approval: z
      .enum(["ALL", "APPROVED", "PENDING_APPROVAL", "REJECTED", "SUSPENDED"])
      .default("ALL"),
    activityState: z.enum(["ALL", "ACTIVE", "INACTIVE"]).default("ALL"),
    hasEnquiries: z.enum(["ALL", "WITH_ENQUIRIES", "WITHOUT_ENQUIRIES"]).default("ALL"),
    city: safeSearchQuerySchema.optional(),
    q: safeSearchQuerySchema.optional(),
  })
  .strip();

export type AdminAnalyticsFilterInput = z.infer<typeof adminAnalyticsFilterSchema>;

export const adminAuditLogAdvancedFilterSchema = z
  .object({
    actorUserId: uuidSchema.optional(),
    actorRole: z.enum(["ALL", "CUSTOMER", "SHOP_OWNER", "SUPER_ADMIN"]).default("ALL"),
    action: safeSearchQuerySchema.optional(),
    entityType: safeSearchQuerySchema.optional(),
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
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strip();

export type AdminAuditLogAdvancedFilterInput = z.infer<typeof adminAuditLogAdvancedFilterSchema>;

export const adminExportQuerySchema = z
  .object({
    type: z.enum(ADMIN_EXPORT_TYPES).default("PLATFORM_OVERVIEW"),
    range: z.enum(ADMIN_ANALYTICS_DATE_RANGES).default("LAST_30_DAYS"),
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
  })
  .strip();
