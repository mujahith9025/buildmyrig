import { z } from "zod";
import { PC_BUILD_PURPOSES } from "@/lib/builder/selection-rules";
import { safeSearchQuerySchema, uuidSchema } from "@/lib/validation/common";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";

export const wizardSelectedItemSchema = z
  .object({
    componentId: uuidSchema,
    quantity: z.coerce.number().int().min(1).max(16).default(1),
  })
  .strip();

export const WIZARD_CAPACITY_TIERS = [
  "4GB",
  "8GB",
  "16GB",
  "32GB",
  "256GB",
  "512GB",
  "1TB",
  "2TB",
  "4TB+",
] as const;

export type WizardCapacityTier = (typeof WIZARD_CAPACITY_TIERS)[number];

export const stepPicksRequestSchema = z
  .object({
    categorySlug: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .regex(/^[a-z0-9-]+$/),
    brand: z.string().trim().max(80).optional().nullable(),
    capacityTier: z.enum(WIZARD_CAPACITY_TIERS).optional().nullable(),
    q: safeSearchQuerySchema.optional().default(""),
    purpose: z.enum(PC_BUILD_PURPOSES).optional().nullable(),
    shopSlug: z
      .string()
      .trim()
      .max(120)
      .regex(/^[a-z0-9-]*$/)
      .optional()
      .nullable(),
    selectedItems: z.array(wizardSelectedItemSchema).max(30).default([]),
    compatibleOnly: z.boolean().default(true),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(24).default(12),
  })
  .strip();

export type StepPicksRequestInput = z.infer<typeof stepPicksRequestSchema>;

export const wizardReportContactSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name.").max(100),
    email: z.string().trim().email("Enter a valid email address.").max(160),
    phone: z
      .string()
      .trim()
      .min(7, "Enter a valid phone number.")
      .max(24)
      .regex(/^[+\d\s()-]{7,24}$/, "Use digits and optional country code."),
    location: z.string().trim().max(120).optional().nullable(),
    timeline: z.string().trim().max(80).optional().nullable(),
    notes: z.string().trim().max(600).optional().nullable(),
  })
  .strip();

export const wizardPdfReportRequestSchema = z
  .object({
    buildName: z.string().trim().min(2).max(140).default("BuildMyRig Custom PC"),
    purpose: z.enum(PC_BUILD_PURPOSES).optional().nullable(),
    purposeNotes: z.string().trim().max(400).optional().nullable(),
    shopSlug: z
      .string()
      .trim()
      .max(120)
      .regex(/^[a-z0-9-]*$/)
      .optional()
      .nullable(),
    referenceCode: z.string().trim().max(48).optional().nullable(),
    customer: wizardReportContactSchema,
    items: z
      .array(wizardSelectedItemSchema)
      .min(1, "Select at least one component before exporting a build report.")
      .max(30),
  })
  .strip();

export type WizardPdfReportRequestInput = z.infer<typeof wizardPdfReportRequestSchema>;

export const SMART_BUILD_TIERS = ["STARTER", "BALANCED", "PRO"] as const;
export type SmartBuildTier = (typeof SMART_BUILD_TIERS)[number];

export const autoBuildRequestSchema = z
  .object({
    purpose: z.enum(PC_BUILD_PURPOSES),
    tier: z.enum(SMART_BUILD_TIERS).default("BALANCED"),
    cpuBrandPreference: z.enum(["INTEL", "AMD"]).optional().nullable(),
    shopSlug: z
      .string()
      .trim()
      .max(120)
      .regex(/^[a-z0-9-]*$/)
      .optional()
      .nullable(),
  })
  .strip();

export type AutoBuildRequestInput = z.infer<typeof autoBuildRequestSchema>;

export function sanitizeWizardPayload<T>(payload: T): T {
  return assertCustomerPricePrivacy(payload);
}
