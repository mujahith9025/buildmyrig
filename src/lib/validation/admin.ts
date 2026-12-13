import { z } from "zod";
import { emailFieldSchema } from "@/lib/validation/auth";
import { safeSearchQuerySchema, uuidSchema } from "@/lib/validation/common";

export const createInvitationSchema = z
  .object({
    targetEmail: emailFieldSchema,
    intendedShopName: z.string().trim().max(160).optional(),
    shopId: uuidSchema.optional(),
    expiresInDays: z.coerce.number().int().min(1).max(30).default(7),
  })
  .strip();

export const shopLifecycleActionSchema = z
  .object({
    action: z.enum(["APPROVE", "REJECT", "REQUEST_INFO", "SUSPEND", "REACTIVATE"]),
    reason: z.string().trim().max(500).optional(),
  })
  .strip()
  .superRefine((data, ctx) => {
    if (
      (data.action === "REJECT" || data.action === "REQUEST_INFO" || data.action === "SUSPEND") &&
      (!data.reason || data.reason.trim().length < 5)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message: "Provide a clear reason or note of at least 5 characters for this action.",
      });
    }
  });

export const userStatusMutationSchema = z
  .object({
    action: z.enum(["SUSPEND", "REACTIVATE"]),
    reason: z.string().trim().min(5, "Reason must be at least 5 characters.").max(500),
  })
  .strip();

export const userRoleMutationSchema = z
  .object({
    role: z.enum(["CUSTOMER", "SHOP_OWNER", "SUPER_ADMIN"]),
    reason: z
      .string()
      .trim()
      .min(5, "Justification reason must be at least 5 characters.")
      .max(500),
  })
  .strip();

export const adminShopFilterSchema = z
  .object({
    status: z.enum(["ALL", "PENDING_APPROVAL", "APPROVED", "REJECTED", "SUSPENDED"]).default("ALL"),
    q: safeSearchQuerySchema.optional(),
  })
  .strip();

export const adminUserFilterSchema = z
  .object({
    role: z.enum(["ALL", "CUSTOMER", "SHOP_OWNER", "SUPER_ADMIN"]).default("ALL"),
    status: z
      .enum(["ALL", "ACTIVE", "PENDING_VERIFICATION", "SUSPENDED", "DEACTIVATED"])
      .default("ALL"),
    q: safeSearchQuerySchema.optional(),
  })
  .strip();

export const adminAuditFilterSchema = z
  .object({
    action: safeSearchQuerySchema.optional(),
    entityType: safeSearchQuerySchema.optional(),
  })
  .strip();

export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;
export type ShopLifecycleActionInput = z.infer<typeof shopLifecycleActionSchema>;
export type UserStatusMutationInput = z.infer<typeof userStatusMutationSchema>;
export type UserRoleMutationInput = z.infer<typeof userRoleMutationSchema>;
