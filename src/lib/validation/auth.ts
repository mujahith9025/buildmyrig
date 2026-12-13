import { z } from "zod";
import { AppError } from "@/lib/api/errors";

const PRIVILEGED_BODY_KEYS = new Set([
  "role",
  "account_status",
  "accountStatus",
  "approval_status",
  "approvalStatus",
  "reviewed_by_admin_id",
  "reviewedByAdminId",
]);

/**
 * Normalizes 10-digit Indian phone numbers to +91XXXXXXXXXX or validates E.164 format.
 */
export function normalizePhoneNumber(raw: string): string {
  const compact = raw.replace(/[\s()-]/g, "");
  if (/^[6-9]\d{9}$/.test(compact)) {
    return `+91${compact}`;
  }
  return compact;
}

export const phoneFieldSchema = z
  .string()
  .trim()
  .transform(normalizePhoneNumber)
  .refine((value) => /^\+[1-9]\d{9,14}$/.test(value), {
    message: "Enter a valid 10-digit mobile number or international E.164 number.",
  });

export const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password must not exceed 128 characters.")
  .refine((val) => /[A-Za-z]/.test(val) && /\d/.test(val), {
    message: "Password must include at least one letter and one number.",
  });

export const emailFieldSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address.")
  .max(255, "Email address is too long.");

export const optionalCitySchema = z
  .string()
  .trim()
  .max(100, "City name is too long.")
  .optional()
  .transform((val) => (val && val.length > 0 ? val : undefined));

export const optionalStateSchema = z
  .string()
  .trim()
  .max(100, "State name is too long.")
  .optional()
  .transform((val) => (val && val.length > 0 ? val : undefined));

export const optionalPincodeSchema = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : undefined))
  .refine((val) => !val || /^[A-Za-z0-9\s-]{4,12}$/.test(val), {
    message: "Enter a valid postal / PIN code.",
  });

export const customerRegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required.").max(120, "Name is too long."),
    email: emailFieldSchema,
    phone: phoneFieldSchema,
    password: strongPasswordSchema,
    city: z.string().trim().min(2, "City is required.").max(100, "City name is too long."),
    state: optionalStateSchema,
    pincode: optionalPincodeSchema,
    acceptedTerms: z.literal(true, {
      error: "You must accept the Terms of Service and Privacy Policy.",
    }),
  })
  .strip();

export const loginSchema = z
  .object({
    email: emailFieldSchema,
    password: z.string().min(1, "Password is required.").max(128, "Password is too long."),
    next: z.string().optional(),
  })
  .strip();

export const forgotPasswordSchema = z
  .object({
    email: emailFieldSchema,
  })
  .strip();

export const resetPasswordSchema = z
  .object({
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .strip()
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required."),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .strip()
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords do not match.",
    path: ["confirmPassword"],
  });

export const shopApplySchema = z
  .object({
    fullName: z.string().trim().min(2, "Owner full name is required.").max(120),
    email: emailFieldSchema,
    phone: phoneFieldSchema,
    password: strongPasswordSchema,
    inviteToken: z.string().trim().max(128).optional(),
    shopName: z.string().trim().min(2, "Shop name is required.").max(160),
    legalBusinessName: z.string().trim().max(200).optional(),
    gstOrRegNo: z.string().trim().max(50).optional(),
    description: z.string().trim().max(1000).optional(),
    contactEmail: emailFieldSchema,
    contactPhone: phoneFieldSchema,
    whatsappNumber: phoneFieldSchema,
    addressLine1: z.string().trim().min(4, "Shop address is required.").max(200),
    city: z.string().trim().min(2, "City is required.").max(100),
    state: z.string().trim().min(2, "State is required.").max(100),
    pincode: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9\s-]{4,12}$/, "Enter a valid postal / PIN code."),
    acceptedTerms: z.literal(true, {
      error: "You must accept the Partner Shop terms.",
    }),
  })
  .strip();

export const profileUpdateSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required.").max(120),
    phone: phoneFieldSchema,
    defaultCity: optionalCitySchema,
    defaultState: optionalStateSchema,
    defaultPincode: optionalPincodeSchema,
  })
  .strip();

export const customerAddressSchema = z
  .object({
    id: z.string().uuid().optional(),
    label: z.string().trim().min(1, "Address label is required.").max(40),
    recipientName: z.string().trim().min(2, "Recipient name is required.").max(120),
    phone: phoneFieldSchema,
    line1: z.string().trim().min(4, "Address line 1 is required.").max(200),
    line2: z.string().trim().max(200).optional(),
    city: z.string().trim().min(2, "City is required.").max(100),
    state: z.string().trim().min(2, "State is required.").max(100),
    pincode: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9\s-]{4,12}$/, "Enter a valid postal / PIN code."),
    isDefault: z.boolean().default(false),
  })
  .strip();

export const deactivateAccountSchema = z
  .object({
    confirmEmail: emailFieldSchema,
  })
  .strip();

/**
 * Explicitly rejects client payloads attempting to supply protected privilege columns.
 */
export function assertNoPrivilegedKeys(rawBody: unknown): void {
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return;
  }

  for (const key of Object.keys(rawBody as Record<string, unknown>)) {
    if (PRIVILEGED_BODY_KEYS.has(key)) {
      throw new AppError(
        "FORBIDDEN",
        "Client payloads may not modify protected role or approval status fields.",
        403,
      );
    }
  }
}

export type CustomerRegisterInput = z.infer<typeof customerRegisterSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ShopApplyInput = z.infer<typeof shopApplySchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type CustomerAddressInput = z.infer<typeof customerAddressSchema>;
