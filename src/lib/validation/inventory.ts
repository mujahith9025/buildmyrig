import { z } from "zod";
import { AppError } from "@/lib/api/errors";
import { safeSearchQuerySchema, uuidSchema } from "@/lib/validation/common";
import type {
  ShopItemAvailability,
  ShopStockStatus,
  StockMovementType,
  StockReservationStatus,
} from "@/types/database.types";

export const SHOP_AVAILABILITY_STATES: readonly ShopItemAvailability[] = [
  "AVAILABLE",
  "LIMITED",
  "OUT_OF_STOCK",
  "TEMPORARILY_UNAVAILABLE",
  "DISCONTINUED",
] as const;

export const SHOP_STOCK_STATUSES: readonly ShopStockStatus[] = [
  "IN_STOCK",
  "LOW_STOCK",
  "ON_ORDER",
  "OUT_OF_STOCK",
] as const;

export const STOCK_MOVEMENT_TYPES: readonly StockMovementType[] = [
  "INITIAL_STOCK",
  "STOCK_RECEIVED",
  "STOCK_ISSUED",
  "STOCK_ADJUSTMENT",
  "STOCK_CORRECTION",
  "STOCK_RESERVATION",
  "RESERVATION_RELEASE",
] as const;

export const STOCK_RESERVATION_STATUSES: readonly StockReservationStatus[] = [
  "ACTIVE",
  "RELEASED",
  "EXPIRED",
  "CANCELLED",
  "CONSUMED",
] as const;

export const STOCK_ADJUSTMENT_OPERATIONS = [
  "INCREASE",
  "REDUCE",
  "CORRECT",
  "SET_OUT_OF_STOCK",
  "RESTORE",
] as const;

export type StockAdjustmentOperation = (typeof STOCK_ADJUSTMENT_OPERATIONS)[number];

const MASTER_SPEC_AND_TENANT_KEYS = new Set([
  "shopId",
  "shop_id",
  "component_id",
  "approvalStatus",
  "approval_status",
  "brand",
  "modelName",
  "model_name",
  "skuCode",
  "sku_code",
  "socket",
  "ddrGeneration",
  "ddr_generation",
  "formFactor",
  "form_factor",
  "tdpWatts",
  "tdp_watts",
  "wattageRating",
  "wattage_rating",
  "lengthMm",
  "length_mm",
  "heightMm",
  "height_mm",
  "specs",
]);

/**
 * Blocks shop owners from attempting to overwrite Shop A -> Shop B ownership or central specs.
 */
export function assertNoMasterSpecTampering(rawBody: unknown): void {
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return;
  }

  for (const key of Object.keys(rawBody as Record<string, unknown>)) {
    if (MASTER_SPEC_AND_TENANT_KEYS.has(key)) {
      throw new AppError(
        "FORBIDDEN",
        `Field '${key}' belongs to platform governance or the master catalogue and cannot be modified via shop inventory.`,
        403,
      );
    }
  }
}

export const commercialFieldsSchema = z
  .object({
    purchasePricePaise: z.coerce.number().int().min(0).nullable().optional(),
    internalSellingPricePaise: z.coerce.number().int().min(0).nullable().optional(),
    targetMarginBps: z.coerce.number().int().min(-10000).max(500000).nullable().optional(),
    supplierNote: z.string().trim().max(400).nullable().optional(),
  })
  .strip();

export const addShopComponentSchema = z
  .object({
    componentId: uuidSchema,
    availabilityStatus: z.enum(SHOP_AVAILABILITY_STATES).default("AVAILABLE"),
    stockStatus: z.enum(SHOP_STOCK_STATUSES).default("IN_STOCK"),
    shopSku: z
      .string()
      .trim()
      .max(120)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    leadTimeNote: z
      .string()
      .trim()
      .max(120)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    internalNotes: z
      .string()
      .trim()
      .max(500)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    stockQuantity: z.coerce.number().int().min(0).max(100_000).optional(),
    minStockThreshold: z.coerce.number().int().min(0).max(10_000).default(2),
    maxStockThreshold: z.coerce.number().int().min(0).max(100_000).nullable().optional(),
    commercial: commercialFieldsSchema.optional(),
  })
  .strip();

export const updateShopComponentSchema = z
  .object({
    availabilityStatus: z.enum(SHOP_AVAILABILITY_STATES).optional(),
    stockStatus: z.enum(SHOP_STOCK_STATUSES).optional(),
    isEnabled: z.boolean().optional(),
    shopSku: z
      .string()
      .trim()
      .max(120)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    leadTimeNote: z
      .string()
      .trim()
      .max(120)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    internalNotes: z
      .string()
      .trim()
      .max(500)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    minStockThreshold: z.coerce.number().int().min(0).max(10_000).optional(),
    maxStockThreshold: z.coerce.number().int().min(0).max(100_000).nullable().optional(),
    commercial: commercialFieldsSchema.optional(),
  })
  .strip();

export function deriveAvailabilityFromStock(params: {
  stockQuantity: number;
  reservedQuantity: number;
  minStockThreshold: number;
  requestedAvailability?: ShopItemAvailability;
  currentIsEnabled?: boolean;
}): {
  availableQuantity: number;
  availabilityStatus: ShopItemAvailability;
  stockStatus: ShopStockStatus;
  isEnabled: boolean;
  isLowStock: boolean;
} {
  if (params.stockQuantity < 0 || !Number.isInteger(params.stockQuantity)) {
    throw new AppError("VALIDATION_ERROR", "Stock quantity must be a non-negative integer.", 400);
  }
  if (params.reservedQuantity < 0 || !Number.isInteger(params.reservedQuantity)) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Reserved quantity must be a non-negative integer.",
      400,
    );
  }
  if (params.reservedQuantity > params.stockQuantity) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Reserved quantity cannot exceed total physical stock quantity.",
      400,
    );
  }
  if (params.minStockThreshold < 0 || !Number.isInteger(params.minStockThreshold)) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Minimum stock threshold must be a non-negative integer.",
      400,
    );
  }

  const availableQuantity = Math.max(0, params.stockQuantity - params.reservedQuantity);
  const requested = params.requestedAvailability;

  if (requested === "DISCONTINUED") {
    return {
      availableQuantity,
      availabilityStatus: "DISCONTINUED",
      stockStatus: "OUT_OF_STOCK",
      isEnabled: false,
      isLowStock: false,
    };
  }

  if (requested === "TEMPORARILY_UNAVAILABLE") {
    return {
      availableQuantity,
      availabilityStatus: "TEMPORARILY_UNAVAILABLE",
      stockStatus:
        availableQuantity === 0
          ? "OUT_OF_STOCK"
          : availableQuantity <= params.minStockThreshold
            ? "LOW_STOCK"
            : "IN_STOCK",
      isEnabled: params.currentIsEnabled ?? true,
      isLowStock: availableQuantity > 0 && availableQuantity <= params.minStockThreshold,
    };
  }

  if (availableQuantity === 0) {
    if (requested === "AVAILABLE" || requested === "LIMITED") {
      throw new AppError(
        "VALIDATION_ERROR",
        "Zero available quantity cannot be marked Available or Limited.",
        400,
      );
    }
    return {
      availableQuantity: 0,
      availabilityStatus: "OUT_OF_STOCK",
      stockStatus: "OUT_OF_STOCK",
      isEnabled: params.currentIsEnabled ?? true,
      isLowStock: false,
    };
  }

  if (availableQuantity <= params.minStockThreshold) {
    return {
      availableQuantity,
      availabilityStatus: "LIMITED",
      stockStatus: "LOW_STOCK",
      isEnabled: true,
      isLowStock: true,
    };
  }

  return {
    availableQuantity,
    availabilityStatus: requested === "LIMITED" ? "LIMITED" : "AVAILABLE",
    stockStatus: "IN_STOCK",
    isEnabled: true,
    isLowStock: false,
  };
}

export const stockAdjustmentSchema = z
  .object({
    inventoryId: uuidSchema,
    operation: z.enum(STOCK_ADJUSTMENT_OPERATIONS),
    quantity: z.coerce.number().int().min(0).max(100_000),
    expectedVersion: z.coerce.number().int().min(1).optional(),
    reason: z.string().trim().min(3, "Reason for stock movement is required.").max(300),
    referenceType: z.string().trim().max(60).optional(),
    referenceId: z.string().trim().max(120).optional(),
    requestedAvailability: z.enum(SHOP_AVAILABILITY_STATES).optional(),
  })
  .strip();

export const thresholdUpdateSchema = z
  .object({
    inventoryId: uuidSchema,
    minStockThreshold: z.coerce.number().int().min(0).max(10_000),
    maxStockThreshold: z.coerce.number().int().min(0).max(100_000).nullable().optional(),
  })
  .strip()
  .refine(
    (d) =>
      d.maxStockThreshold === undefined ||
      d.maxStockThreshold === null ||
      d.maxStockThreshold >= d.minStockThreshold,
    {
      message: "Maximum stock threshold must be greater than or equal to minimum threshold.",
      path: ["maxStockThreshold"],
    },
  );

export const createReservationSchema = z
  .object({
    inventoryId: uuidSchema,
    quantity: z.coerce.number().int().min(1).max(1000),
    enquiryId: uuidSchema.optional().nullable(),
    buildReference: z.string().trim().max(120).optional().nullable(),
    reason: z.string().trim().min(3, "Reservation reason is required.").max(300),
    expiresInHours: z.coerce.number().int().min(1).max(720).optional().nullable(),
  })
  .strip();

export const releaseReservationSchema = z
  .object({
    action: z.enum(["RELEASE", "CANCEL", "CONSUME"]),
    reason: z.string().trim().min(3, "Reason is required.").max(300),
  })
  .strip();

export const bulkInventoryUpdateSchema = z
  .object({
    updates: z
      .array(
        z
          .object({
            inventoryId: uuidSchema,
            operation: z.enum(["INCREASE", "REDUCE", "CORRECT", "SET_OUT_OF_STOCK"]).optional(),
            quantity: z.coerce.number().int().min(0).max(100_000).optional(),
            minStockThreshold: z.coerce.number().int().min(0).max(10_000).optional(),
            availabilityStatus: z.enum(SHOP_AVAILABILITY_STATES).optional(),
            isEnabled: z.boolean().optional(),
            reason: z.string().trim().min(3).max(200),
          })
          .strip(),
      )
      .min(1, "Select at least one inventory item.")
      .max(100, "Maximum 100 items per bulk operation."),
  })
  .strip();

export const stockMovementFilterSchema = z
  .object({
    inventoryId: uuidSchema.optional(),
    movementType: z.enum(["ALL", ...STOCK_MOVEMENT_TYPES]).default("ALL"),
    q: safeSearchQuerySchema.optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strip();

export const stockReservationFilterSchema = z
  .object({
    status: z.enum(["ALL", ...STOCK_RESERVATION_STATUSES]).default("ALL"),
    inventoryId: uuidSchema.optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strip();

export const csvImportRequestSchema = z
  .object({
    csvText: z.string().trim().min(10, "CSV content is required.").max(500_000),
    mode: z.enum(["PREVIEW", "APPLY"]).default("PREVIEW"),
    defaultReason: z.string().trim().min(3).max(200).default("Bulk CSV stock synchronization"),
  })
  .strip();

/**
 * Prevents contradictory state combinations (e.g. AVAILABLE while stock is OUT_OF_STOCK,
 * or leaving a DISCONTINUED SKU active on the storefront).
 */
export function validateInventoryStateConsistency(params: {
  availabilityStatus: ShopItemAvailability;
  stockStatus: ShopStockStatus;
  isEnabled: boolean;
}): { availabilityStatus: ShopItemAvailability; stockStatus: ShopStockStatus; isEnabled: boolean } {
  if (params.availabilityStatus === "DISCONTINUED") {
    return {
      availabilityStatus: "DISCONTINUED",
      stockStatus: "OUT_OF_STOCK",
      isEnabled: false,
    };
  }

  if (
    (params.availabilityStatus === "AVAILABLE" || params.availabilityStatus === "LIMITED") &&
    params.stockStatus === "OUT_OF_STOCK"
  ) {
    throw new AppError(
      "VALIDATION_ERROR",
      "A component marked Available or Limited cannot simultaneously have stock status Out of Stock.",
      400,
    );
  }

  return params;
}

export const shopInventoryFilterSchema = z
  .object({
    categoryId: uuidSchema.optional(),
    brand: safeSearchQuerySchema.optional(),
    availabilityStatus: z.enum(["ALL", ...SHOP_AVAILABILITY_STATES]).default("ALL"),
    stockStatus: z.enum(["ALL", ...SHOP_STOCK_STATUSES]).default("ALL"),
    lowStockOnly: z.coerce.boolean().default(false),
    enabledOnly: z.coerce.boolean().default(false),
    q: safeSearchQuerySchema.optional(),
    sort: z
      .enum(["updated_desc", "brand_asc", "availability", "stock_asc"])
      .default("updated_desc"),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(48).default(20),
  })
  .strip();

export const customerShopCatalogueQuerySchema = z
  .object({
    category: z.string().trim().max(64).optional(),
    brand: safeSearchQuerySchema.optional(),
    socket: z.string().trim().max(40).optional(),
    ddr: z.string().trim().max(16).optional(),
    formFactor: z.string().trim().max(40).optional(),
    q: safeSearchQuerySchema.optional(),
    includeOutOfStock: z.coerce.boolean().default(false),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(36).default(18),
  })
  .strip();

export type AddShopComponentInput = z.infer<typeof addShopComponentSchema>;
export type UpdateShopComponentInput = z.infer<typeof updateShopComponentSchema>;
export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;
export type ThresholdUpdateInput = z.infer<typeof thresholdUpdateSchema>;
export type CreateReservationInput = z.infer<typeof createReservationSchema>;
export type ReleaseReservationInput = z.infer<typeof releaseReservationSchema>;
export type BulkInventoryUpdateInput = z.infer<typeof bulkInventoryUpdateSchema>;
