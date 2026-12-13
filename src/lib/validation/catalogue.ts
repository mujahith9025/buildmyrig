import { z } from "zod";
import { AppError } from "@/lib/api/errors";
import { safeSearchQuerySchema, uuidSchema } from "@/lib/validation/common";
import { findForbiddenCommercialKeys } from "@/lib/validation/price-guard";

export const SEEDED_CATEGORY_SLUGS = [
  "processor",
  "motherboard",
  "ram",
  "gpu",
  "ssd",
  "hdd",
  "psu",
  "cabinet",
  "cpu-cooler",
  "case-fans",
  "monitor",
  "keyboard",
  "mouse",
  "headset",
  "wifi-adapter",
  "bluetooth-adapter",
  "ups",
  "os",
  "accessories",
] as const;

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const categoryCreateSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(2)
      .max(64)
      .regex(slugRegex, "Use lowercase letters, numbers, and hyphens."),
    name: z.string().trim().min(2, "Category name is required.").max(100),
    description: z.string().trim().max(500).optional().nullable(),
    iconKey: z.string().trim().max(64).optional().nullable(),
    displayOrder: z.coerce.number().int().min(0).max(999).default(100),
    isRequiredInBuild: z.boolean().default(false),
    allowMultiple: z.boolean().default(false),
    maxQuantity: z.coerce.number().int().min(1).max(24).default(1),
    isActive: z.boolean().default(true),
    specSchema: z.record(z.string(), z.unknown()).default({}),
  })
  .strip();

export const categoryUpdateSchema = categoryCreateSchema.omit({ slug: true }).partial().strip();

// ---------------------------------------------------------------------------
// Category-Specific Structured Spec Schemas (Task 3)
// ---------------------------------------------------------------------------

const stringArraySchema = z.array(z.string().trim().min(1)).default([]);
const positiveNumSchema = z.coerce.number().positive();
const positiveIntSchema = z.coerce.number().int().positive();
const nonNegIntSchema = z.coerce.number().int().min(0);

const CATEGORY_SPEC_SCHEMAS: Record<string, z.ZodTypeAny> = {
  processor: z
    .object({
      cores: positiveIntSchema,
      threads: positiveIntSchema,
      baseClockGhz: positiveNumSchema.optional(),
      boostClockGhz: positiveNumSchema.optional(),
      supportedRamTypes: z
        .array(z.string().trim().min(1))
        .min(1, "Specify supported RAM types (e.g. DDR5)."),
      maxMemorySpeedMhz: positiveIntSchema.optional(),
      includesStockCooler: z.boolean().optional(),
      pcieGen: z.string().trim().max(16).optional(),
    })
    .passthrough(),
  motherboard: z
    .object({
      chipset: z.string().trim().min(1, "Motherboard chipset is required."),
      supportedRamTypes: z.array(z.string().trim().min(1)).optional(),
      ramSlots: positiveIntSchema,
      maxRamGb: positiveIntSchema,
      storageSlots: z.record(z.string(), z.unknown()).optional(),
      m2SlotCount: nonNegIntSchema.default(1),
      sataPorts: nonNegIntSchema.default(4),
      expansionSlots: stringArraySchema.optional(),
      biosInfo: z.string().trim().max(300).optional(),
    })
    .passthrough(),
  ram: z
    .object({
      capacityPerStickGb: positiveIntSchema,
      sticksInKit: positiveIntSchema.default(1),
      totalCapacityGb: positiveIntSchema,
      frequencyMhz: positiveIntSchema,
      memoryType: z.string().trim().max(32).optional(),
      casLatency: z.string().trim().max(16).optional(),
    })
    .passthrough(),
  gpu: z
    .object({
      chipset: z.string().trim().min(1, "GPU chipset is required."),
      vramGb: positiveIntSchema,
      vramType: z.string().trim().max(24).optional(),
      widthMm: positiveNumSchema.optional(),
      slotWidth: positiveNumSchema.optional(),
      powerConnectors: z
        .array(z.string().trim().min(1))
        .min(1, "Specify GPU power connectors (or 'PCIe Bus')."),
    })
    .passthrough(),
  psu: z
    .object({
      efficiencyRating: z.string().trim().min(1, "PSU efficiency rating is required."),
      modularity: z.string().trim().max(32).optional(),
      connectors: z
        .object({
          native16Pin: nonNegIntSchema.default(0),
          pcie8Pin: nonNegIntSchema.default(0),
          eps8Pin: nonNegIntSchema.default(1),
          sata: nonNegIntSchema.default(2),
        })
        .passthrough()
        .optional(),
    })
    .passthrough(),
  ssd: z
    .object({
      capacityGb: positiveIntSchema,
      interface: z.string().trim().min(1, "SSD interface is required (e.g. NVMe PCIe 4.0)."),
      readMbps: positiveIntSchema.optional(),
      writeMbps: positiveIntSchema.optional(),
    })
    .passthrough(),
  hdd: z
    .object({
      capacityGb: positiveIntSchema,
      interface: z.string().trim().min(1, "HDD interface is required (e.g. SATA III)."),
      rpm: positiveIntSchema.optional(),
      readMbps: positiveIntSchema.optional(),
    })
    .passthrough(),
  cabinet: z
    .object({
      supportedMoboFormFactors: z
        .array(z.string().trim().min(1))
        .min(1, "List supported motherboard form factors."),
      maxGpuLengthMm: positiveIntSchema,
      maxCpuCoolerHeightMm: positiveIntSchema,
      supportedRadiatorSizesMm: z.array(positiveIntSchema).default([]),
      fanSupport: z.union([z.string(), z.record(z.string(), z.unknown())]).optional(),
    })
    .passthrough(),
  "cpu-cooler": z
    .object({
      coolerType: z.enum(["AIR", "AIO", "CUSTOM_LOOP"]).default("AIR"),
      supportedSockets: z.array(z.string().trim().min(1)).min(1, "List supported CPU sockets."),
      radiatorSizeMm: positiveIntSchema.optional().nullable(),
      clearanceNote: z.string().trim().max(200).optional(),
    })
    .passthrough(),
  "case-fans": z
    .object({
      sizeMm: positiveIntSchema,
      packCount: positiveIntSchema.default(1),
      pwm: z.boolean().optional(),
      connectorType: z.string().trim().max(64).optional(),
    })
    .passthrough(),
  monitor: z
    .object({
      screenSizeInch: positiveNumSchema,
      resolution: z.string().trim().min(2),
      refreshRateHz: positiveIntSchema,
      panelType: z.string().trim().min(2),
      connectivity: stringArraySchema,
    })
    .passthrough(),
  keyboard: z
    .object({
      layout: z.string().trim().min(1).optional(),
      switchType: z.string().trim().min(1).optional(),
      connectivity: z.string().trim().min(1).optional(),
    })
    .passthrough(),
  mouse: z
    .object({
      sensorDpi: positiveIntSchema.optional(),
      connectivity: z.string().trim().min(1).optional(),
      weightGrams: positiveNumSchema.optional(),
    })
    .passthrough(),
  headset: z
    .object({
      driverSizeMm: positiveNumSchema.optional(),
      connectivity: z.string().trim().min(1).optional(),
      micType: z.string().trim().max(64).optional(),
    })
    .passthrough(),
  "wifi-adapter": z
    .object({
      wifiStandard: z.string().trim().min(2),
      interface: z.string().trim().min(2),
    })
    .passthrough(),
  "bluetooth-adapter": z
    .object({
      bluetoothVersion: z.string().trim().min(2),
      interface: z.string().trim().min(2),
    })
    .passthrough(),
  ups: z
    .object({
      capacityVa: positiveIntSchema,
      outputWatts: positiveIntSchema,
      waveType: z.string().trim().min(2).optional(),
    })
    .passthrough(),
  os: z
    .object({
      edition: z.string().trim().min(2),
      licenseType: z.string().trim().max(40).optional(),
      architecture: z.string().trim().default("64-bit"),
    })
    .passthrough(),
  accessories: z
    .object({
      subCategory: z.string().trim().max(80).optional(),
      compatibilityNotes: z.string().trim().max(300).optional(),
    })
    .passthrough(),
};

export interface CoreComponentFields {
  socket?: string | null;
  ddrGeneration?: string | null;
  formFactor?: string | null;
  tdpWatts?: number | null;
  peakWatts?: number | null;
  wattageRating?: number | null;
  hasIgpu?: boolean | null;
  lengthMm?: number | null;
  heightMm?: number | null;
}

export interface CompatibilityReadiness {
  ready: boolean;
  missingAttributes: string[];
}

/**
 * Validates structured specifications JSON against category rules without inventing specs.
 */
export function validateSpecsForCategory(
  categorySlug: string,
  specs: Record<string, unknown>,
): Record<string, unknown> {
  assertNoCommercialFields(specs);
  const schema = CATEGORY_SPEC_SCHEMAS[categorySlug];
  if (!schema) {
    return specs;
  }

  const parsed = schema.safeParse(specs);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const path = firstIssue?.path.join(".") || "specs";
    throw new AppError(
      "VALIDATION_ERROR",
      `Invalid technical specification (${path}): ${firstIssue?.message ?? "check required fields."}`,
      400,
    );
  }
  return parsed.data as Record<string, unknown>;
}

/**
 * Task 9: Evaluates whether required attributes for the upcoming Phase 16 compatibility & PSU engines
 * are present, reporting missing fields honestly.
 */
export function assessCompatibilityReadiness(
  categorySlug: string,
  core: CoreComponentFields,
  specs: Record<string, unknown>,
): CompatibilityReadiness {
  const missing: string[] = [];

  switch (categorySlug) {
    case "processor":
      if (!core.socket?.trim()) missing.push("socket");
      if (core.tdpWatts == null) missing.push("tdpWatts");
      if (core.hasIgpu == null) missing.push("hasIgpu");
      if (!Array.isArray(specs.supportedRamTypes) || specs.supportedRamTypes.length === 0) {
        missing.push("specs.supportedRamTypes");
      }
      break;
    case "motherboard":
      if (!core.socket?.trim()) missing.push("socket");
      if (!core.ddrGeneration?.trim()) missing.push("ddrGeneration");
      if (!core.formFactor?.trim()) missing.push("formFactor");
      if (typeof specs.ramSlots !== "number") missing.push("specs.ramSlots");
      if (typeof specs.maxRamGb !== "number") missing.push("specs.maxRamGb");
      break;
    case "ram":
      if (!core.ddrGeneration?.trim()) missing.push("ddrGeneration");
      if (typeof specs.totalCapacityGb !== "number") missing.push("specs.totalCapacityGb");
      if (typeof specs.frequencyMhz !== "number") missing.push("specs.frequencyMhz");
      break;
    case "gpu":
      if (core.lengthMm == null) missing.push("lengthMm");
      if (core.tdpWatts == null) missing.push("tdpWatts");
      if (!Array.isArray(specs.powerConnectors) || specs.powerConnectors.length === 0) {
        missing.push("specs.powerConnectors");
      }
      break;
    case "psu":
      if (core.wattageRating == null) missing.push("wattageRating");
      if (!core.formFactor?.trim()) missing.push("formFactor");
      break;
    case "ssd":
    case "hdd":
      if (!core.formFactor?.trim()) missing.push("formFactor");
      if (typeof specs.interface !== "string" || !specs.interface.trim()) {
        missing.push("specs.interface");
      }
      if (typeof specs.capacityGb !== "number") missing.push("specs.capacityGb");
      break;
    case "cabinet":
      if (
        !Array.isArray(specs.supportedMoboFormFactors) ||
        specs.supportedMoboFormFactors.length === 0
      ) {
        missing.push("specs.supportedMoboFormFactors");
      }
      if (typeof specs.maxGpuLengthMm !== "number") missing.push("specs.maxGpuLengthMm");
      if (typeof specs.maxCpuCoolerHeightMm !== "number") {
        missing.push("specs.maxCpuCoolerHeightMm");
      }
      break;
    case "cpu-cooler":
      if (!Array.isArray(specs.supportedSockets) || specs.supportedSockets.length === 0) {
        missing.push("specs.supportedSockets");
      }
      if (specs.coolerType === "AIR" && core.heightMm == null) {
        missing.push("heightMm");
      }
      if (specs.coolerType === "AIO" && typeof specs.radiatorSizeMm !== "number") {
        missing.push("specs.radiatorSizeMm");
      }
      break;
    default:
      break;
  }

  return {
    ready: missing.length === 0,
    missingAttributes: missing,
  };
}

export function assertNoCommercialFields(payload: unknown): void {
  const forbidden = findForbiddenCommercialKeys(payload);
  if (forbidden.length > 0) {
    throw new AppError(
      "COMMERCIAL_PRIVACY_VIOLATION",
      "Master hardware catalogue records must not store commercial pricing or margin fields.",
      400,
      { rejectedKeys: forbidden },
    );
  }
}

export const componentUpsertSchema = z
  .object({
    categoryId: uuidSchema,
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(2)
      .max(180)
      .regex(slugRegex, "Use lowercase letters, numbers, and hyphens."),
    skuCode: z.string().trim().min(2, "SKU / Model identifier is required.").max(120),
    brand: z.string().trim().min(1, "Manufacturer is required.").max(80),
    modelName: z.string().trim().min(2, "Model name is required.").max(200),
    shortSpecSummary: z.string().trim().max(255).optional().nullable(),
    description: z.string().trim().max(3000).optional().nullable(),
    warrantyText: z.string().trim().max(120).optional().nullable(),
    socket: z.string().trim().max(40).optional().nullable(),
    ddrGeneration: z.string().trim().max(16).optional().nullable(),
    formFactor: z.string().trim().max(40).optional().nullable(),
    tdpWatts: nonNegIntSchema.optional().nullable(),
    peakWatts: nonNegIntSchema.optional().nullable(),
    wattageRating: positiveIntSchema.optional().nullable(),
    hasIgpu: z.boolean().optional().nullable(),
    lengthMm: positiveIntSchema.optional().nullable(),
    heightMm: positiveIntSchema.optional().nullable(),
    specs: z.record(z.string(), z.unknown()).default({}),
    isActive: z.boolean().default(true),
  })
  .strip();

export const componentApprovalActionSchema = z
  .object({
    action: z.enum(["APPROVE", "REJECT", "ARCHIVE", "ACTIVATE", "DEACTIVATE"]),
    reason: z.string().trim().max(500).optional(),
  })
  .strip()
  .superRefine((data, ctx) => {
    if (data.action === "REJECT" && (!data.reason || data.reason.trim().length < 5)) {
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message: "Provide a rejection reason of at least 5 characters.",
      });
    }
  });

export const adminCatalogueFilterSchema = z
  .object({
    categoryId: uuidSchema.optional(),
    approvalStatus: z
      .enum(["ALL", "APPROVED", "PENDING_APPROVAL", "REJECTED", "ARCHIVED"])
      .default("ALL"),
    brand: safeSearchQuerySchema.optional(),
    q: safeSearchQuerySchema.optional(),
    incompleteOnly: z.coerce.boolean().default(false),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(48).default(20),
  })
  .strip();

export const PUBLIC_COMPONENT_SORT_OPTIONS = [
  "brand_asc",
  "brand_desc",
  "model_asc",
  "wattage_desc",
  "tdp_asc",
  "newest",
] as const;

export const publicCatalogueQuerySchema = z
  .object({
    category: z.string().trim().max(64).optional(),
    brand: safeSearchQuerySchema.optional(),
    socket: z.string().trim().max(40).optional(),
    ddr: z.string().trim().max(16).optional(),
    formFactor: z.string().trim().max(40).optional(),
    chipset: safeSearchQuerySchema.optional(),
    minCapacityGb: z.coerce.number().int().positive().optional(),
    minWattage: z.coerce.number().int().positive().optional(),
    minVramGb: z.coerce.number().int().positive().optional(),
    storageInterface: safeSearchQuerySchema.optional(),
    coolerType: z.enum(["ALL", "AIR", "AIO", "CUSTOM_LOOP"]).default("ALL"),
    availability: z.enum(["ALL", "AVAILABLE_ONLY"]).default("ALL"),
    shop: z.string().trim().min(2).max(120).regex(slugRegex, "Invalid shop identifier.").optional(),
    sort: z.enum(PUBLIC_COMPONENT_SORT_OPTIONS).default("brand_asc"),
    q: safeSearchQuerySchema.optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(36).default(18),
  })
  .strip();

export const componentSelectionValidationSchema = z
  .object({
    componentId: uuidSchema,
    shopSlug: z
      .string()
      .trim()
      .min(2)
      .max(120)
      .regex(slugRegex, "Invalid shop identifier.")
      .optional(),
  })
  .strip();

const FORBIDDEN_PRICE_QUERY_PARAMS = new Set([
  "minPrice",
  "maxPrice",
  "price",
  "min_price",
  "max_price",
  "sort",
]);

/**
 * AUTHZ-12: Explicitly rejects any attempt to filter or sort customer components by price.
 */
export function assertNoPriceSearchParams(searchParams: URLSearchParams): void {
  for (const [key, val] of searchParams.entries()) {
    if (key === "sort" && val.toLowerCase().includes("price")) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Price-based sorting is disabled on customer-facing catalogue endpoints.",
        400,
      );
    }
    if (key !== "sort" && FORBIDDEN_PRICE_QUERY_PARAMS.has(key)) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Price filtering parameters are not permitted on customer endpoints.",
        400,
      );
    }
  }
}

export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;
export type ComponentUpsertInput = z.infer<typeof componentUpsertSchema>;
export type ComponentApprovalActionInput = z.infer<typeof componentApprovalActionSchema>;
