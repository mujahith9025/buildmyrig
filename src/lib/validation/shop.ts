import { z } from "zod";
import { AppError } from "@/lib/api/errors";
import { emailFieldSchema, phoneFieldSchema } from "@/lib/validation/auth";
import { safeSearchQuerySchema, uuidSchema } from "@/lib/validation/common";

export const SHOP_FULFILLMENT_MODES = ["LOCAL_PICKUP", "CITY_DELIVERY", "PAN_INDIA"] as const;

export const SHOP_PUBLIC_SORT_OPTIONS = [
  "name_asc",
  "name_desc",
  "most_stocked",
  "newest",
] as const;

export const SHOP_DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

const RESTRICTED_SHOP_FIELDS = new Set([
  "id",
  "shopId",
  "shop_id",
  "ownerUserId",
  "owner_user_id",
  "slug",
  "approvalStatus",
  "approval_status",
  "reviewedByAdminId",
  "reviewed_by_admin_id",
  "reviewedAt",
  "reviewed_at",
  "rejectionReason",
  "rejection_reason",
  "suspensionReason",
  "suspension_reason",
]);

const timeStringSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM 24-hour time format.");

export const dayBusinessHoursSchema = z
  .object({
    open: timeStringSchema.default("10:00"),
    close: timeStringSchema.default("20:00"),
    closed: z.boolean().default(false),
  })
  .strip();

export const businessHoursSchema = z
  .object({
    mon: dayBusinessHoursSchema.optional(),
    tue: dayBusinessHoursSchema.optional(),
    wed: dayBusinessHoursSchema.optional(),
    thu: dayBusinessHoursSchema.optional(),
    fri: dayBusinessHoursSchema.optional(),
    sat: dayBusinessHoursSchema.optional(),
    sun: dayBusinessHoursSchema.optional(),
  })
  .strip();

export const shopProfileUpdateSchema = z
  .object({
    name: z.string().trim().min(2, "Shop name must be at least 2 characters.").max(160),
    legalBusinessName: z
      .string()
      .trim()
      .max(200)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    description: z
      .string()
      .trim()
      .max(1500)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    contactEmail: emailFieldSchema,
    contactPhone: phoneFieldSchema,
    whatsappNumber: phoneFieldSchema,
    addressLine1: z.string().trim().min(4, "Address is required.").max(200),
    city: z.string().trim().min(2, "City is required.").max(100),
    state: z.string().trim().min(2, "State is required.").max(100),
    pincode: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9\s-]{4,12}$/, "Enter a valid postal / PIN code."),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    serviceAreas: z
      .array(z.string().trim().min(2).max(80))
      .max(25, "Maximum 25 service areas allowed.")
      .default([]),
    fulfillmentModes: z
      .array(z.enum(SHOP_FULFILLMENT_MODES))
      .min(1, "Select at least one fulfillment mode.")
      .default(["LOCAL_PICKUP"]),
    businessHours: businessHoursSchema.default({}),
    whatsappGreeting: z
      .string()
      .trim()
      .max(300)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .strip();

export const shopOperationalStatusSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strip();

export const shopMemberAddSchema = z
  .object({
    email: emailFieldSchema,
    memberRole: z.enum(["MANAGER", "STAFF"]),
  })
  .strip();

export const shopMemberUpdateSchema = z
  .object({
    memberRole: z.enum(["MANAGER", "STAFF"]).optional(),
    isActive: z.boolean().optional(),
  })
  .strip();

export const publicShopListQuerySchema = z
  .object({
    q: safeSearchQuerySchema.optional(),
    city: safeSearchQuerySchema.optional(),
    fulfillment: z.enum(["ALL", ...SHOP_FULFILLMENT_MODES]).default("ALL"),
    sort: z.enum(SHOP_PUBLIC_SORT_OPTIONS).default("name_asc"),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(36).default(12),
  })
  .strip();

export const publicShopSlugSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid shop identifier.");

export const shopSelectionRequestSchema = z
  .object({
    shopSlug: publicShopSlugSchema,
    currentComponentIds: z.array(uuidSchema).max(40).default([]),
  })
  .strip();

export const shopDraftComponentsUpdateSchema = z
  .object({
    componentIds: z.array(uuidSchema).max(40),
  })
  .strip();

/**
 * Blocks shop owners/members from overwriting ownership, slug, or admin approval columns.
 */
export function assertNoShopRestrictedKeys(rawBody: unknown): void {
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return;
  }

  for (const key of Object.keys(rawBody as Record<string, unknown>)) {
    if (RESTRICTED_SHOP_FIELDS.has(key)) {
      throw new AppError(
        "FORBIDDEN",
        `Protected shop governance field '${key}' cannot be modified via shop profile updates.`,
        403,
      );
    }
  }
}

export type ShopProfileUpdateInput = z.infer<typeof shopProfileUpdateSchema>;
export type ShopMemberAddInput = z.infer<typeof shopMemberAddSchema>;
export type ShopMemberUpdateInput = z.infer<typeof shopMemberUpdateSchema>;
