import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { assertShopPermission } from "@/lib/auth/permissions";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  deriveAvailabilityFromStock,
  SHOP_AVAILABILITY_STATES,
  type BulkInventoryUpdateInput,
  type CreateReservationInput,
  type ReleaseReservationInput,
  type StockAdjustmentInput,
  type ThresholdUpdateInput,
} from "@/lib/validation/inventory";
import { dispatchNotification } from "@/services/notification.service";
import {
  getShopInventoryDashboard,
  hydrateShopInventoryRows,
  type ShopInventoryItemView,
} from "@/services/shop-inventory.service";
import type {
  ComponentRow,
  Database,
  ShopComponentRow,
  ShopItemAvailability,
  ShopMemberRow,
  StockMovementRow,
  StockMovementType,
  StockReservationRow,
  StockReservationStatus,
} from "@/types/database.types";

export interface ShopStockDeps {
  adminClient?: SupabaseClient<Database>;
  now?: Date;
}

export interface StockMovementView extends StockMovementRow {
  component: Pick<ComponentRow, "id" | "sku_code" | "brand" | "model_name"> | null;
  actorName: string | null;
}

export interface StockReservationView extends StockReservationRow {
  component: Pick<ComponentRow, "id" | "sku_code" | "brand" | "model_name"> | null;
  availableAfterRelease: number | null;
}

export interface CsvImportValidatedRow {
  rowNumber: number;
  skuCode: string;
  inventoryId: string;
  componentName: string;
  currentStock: number;
  newStock: number;
  reservedQuantity: number;
  minStockThreshold: number;
  maxStockThreshold: number | null;
  availabilityStatus: ShopItemAvailability;
  reason: string;
}

export interface CsvImportRejectedRow {
  rowNumber: number;
  rawSku: string;
  reason: string;
}

export interface CsvImportPreviewResult {
  mode: "PREVIEW" | "APPLY";
  totalRows: number;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
  appliedCount: number;
  validRows: CsvImportValidatedRow[];
  invalidRows: CsvImportRejectedRow[];
  duplicateRows: CsvImportRejectedRow[];
}

export type ShopInventoryReportType =
  | "STOCK_SUMMARY"
  | "LOW_STOCK"
  | "OUT_OF_STOCK"
  | "MOVEMENT_HISTORY"
  | "CATEGORY_WISE"
  | "RECENTLY_UPDATED"
  | "RESERVED_STOCK";

export interface ShopInventoryReportDto {
  generatedAt: string;
  summary: {
    totalSkus: number;
    totalPhysicalUnits: number;
    totalReservedUnits: number;
    totalAvailableUnits: number;
    availableSkus: number;
    limitedSkus: number;
    lowStockSkus: number;
    outOfStockSkus: number;
    temporarilyUnavailableSkus: number;
    discontinuedSkus: number;
    activeReservationsCount: number;
  };
  lowStockItems: ShopInventoryItemView[];
  outOfStockItems: ShopInventoryItemView[];
  recentlyUpdatedItems: ShopInventoryItemView[];
  categoryBreakdown: Array<{
    categoryId: string;
    categoryName: string;
    categorySlug: string;
    skuCount: number;
    totalPhysicalUnits: number;
    totalReservedUnits: number;
    totalAvailableUnits: number;
    lowStockCount: number;
    outOfStockCount: number;
  }>;
  recentMovements: StockMovementView[];
  activeReservations: StockReservationView[];
}

function getAdmin(deps?: ShopStockDeps) {
  return deps?.adminClient ?? getSupabaseAdminClient();
}

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

async function maybeDispatchLowStockAlerts(
  admin: SupabaseClient<Database>,
  shopId: string,
  item: {
    inventoryId: string;
    componentId: string;
    componentLabel: string;
    availableQuantity: number;
    minStockThreshold: number;
    availabilityStatus: ShopItemAvailability;
  },
): Promise<void> {
  if (item.availabilityStatus === "DISCONTINUED") return;
  const isOut = item.availableQuantity === 0;
  const isLow = !isOut && item.availableQuantity <= item.minStockThreshold;
  if (!isOut && !isLow) return;

  try {
    const { data: members } = await admin
      .from("shop_members")
      .select("user_id, member_role, is_active")
      .eq("shop_id", shopId)
      .eq("is_active", true)
      .in("member_role", ["OWNER", "MANAGER"]);

    const recipientIds = Array.from(
      new Set(((members ?? []) as Array<Pick<ShopMemberRow, "user_id">>).map((m) => m.user_id)),
    );
    if (recipientIds.length === 0) return;

    const bucket = new Date().toISOString().slice(0, 10);
    await Promise.all(
      recipientIds.map((userId) =>
        dispatchNotification(admin, {
          userId,
          targetRole: "SHOP_OWNER",
          eventType: isOut ? "SHOP_STOCK_DEPLETED" : "SHOP_LOW_STOCK_ALERT",
          title: isOut
            ? `Out of Stock: ${item.componentLabel}`
            : `Low Stock Alert: ${item.componentLabel}`,
          body: isOut
            ? `${item.componentLabel} has 0 available units left and has been marked Out of Stock.`
            : `${item.componentLabel} has ${item.availableQuantity} available unit(s) (threshold: ${item.minStockThreshold}).`,
          entityType: "shop_components",
          entityId: item.inventoryId,
          dedupeKey: `${isOut ? "out" : "low"}:${item.inventoryId}:${bucket}:${item.availableQuantity}`,
          destinationUrl: "/shop/inventory",
          metadata: {
            shopId,
            componentId: item.componentId,
            availableQuantity: item.availableQuantity,
            minStockThreshold: item.minStockThreshold,
          },
        }),
      ),
    );
  } catch {
    // Notifications are best-effort and must not abort committed stock movements
  }
}

async function resolveItemName(
  admin: SupabaseClient<Database>,
  componentId: string,
): Promise<string> {
  const { data } = await admin
    .from("components")
    .select("brand, model_name")
    .eq("id", componentId)
    .maybeSingle();
  return data ? `${data.brand} ${data.model_name}` : "Component";
}

export async function adjustShopStockQuantity(
  context: AuthenticatedContext,
  input: StockAdjustmentInput,
  deps?: ShopStockDeps,
): Promise<ShopInventoryItemView> {
  const scoped = assertShopPermission(context, "SHOP_INVENTORY_MANAGE");
  const admin = getAdmin(deps);
  const nowIso = (deps?.now ?? new Date()).toISOString();

  const { data: existing } = await admin
    .from("shop_components")
    .select("*")
    .eq("id", input.inventoryId)
    .eq("shop_id", scoped.shopId)
    .maybeSingle();

  if (!existing) {
    throw new AppError("NOT_FOUND", "Inventory item not found in your shop.", 404);
  }

  const currentStock =
    typeof existing.stock_quantity === "number"
      ? existing.stock_quantity
      : existing.availability_status === "OUT_OF_STOCK" ||
          existing.availability_status === "DISCONTINUED"
        ? 0
        : existing.availability_status === "LIMITED"
          ? 2
          : 5;
  const reservedQty =
    typeof existing.reserved_quantity === "number" ? existing.reserved_quantity : 0;
  const minThreshold =
    typeof existing.min_stock_threshold === "number" ? existing.min_stock_threshold : 2;
  const currentVersion = typeof existing.version === "number" ? existing.version : 1;

  if (input.expectedVersion !== undefined && input.expectedVersion !== currentVersion) {
    throw new AppError(
      "CONFLICT",
      "This inventory item was modified concurrently by another session. Refresh and retry.",
      409,
    );
  }

  let newStock = currentStock;
  let movementType: StockMovementType = "STOCK_ADJUSTMENT";
  let movementQty = input.quantity;
  let requestedAvail = input.requestedAvailability;

  switch (input.operation) {
    case "INCREASE": {
      if (input.quantity <= 0) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Stock increase quantity must be greater than 0.",
          400,
        );
      }
      newStock = currentStock + input.quantity;
      movementType = "STOCK_RECEIVED";
      break;
    }
    case "REDUCE": {
      if (input.quantity <= 0) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Stock reduction quantity must be greater than 0.",
          400,
        );
      }
      newStock = currentStock - input.quantity;
      if (newStock < 0) {
        throw new AppError(
          "VALIDATION_ERROR",
          `Cannot reduce stock by ${input.quantity}; only ${currentStock} physical unit(s) exist.`,
          400,
        );
      }
      if (newStock < reservedQty) {
        throw new AppError(
          "VALIDATION_ERROR",
          `Cannot reduce stock to ${newStock} below ${reservedQty} actively reserved unit(s). Release reservations first.`,
          400,
        );
      }
      movementType = "STOCK_ISSUED";
      break;
    }
    case "CORRECT": {
      if (input.quantity < 0) {
        throw new AppError("VALIDATION_ERROR", "Stock quantity cannot be negative.", 400);
      }
      if (input.quantity < reservedQty) {
        throw new AppError(
          "VALIDATION_ERROR",
          `Corrected stock (${input.quantity}) cannot be less than reserved units (${reservedQty}).`,
          400,
        );
      }
      newStock = input.quantity;
      movementType = "STOCK_CORRECTION";
      movementQty = Math.max(1, Math.abs(newStock - currentStock));
      break;
    }
    case "SET_OUT_OF_STOCK": {
      if (reservedQty > 0) {
        throw new AppError(
          "VALIDATION_ERROR",
          `Cannot mark out of stock with ${reservedQty} reserved unit(s). Release active reservations first.`,
          400,
        );
      }
      newStock = 0;
      movementType = "STOCK_ADJUSTMENT";
      movementQty = Math.max(1, currentStock);
      requestedAvail = "OUT_OF_STOCK";
      break;
    }
    case "RESTORE": {
      const targetQty =
        input.quantity > 0 ? currentStock + input.quantity : Math.max(currentStock, 1);
      newStock = targetQty;
      movementType = "STOCK_RECEIVED";
      movementQty = Math.max(1, targetQty - currentStock);
      requestedAvail = requestedAvail ?? "AVAILABLE";
      break;
    }
  }

  const derived = deriveAvailabilityFromStock({
    stockQuantity: newStock,
    reservedQuantity: reservedQty,
    minStockThreshold: minThreshold,
    requestedAvailability: requestedAvail,
    currentIsEnabled: existing.is_enabled,
  });

  // Optimistic CAS update scoped strictly to shop_id & version
  let updateQuery = admin
    .from("shop_components")
    .update({
      stock_quantity: newStock,
      reserved_quantity: reservedQty,
      availability_status: derived.availabilityStatus,
      stock_status: derived.stockStatus,
      is_enabled: derived.isEnabled,
      version: currentVersion + 1,
      last_stock_update_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", existing.id)
    .eq("shop_id", scoped.shopId);

  if (typeof existing.version === "number") {
    updateQuery = updateQuery.eq("version", currentVersion);
  }

  const { data: updated, error } = await updateQuery.select("*").maybeSingle();
  if (error || !updated) {
    throw new AppError(
      "CONFLICT",
      "Concurrent stock modification detected or database update failed. Refresh and retry.",
      409,
    );
  }

  const { error: movError } = await admin.from("stock_movements").insert({
    shop_id: scoped.shopId,
    inventory_id: existing.id,
    component_id: existing.component_id,
    movement_type: movementType,
    quantity: movementQty,
    previous_stock: currentStock,
    new_stock: newStock,
    previous_reserved: reservedQty,
    new_reserved: reservedQty,
    reason: input.reason,
    reference_type: input.referenceType ?? "MANUAL",
    reference_id: input.referenceId ?? null,
    performed_by: context.userId,
    created_at: nowIso,
  });

  if (movError) {
    throw new AppError("INTERNAL_ERROR", "Unable to record stock movement ledger entry.", 500);
  }

  await admin.from("audit_logs").insert({
    actor_user_id: context.userId,
    actor_role: context.role,
    action: "SHOP_STOCK_ADJUSTED",
    entity_type: "shop_components",
    entity_id: existing.id,
    before_state: {
      stock_quantity: currentStock,
      reserved_quantity: reservedQty,
      availability_status: existing.availability_status,
    },
    after_state: {
      operation: input.operation,
      stock_quantity: newStock,
      available_quantity: derived.availableQuantity,
      availability_status: derived.availabilityStatus,
      reason: input.reason,
    },
  });

  const componentLabel = await resolveItemName(admin, existing.component_id);
  await maybeDispatchLowStockAlerts(admin, scoped.shopId, {
    inventoryId: existing.id,
    componentId: existing.component_id,
    componentLabel,
    availableQuantity: derived.availableQuantity,
    minStockThreshold: minThreshold,
    availabilityStatus: derived.availabilityStatus,
  });

  const [view] = await hydrateShopInventoryRows(admin, [updated], true);
  return view!;
}

export async function updateShopStockThresholds(
  context: AuthenticatedContext,
  input: ThresholdUpdateInput,
  deps?: ShopStockDeps,
): Promise<ShopInventoryItemView> {
  const scoped = assertShopPermission(context, "SHOP_INVENTORY_MANAGE");
  const admin = getAdmin(deps);
  const nowIso = (deps?.now ?? new Date()).toISOString();

  const { data: existing } = await admin
    .from("shop_components")
    .select("*")
    .eq("id", input.inventoryId)
    .eq("shop_id", scoped.shopId)
    .maybeSingle();

  if (!existing) {
    throw new AppError("NOT_FOUND", "Inventory item not found in your shop.", 404);
  }

  const currentStock =
    typeof existing.stock_quantity === "number"
      ? existing.stock_quantity
      : existing.availability_status === "OUT_OF_STOCK"
        ? 0
        : 5;
  const reservedQty =
    typeof existing.reserved_quantity === "number" ? existing.reserved_quantity : 0;

  const derived = deriveAvailabilityFromStock({
    stockQuantity: currentStock,
    reservedQuantity: reservedQty,
    minStockThreshold: input.minStockThreshold,
    requestedAvailability:
      existing.availability_status === "DISCONTINUED" ||
      existing.availability_status === "TEMPORARILY_UNAVAILABLE"
        ? existing.availability_status
        : undefined,
    currentIsEnabled: existing.is_enabled,
  });

  const { data: updated, error } = await admin
    .from("shop_components")
    .update({
      min_stock_threshold: input.minStockThreshold,
      max_stock_threshold: input.maxStockThreshold ?? null,
      availability_status: derived.availabilityStatus,
      stock_status: derived.stockStatus,
      is_enabled: derived.isEnabled,
      updated_at: nowIso,
    })
    .eq("id", existing.id)
    .eq("shop_id", scoped.shopId)
    .select("*")
    .single();

  if (error || !updated) {
    throw new AppError("INTERNAL_ERROR", "Unable to update stock thresholds.", 500);
  }

  await admin.from("audit_logs").insert({
    actor_user_id: context.userId,
    actor_role: context.role,
    action: "SHOP_STOCK_THRESHOLDS_UPDATED",
    entity_type: "shop_components",
    entity_id: existing.id,
    before_state: {
      min_stock_threshold: existing.min_stock_threshold ?? 2,
      max_stock_threshold: existing.max_stock_threshold ?? null,
    },
    after_state: {
      min_stock_threshold: input.minStockThreshold,
      max_stock_threshold: input.maxStockThreshold ?? null,
      availability_status: derived.availabilityStatus,
    },
  });

  const componentLabel = await resolveItemName(admin, existing.component_id);
  await maybeDispatchLowStockAlerts(admin, scoped.shopId, {
    inventoryId: existing.id,
    componentId: existing.component_id,
    componentLabel,
    availableQuantity: derived.availableQuantity,
    minStockThreshold: input.minStockThreshold,
    availabilityStatus: derived.availabilityStatus,
  });

  const [view] = await hydrateShopInventoryRows(admin, [updated], true);
  return view!;
}

export async function listShopStockMovements(
  context: AuthenticatedContext,
  filter: {
    inventoryId?: string;
    movementType?: StockMovementType | "ALL";
    q?: string;
    page?: number;
    pageSize?: number;
  } = {},
  deps?: ShopStockDeps,
) {
  const scoped = assertShopPermission(context, "SHOP_DASHBOARD_VIEW");
  const admin = getAdmin(deps);
  const page = filter.page ?? 1;
  const pageSize = filter.pageSize ?? 20;

  let query = admin
    .from("stock_movements")
    .select("*", { count: "exact" })
    .eq("shop_id", scoped.shopId)
    .order("created_at", { ascending: false });

  if (filter.inventoryId) {
    query = query.eq("inventory_id", filter.inventoryId);
  }
  if (filter.movementType && filter.movementType !== "ALL") {
    query = query.eq("movement_type", filter.movementType);
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const { data: rows, count, error } = await query.range(from, to);
  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to query stock movement history.", 500);
  }

  const movementRows = rows ?? [];
  const compIds = Array.from(new Set(movementRows.map((m) => m.component_id)));
  const actorIds = Array.from(new Set(movementRows.map((m) => m.performed_by)));

  const [compRes, profRes] = await Promise.all([
    compIds.length > 0
      ? admin.from("components").select("id, sku_code, brand, model_name").in("id", compIds)
      : Promise.resolve({
          data: [] as Array<Pick<ComponentRow, "id" | "sku_code" | "brand" | "model_name">>,
        }),
    actorIds.length > 0
      ? admin.from("profiles").select("id, full_name").in("id", actorIds)
      : Promise.resolve({ data: [] as Array<{ id: string; full_name: string }> }),
  ]);

  const compMap = new Map((compRes.data ?? []).map((c) => [c.id, c]));
  const profMap = new Map((profRes.data ?? []).map((p) => [p.id, p.full_name]));

  let items: StockMovementView[] = movementRows.map((m) => ({
    ...m,
    component: compMap.get(m.component_id) ?? null,
    actorName: profMap.get(m.performed_by) ?? null,
  }));

  if (filter.q?.trim()) {
    const qLower = filter.q.trim().toLowerCase();
    items = items.filter((m) =>
      `${m.reason} ${m.component?.brand ?? ""} ${m.component?.model_name ?? ""} ${m.component?.sku_code ?? ""} ${m.reference_id ?? ""}`
        .toLowerCase()
        .includes(qLower),
    );
  }

  const total = count ?? items.length;
  return {
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function listShopReservations(
  context: AuthenticatedContext,
  filter: {
    status?: StockReservationStatus | "ALL";
    inventoryId?: string;
    page?: number;
    pageSize?: number;
  } = {},
  deps?: ShopStockDeps,
) {
  const scoped = assertShopPermission(context, "SHOP_DASHBOARD_VIEW");
  const admin = getAdmin(deps);
  const page = filter.page ?? 1;
  const pageSize = filter.pageSize ?? 20;

  let query = admin
    .from("stock_reservations")
    .select("*", { count: "exact" })
    .eq("shop_id", scoped.shopId)
    .order("created_at", { ascending: false });

  if (filter.status && filter.status !== "ALL") {
    query = query.eq("status", filter.status);
  }
  if (filter.inventoryId) {
    query = query.eq("inventory_id", filter.inventoryId);
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const { data: rows, count, error } = await query.range(from, to);
  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to query stock reservations.", 500);
  }

  const resRows = rows ?? [];
  const compIds = Array.from(new Set(resRows.map((r) => r.component_id)));
  const { data: comps } =
    compIds.length > 0
      ? await admin.from("components").select("id, sku_code, brand, model_name").in("id", compIds)
      : { data: [] as Array<Pick<ComponentRow, "id" | "sku_code" | "brand" | "model_name">> };
  const compMap = new Map((comps ?? []).map((c) => [c.id, c]));

  const items: StockReservationView[] = resRows.map((r) => ({
    ...r,
    component: compMap.get(r.component_id) ?? null,
    availableAfterRelease: null,
  }));

  const total = count ?? items.length;
  return {
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function createShopStockReservation(
  context: AuthenticatedContext,
  input: CreateReservationInput,
  deps?: ShopStockDeps,
): Promise<{ reservation: StockReservationView; inventory: ShopInventoryItemView }> {
  const scoped = assertShopPermission(context, "SHOP_INVENTORY_MANAGE");
  const admin = getAdmin(deps);
  const now = deps?.now ?? new Date();
  const nowIso = now.toISOString();

  const { data: existing } = await admin
    .from("shop_components")
    .select("*")
    .eq("id", input.inventoryId)
    .eq("shop_id", scoped.shopId)
    .maybeSingle();

  if (!existing) {
    throw new AppError("NOT_FOUND", "Inventory item not found in your shop.", 404);
  }

  if (existing.availability_status === "DISCONTINUED") {
    throw new AppError("VALIDATION_ERROR", "Discontinued components cannot be reserved.", 400);
  }

  if (input.enquiryId) {
    const { data: enquiry } = await admin
      .from("enquiries")
      .select("id, shop_id")
      .eq("id", input.enquiryId)
      .eq("shop_id", scoped.shopId)
      .is("deleted_at", null)
      .maybeSingle();

    if (!enquiry) {
      throw new AppError("NOT_FOUND", "Referenced enquiry does not belong to your shop.", 404);
    }
  }

  const stockQty =
    typeof existing.stock_quantity === "number"
      ? existing.stock_quantity
      : existing.availability_status === "OUT_OF_STOCK"
        ? 0
        : 5;
  const prevReserved =
    typeof existing.reserved_quantity === "number" ? existing.reserved_quantity : 0;
  const availableBefore = Math.max(0, stockQty - prevReserved);
  const minThreshold =
    typeof existing.min_stock_threshold === "number" ? existing.min_stock_threshold : 2;
  const currentVersion = typeof existing.version === "number" ? existing.version : 1;

  if (input.quantity > availableBefore) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Cannot reserve ${input.quantity} unit(s); only ${availableBefore} available unit(s) remain unreserved.`,
      400,
    );
  }

  const nextReserved = prevReserved + input.quantity;
  const derived = deriveAvailabilityFromStock({
    stockQuantity: stockQty,
    reservedQuantity: nextReserved,
    minStockThreshold: minThreshold,
    currentIsEnabled: existing.is_enabled,
  });

  const expiresAt =
    input.expiresInHours && input.expiresInHours > 0
      ? new Date(now.getTime() + input.expiresInHours * 3_600_000).toISOString()
      : null;

  let updateQuery = admin
    .from("shop_components")
    .update({
      stock_quantity: stockQty,
      reserved_quantity: nextReserved,
      availability_status: derived.availabilityStatus,
      stock_status: derived.stockStatus,
      is_enabled: derived.isEnabled,
      version: currentVersion + 1,
      last_stock_update_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", existing.id)
    .eq("shop_id", scoped.shopId);

  if (typeof existing.version === "number") {
    updateQuery = updateQuery.eq("version", currentVersion);
  }

  const { data: updatedInv, error: invErr } = await updateQuery.select("*").maybeSingle();
  if (invErr || !updatedInv) {
    throw new AppError("CONFLICT", "Concurrent stock modification prevented reservation.", 409);
  }

  const { data: reservation, error: resErr } = await admin
    .from("stock_reservations")
    .insert({
      shop_id: scoped.shopId,
      inventory_id: existing.id,
      component_id: existing.component_id,
      enquiry_id: input.enquiryId ?? null,
      build_reference: input.buildReference ?? null,
      reserved_quantity: input.quantity,
      status: "ACTIVE",
      reason: input.reason,
      expires_at: expiresAt,
      created_by: context.userId,
      created_at: nowIso,
      updated_at: nowIso,
    })
    .select("*")
    .single();

  if (resErr || !reservation) {
    throw new AppError("INTERNAL_ERROR", "Unable to create stock reservation.", 500);
  }

  await admin.from("stock_movements").insert({
    shop_id: scoped.shopId,
    inventory_id: existing.id,
    component_id: existing.component_id,
    movement_type: "STOCK_RESERVATION",
    quantity: input.quantity,
    previous_stock: stockQty,
    new_stock: stockQty,
    previous_reserved: prevReserved,
    new_reserved: nextReserved,
    reason: input.reason,
    reference_type: input.enquiryId ? "ENQUIRY" : "RESERVATION",
    reference_id: input.enquiryId ?? reservation.id,
    performed_by: context.userId,
    created_at: nowIso,
  });

  await admin.from("audit_logs").insert({
    actor_user_id: context.userId,
    actor_role: context.role,
    action: "SHOP_STOCK_RESERVED",
    entity_type: "stock_reservations",
    entity_id: reservation.id,
    after_state: {
      inventoryId: existing.id,
      reservedQuantity: input.quantity,
      nextReserved,
      availableQuantity: derived.availableQuantity,
      enquiryId: input.enquiryId ?? null,
    },
  });

  const componentLabel = await resolveItemName(admin, existing.component_id);
  await maybeDispatchLowStockAlerts(admin, scoped.shopId, {
    inventoryId: existing.id,
    componentId: existing.component_id,
    componentLabel,
    availableQuantity: derived.availableQuantity,
    minStockThreshold: minThreshold,
    availabilityStatus: derived.availabilityStatus,
  });

  const [invView] = await hydrateShopInventoryRows(admin, [updatedInv], true);
  return {
    reservation: {
      ...reservation,
      component: invView
        ? {
            id: invView.component.id,
            sku_code: invView.component.sku_code,
            brand: invView.component.brand,
            model_name: invView.component.model_name,
          }
        : null,
      availableAfterRelease: Math.min(stockQty, derived.availableQuantity + input.quantity),
    },
    inventory: invView!,
  };
}

export async function updateShopStockReservationStatus(
  context: AuthenticatedContext,
  reservationId: string,
  input: ReleaseReservationInput,
  deps?: ShopStockDeps,
): Promise<{ reservation: StockReservationView; inventory: ShopInventoryItemView }> {
  const scoped = assertShopPermission(context, "SHOP_INVENTORY_MANAGE");
  const admin = getAdmin(deps);
  const nowIso = (deps?.now ?? new Date()).toISOString();

  const { data: reservation } = await admin
    .from("stock_reservations")
    .select("*")
    .eq("id", reservationId)
    .eq("shop_id", scoped.shopId)
    .maybeSingle();

  if (!reservation) {
    throw new AppError("NOT_FOUND", "Stock reservation not found in your shop.", 404);
  }

  if (reservation.status !== "ACTIVE") {
    throw new AppError(
      "CONFLICT",
      `Reservation is already ${reservation.status.toLowerCase()} and cannot be changed again.`,
      409,
    );
  }

  const { data: existingInv } = await admin
    .from("shop_components")
    .select("*")
    .eq("id", reservation.inventory_id)
    .eq("shop_id", scoped.shopId)
    .maybeSingle();

  if (!existingInv) {
    throw new AppError("NOT_FOUND", "Linked inventory item not found.", 404);
  }

  const prevStock = typeof existingInv.stock_quantity === "number" ? existingInv.stock_quantity : 0;
  const prevReserved =
    typeof existingInv.reserved_quantity === "number" ? existingInv.reserved_quantity : 0;
  const releaseQty = Math.min(reservation.reserved_quantity, prevReserved);
  const nextReserved = Math.max(0, prevReserved - releaseQty);
  const nextStock = input.action === "CONSUME" ? Math.max(0, prevStock - releaseQty) : prevStock;
  const minThreshold =
    typeof existingInv.min_stock_threshold === "number" ? existingInv.min_stock_threshold : 2;
  const currentVersion = typeof existingInv.version === "number" ? existingInv.version : 1;

  const derived = deriveAvailabilityFromStock({
    stockQuantity: nextStock,
    reservedQuantity: nextReserved,
    minStockThreshold: minThreshold,
    requestedAvailability:
      existingInv.availability_status === "DISCONTINUED" ||
      existingInv.availability_status === "TEMPORARILY_UNAVAILABLE"
        ? existingInv.availability_status
        : undefined,
    currentIsEnabled: existingInv.is_enabled,
  });

  const { data: updatedInv, error: invErr } = await admin
    .from("shop_components")
    .update({
      stock_quantity: nextStock,
      reserved_quantity: nextReserved,
      availability_status: derived.availabilityStatus,
      stock_status: derived.stockStatus,
      is_enabled: derived.isEnabled,
      version: currentVersion + 1,
      last_stock_update_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", existingInv.id)
    .eq("shop_id", scoped.shopId)
    .select("*")
    .single();

  if (invErr || !updatedInv) {
    throw new AppError(
      "INTERNAL_ERROR",
      "Unable to update inventory after reservation change.",
      500,
    );
  }

  const nextResStatus: StockReservationStatus =
    input.action === "CONSUME" ? "CONSUMED" : input.action === "CANCEL" ? "CANCELLED" : "RELEASED";

  const { data: updatedRes, error: resErr } = await admin
    .from("stock_reservations")
    .update({
      status: nextResStatus,
      released_by: context.userId,
      released_at: nowIso,
      release_reason: input.reason,
      updated_at: nowIso,
    })
    .eq("id", reservation.id)
    .eq("shop_id", scoped.shopId)
    .select("*")
    .single();

  if (resErr || !updatedRes) {
    throw new AppError("INTERNAL_ERROR", "Unable to update stock reservation status.", 500);
  }

  await admin.from("stock_movements").insert({
    shop_id: scoped.shopId,
    inventory_id: existingInv.id,
    component_id: existingInv.component_id,
    movement_type: input.action === "CONSUME" ? "STOCK_ISSUED" : "RESERVATION_RELEASE",
    quantity: Math.max(1, reservation.reserved_quantity),
    previous_stock: prevStock,
    new_stock: nextStock,
    previous_reserved: prevReserved,
    new_reserved: nextReserved,
    reason: input.reason,
    reference_type: "RESERVATION",
    reference_id: reservation.id,
    performed_by: context.userId,
    created_at: nowIso,
  });

  await admin.from("audit_logs").insert({
    actor_user_id: context.userId,
    actor_role: context.role,
    action: `SHOP_RESERVATION_${nextResStatus}`,
    entity_type: "stock_reservations",
    entity_id: reservation.id,
    after_state: {
      nextStatus: nextResStatus,
      nextStock,
      nextReserved,
      availableQuantity: derived.availableQuantity,
      reason: input.reason,
    },
  });

  const [invView] = await hydrateShopInventoryRows(admin, [updatedInv], true);
  return {
    reservation: {
      ...updatedRes,
      component: invView
        ? {
            id: invView.component.id,
            sku_code: invView.component.sku_code,
            brand: invView.component.brand,
            model_name: invView.component.model_name,
          }
        : null,
      availableAfterRelease: derived.availableQuantity,
    },
    inventory: invView!,
  };
}

export async function releaseExpiredShopReservations(
  context: AuthenticatedContext,
  deps?: ShopStockDeps,
): Promise<{ expiredCount: number; releasedReservationIds: string[] }> {
  const scoped = assertShopPermission(context, "SHOP_INVENTORY_MANAGE");
  const admin = getAdmin(deps);
  const now = deps?.now ?? new Date();
  const nowIso = now.toISOString();

  const { data: activeRows } = await admin
    .from("stock_reservations")
    .select("*")
    .eq("shop_id", scoped.shopId)
    .eq("status", "ACTIVE");

  const expiredRows = (activeRows ?? []).filter(
    (r) => r.expires_at !== null && Date.parse(r.expires_at) <= now.getTime(),
  );

  const releasedIds: string[] = [];
  for (const row of expiredRows) {
    const { data: existingInv } = await admin
      .from("shop_components")
      .select("*")
      .eq("id", row.inventory_id)
      .eq("shop_id", scoped.shopId)
      .maybeSingle();

    if (!existingInv) continue;

    const stockQty =
      typeof existingInv.stock_quantity === "number" ? existingInv.stock_quantity : 0;
    const prevReserved =
      typeof existingInv.reserved_quantity === "number" ? existingInv.reserved_quantity : 0;
    const nextReserved = Math.max(0, prevReserved - Math.min(row.reserved_quantity, prevReserved));
    const minThreshold =
      typeof existingInv.min_stock_threshold === "number" ? existingInv.min_stock_threshold : 2;
    const currentVersion = typeof existingInv.version === "number" ? existingInv.version : 1;

    const derived = deriveAvailabilityFromStock({
      stockQuantity: stockQty,
      reservedQuantity: nextReserved,
      minStockThreshold: minThreshold,
      currentIsEnabled: existingInv.is_enabled,
    });

    await admin
      .from("shop_components")
      .update({
        reserved_quantity: nextReserved,
        availability_status: derived.availabilityStatus,
        stock_status: derived.stockStatus,
        is_enabled: derived.isEnabled,
        version: currentVersion + 1,
        last_stock_update_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", existingInv.id)
      .eq("shop_id", scoped.shopId);

    await admin
      .from("stock_reservations")
      .update({
        status: "EXPIRED",
        released_by: context.userId,
        released_at: nowIso,
        release_reason: "Reservation expired automatically on expiry threshold.",
        updated_at: nowIso,
      })
      .eq("id", row.id)
      .eq("shop_id", scoped.shopId);

    await admin.from("stock_movements").insert({
      shop_id: scoped.shopId,
      inventory_id: existingInv.id,
      component_id: existingInv.component_id,
      movement_type: "RESERVATION_RELEASE",
      quantity: Math.max(1, row.reserved_quantity),
      previous_stock: stockQty,
      new_stock: stockQty,
      previous_reserved: prevReserved,
      new_reserved: nextReserved,
      reason: "Automatic release of expired stock reservation",
      reference_type: "RESERVATION_EXPIRY",
      reference_id: row.id,
      performed_by: context.userId,
      created_at: nowIso,
    });

    releasedIds.push(row.id);
  }

  return {
    expiredCount: releasedIds.length,
    releasedReservationIds: releasedIds,
  };
}

export async function applyBulkInventoryUpdate(
  context: AuthenticatedContext,
  input: BulkInventoryUpdateInput,
  deps?: ShopStockDeps,
): Promise<{
  updatedCount: number;
  failedCount: number;
  results: Array<{ inventoryId: string; status: "UPDATED" | "FAILED"; message: string }>;
}> {
  const scoped = assertShopPermission(context, "SHOP_INVENTORY_MANAGE");
  const admin = getAdmin(deps);
  const results: Array<{ inventoryId: string; status: "UPDATED" | "FAILED"; message: string }> = [];
  let updatedCount = 0;

  for (const item of input.updates) {
    try {
      if (item.operation) {
        await adjustShopStockQuantity(
          context,
          {
            inventoryId: item.inventoryId,
            operation: item.operation,
            quantity: item.quantity ?? 0,
            reason: item.reason,
            referenceType: "BULK_UPDATE",
            requestedAvailability: item.availabilityStatus,
          },
          deps,
        );
      } else if (item.minStockThreshold !== undefined) {
        await updateShopStockThresholds(
          context,
          {
            inventoryId: item.inventoryId,
            minStockThreshold: item.minStockThreshold,
          },
          deps,
        );
      } else if (item.availabilityStatus !== undefined || item.isEnabled !== undefined) {
        const { data: existing } = await admin
          .from("shop_components")
          .select("*")
          .eq("id", item.inventoryId)
          .eq("shop_id", scoped.shopId)
          .maybeSingle();

        if (!existing) {
          throw new AppError("NOT_FOUND", "Inventory item not found in your shop.", 404);
        }

        const stockQty = typeof existing.stock_quantity === "number" ? existing.stock_quantity : 0;
        const reservedQty =
          typeof existing.reserved_quantity === "number" ? existing.reserved_quantity : 0;
        const minThreshold =
          typeof existing.min_stock_threshold === "number" ? existing.min_stock_threshold : 2;
        const derived = deriveAvailabilityFromStock({
          stockQuantity: stockQty,
          reservedQuantity: reservedQty,
          minStockThreshold: minThreshold,
          requestedAvailability: item.availabilityStatus ?? existing.availability_status,
          currentIsEnabled: item.isEnabled ?? existing.is_enabled,
        });

        await admin
          .from("shop_components")
          .update({
            availability_status: derived.availabilityStatus,
            stock_status: derived.stockStatus,
            is_enabled: item.isEnabled ?? derived.isEnabled,
            updated_at: (deps?.now ?? new Date()).toISOString(),
          })
          .eq("id", existing.id)
          .eq("shop_id", scoped.shopId);
      }

      updatedCount += 1;
      results.push({
        inventoryId: item.inventoryId,
        status: "UPDATED",
        message: "Updated successfully.",
      });
    } catch (err) {
      results.push({
        inventoryId: item.inventoryId,
        status: "FAILED",
        message: err instanceof Error ? err.message : "Failed to update item.",
      });
    }
  }

  return {
    updatedCount,
    failedCount: results.length - updatedCount,
    results,
  };
}

export async function processShopInventoryCsvImport(
  context: AuthenticatedContext,
  input: { csvText: string; mode: "PREVIEW" | "APPLY"; defaultReason?: string },
  deps?: ShopStockDeps,
): Promise<CsvImportPreviewResult> {
  const scoped = assertShopPermission(context, "SHOP_INVENTORY_MANAGE");
  const admin = getAdmin(deps);

  const lines = input.csvText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    throw new AppError(
      "VALIDATION_ERROR",
      "CSV must include a header row and at least one data row.",
      400,
    );
  }

  const headers = parseCsvLine(lines[0]!).map((h) => h.toLowerCase());
  const idxSku = headers.findIndex((h) => h === "sku_code" || h === "sku" || h === "master_sku");
  const idxQty = headers.findIndex(
    (h) => h === "stock_quantity" || h === "quantity" || h === "stock",
  );
  const idxMin = headers.findIndex(
    (h) => h === "min_stock_threshold" || h === "min_threshold" || h === "min_stock",
  );
  const idxMax = headers.findIndex(
    (h) => h === "max_stock_threshold" || h === "max_threshold" || h === "max_stock",
  );
  const idxAvail = headers.findIndex((h) => h === "availability_status" || h === "availability");
  const idxReason = headers.findIndex((h) => h === "reason" || h === "note");

  if (idxSku === -1 || idxQty === -1) {
    throw new AppError(
      "VALIDATION_ERROR",
      "CSV headers must include 'sku_code' and 'stock_quantity'.",
      400,
    );
  }

  const { data: shopItems } = await admin
    .from("shop_components")
    .select("*")
    .eq("shop_id", scoped.shopId);

  const invList = shopItems ?? [];
  const compIds = invList.map((i) => i.component_id);
  const { data: comps } =
    compIds.length > 0
      ? await admin.from("components").select("id, sku_code, brand, model_name").in("id", compIds)
      : { data: [] as Array<Pick<ComponentRow, "id" | "sku_code" | "brand" | "model_name">> };

  const compById = new Map((comps ?? []).map((c) => [c.id, c]));
  const invBySku = new Map<
    string,
    { inv: ShopComponentRow; comp: Pick<ComponentRow, "id" | "sku_code" | "brand" | "model_name"> }
  >();
  for (const inv of invList) {
    const comp = compById.get(inv.component_id);
    if (comp) {
      invBySku.set(comp.sku_code.toUpperCase(), { inv, comp });
    }
  }

  const seenSkus = new Set<string>();
  const validRows: CsvImportValidatedRow[] = [];
  const invalidRows: CsvImportRejectedRow[] = [];
  const duplicateRows: CsvImportRejectedRow[] = [];
  const allowedAvail = new Set<string>(SHOP_AVAILABILITY_STATES);

  for (let i = 1; i < lines.length; i += 1) {
    const rowNumber = i + 1;
    const cols = parseCsvLine(lines[i]!);
    const rawSku = (cols[idxSku] ?? "").trim();
    const skuKey = rawSku.toUpperCase();

    if (!rawSku) {
      invalidRows.push({ rowNumber, rawSku: "(blank)", reason: "Missing sku_code." });
      continue;
    }

    if (seenSkus.has(skuKey)) {
      duplicateRows.push({
        rowNumber,
        rawSku,
        reason: `Duplicate SKU '${rawSku}' detected inside CSV payload.`,
      });
      continue;
    }
    seenSkus.add(skuKey);

    const matched = invBySku.get(skuKey);
    if (!matched) {
      invalidRows.push({
        rowNumber,
        rawSku,
        reason: `SKU '${rawSku}' is not registered in your shop inventory.`,
      });
      continue;
    }

    const rawQty = cols[idxQty] ?? "";
    const parsedQty = Number(rawQty);
    if (
      !/^\d+$/.test(rawQty) ||
      !Number.isInteger(parsedQty) ||
      parsedQty < 0 ||
      parsedQty > 100_000
    ) {
      invalidRows.push({
        rowNumber,
        rawSku,
        reason: `Invalid stock_quantity '${rawQty}'; expected non-negative integer <= 100000.`,
      });
      continue;
    }

    const reservedQty =
      typeof matched.inv.reserved_quantity === "number" ? matched.inv.reserved_quantity : 0;
    if (parsedQty < reservedQty) {
      invalidRows.push({
        rowNumber,
        rawSku,
        reason: `Stock quantity (${parsedQty}) cannot be lower than actively reserved units (${reservedQty}).`,
      });
      continue;
    }

    const minThreshold =
      idxMin !== -1 && cols[idxMin]
        ? Number(cols[idxMin])
        : typeof matched.inv.min_stock_threshold === "number"
          ? matched.inv.min_stock_threshold
          : 2;

    if (!Number.isInteger(minThreshold) || minThreshold < 0) {
      invalidRows.push({
        rowNumber,
        rawSku,
        reason: `Invalid min_stock_threshold '${cols[idxMin] ?? ""}'.`,
      });
      continue;
    }

    let maxThreshold: number | null =
      typeof matched.inv.max_stock_threshold === "number" ? matched.inv.max_stock_threshold : null;
    if (idxMax !== -1 && cols[idxMax]) {
      const parsedMax = Number(cols[idxMax]);
      if (!Number.isInteger(parsedMax) || parsedMax < minThreshold) {
        invalidRows.push({
          rowNumber,
          rawSku,
          reason: `Invalid max_stock_threshold '${cols[idxMax]}'; must be >= min_stock_threshold (${minThreshold}).`,
        });
        continue;
      }
      maxThreshold = parsedMax;
    }

    const rawAvail = idxAvail !== -1 && cols[idxAvail] ? cols[idxAvail]!.toUpperCase() : undefined;
    if (rawAvail && !allowedAvail.has(rawAvail)) {
      invalidRows.push({
        rowNumber,
        rawSku,
        reason: `Unsupported availability_status '${rawAvail}'.`,
      });
      continue;
    }

    let derivedAvail: ShopItemAvailability;
    try {
      derivedAvail = deriveAvailabilityFromStock({
        stockQuantity: parsedQty,
        reservedQuantity: reservedQty,
        minStockThreshold: minThreshold,
        requestedAvailability: rawAvail as ShopItemAvailability | undefined,
        currentIsEnabled: matched.inv.is_enabled,
      }).availabilityStatus;
    } catch (err) {
      invalidRows.push({
        rowNumber,
        rawSku,
        reason: err instanceof Error ? err.message : "Contradictory availability state.",
      });
      continue;
    }

    const currentStock =
      typeof matched.inv.stock_quantity === "number" ? matched.inv.stock_quantity : 0;

    validRows.push({
      rowNumber,
      skuCode: matched.comp.sku_code,
      inventoryId: matched.inv.id,
      componentName: `${matched.comp.brand} ${matched.comp.model_name}`,
      currentStock,
      newStock: parsedQty,
      reservedQuantity: reservedQty,
      minStockThreshold: minThreshold,
      maxStockThreshold: maxThreshold,
      availabilityStatus: derivedAvail,
      reason:
        (idxReason !== -1 && cols[idxReason]) ||
        input.defaultReason ||
        "Bulk CSV stock synchronization",
    });
  }

  let appliedCount = 0;
  if (input.mode === "APPLY" && validRows.length > 0) {
    for (const row of validRows) {
      await updateShopStockThresholds(
        context,
        {
          inventoryId: row.inventoryId,
          minStockThreshold: row.minStockThreshold,
          maxStockThreshold: row.maxStockThreshold,
        },
        deps,
      );

      await adjustShopStockQuantity(
        context,
        {
          inventoryId: row.inventoryId,
          operation: "CORRECT",
          quantity: row.newStock,
          reason: row.reason,
          referenceType: "CSV_IMPORT",
          referenceId: `row-${row.rowNumber}`,
          requestedAvailability: row.availabilityStatus,
        },
        deps,
      );
      appliedCount += 1;
    }

    await admin.from("audit_logs").insert({
      actor_user_id: context.userId,
      actor_role: context.role,
      action: "SHOP_CSV_IMPORT_APPLIED",
      entity_type: "shop_components",
      entity_id: scoped.shopId,
      after_state: {
        appliedCount,
        invalidCount: invalidRows.length,
        duplicateCount: duplicateRows.length,
      },
    });
  }

  return {
    mode: input.mode,
    totalRows: lines.length - 1,
    validCount: validRows.length,
    invalidCount: invalidRows.length,
    duplicateCount: duplicateRows.length,
    appliedCount,
    validRows,
    invalidRows,
    duplicateRows,
  };
}

export async function exportShopInventoryCsv(
  context: AuthenticatedContext,
  deps?: ShopStockDeps,
): Promise<{ filename: string; csv: string; rowCount: number }> {
  const scoped = assertShopPermission(context, "SHOP_INVENTORY_MANAGE");
  const admin = getAdmin(deps);

  const { data: rows } = await admin
    .from("shop_components")
    .select("*")
    .eq("shop_id", scoped.shopId)
    .order("updated_at", { ascending: false });

  const hydrated = await hydrateShopInventoryRows(admin, rows ?? [], false);
  const headers = [
    "sku_code",
    "brand",
    "model_name",
    "category",
    "shop_sku",
    "stock_quantity",
    "reserved_quantity",
    "available_quantity",
    "min_stock_threshold",
    "max_stock_threshold",
    "availability_status",
    "stock_status",
    "is_enabled",
    "last_stock_update_at",
  ];

  const csvRows = hydrated.map((item) => [
    item.component.sku_code,
    item.component.brand,
    item.component.model_name,
    item.category?.name ?? "Uncategorized",
    item.shop_sku ?? "",
    item.stockQuantity,
    item.reservedQuantity,
    item.availableQuantity,
    item.minStockThreshold,
    item.maxStockThreshold ?? "",
    item.availability_status,
    item.stock_status,
    item.is_enabled,
    item.lastStockUpdateAt ?? item.updated_at,
  ]);

  const csv = [
    headers.map(escapeCsvCell).join(","),
    ...csvRows.map((r) => r.map(escapeCsvCell).join(",")),
  ].join("\n");

  const day = (deps?.now ?? new Date()).toISOString().slice(0, 10);
  return {
    filename: `buildmyrig-shop-inventory-${day}.csv`,
    csv,
    rowCount: csvRows.length,
  };
}

export async function getShopInventoryReports(
  context: AuthenticatedContext,
  deps?: ShopStockDeps,
): Promise<ShopInventoryReportDto> {
  const scoped = assertShopPermission(context, "SHOP_DASHBOARD_VIEW");
  const admin = getAdmin(deps);
  const nowIso = (deps?.now ?? new Date()).toISOString();

  const [summary, invRes, movementsRes, resRes] = await Promise.all([
    getShopInventoryDashboard(context, { adminClient: admin }),
    admin
      .from("shop_components")
      .select("*")
      .eq("shop_id", scoped.shopId)
      .order("updated_at", { ascending: false }),
    listShopStockMovements(context, { page: 1, pageSize: 25 }, { adminClient: admin }),
    listShopReservations(
      context,
      { status: "ACTIVE", page: 1, pageSize: 25 },
      { adminClient: admin },
    ),
  ]);

  const hydrated = await hydrateShopInventoryRows(admin, invRes.data ?? [], false);
  const lowStockItems = hydrated
    .filter((i) => i.isLowStock)
    .sort((a, b) => a.availableQuantity - b.availableQuantity);
  const outOfStockItems = hydrated.filter((i) => i.availability_status === "OUT_OF_STOCK");

  const catAgg = new Map<
    string,
    {
      categoryId: string;
      categoryName: string;
      categorySlug: string;
      skuCount: number;
      totalPhysicalUnits: number;
      totalReservedUnits: number;
      totalAvailableUnits: number;
      lowStockCount: number;
      outOfStockCount: number;
    }
  >();

  for (const item of hydrated) {
    const key = item.category?.id ?? "uncategorized";
    const cur = catAgg.get(key) ?? {
      categoryId: key,
      categoryName: item.category?.name ?? "Uncategorized",
      categorySlug: item.category?.slug ?? "uncategorized",
      skuCount: 0,
      totalPhysicalUnits: 0,
      totalReservedUnits: 0,
      totalAvailableUnits: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
    };
    cur.skuCount += 1;
    cur.totalPhysicalUnits += item.stockQuantity;
    cur.totalReservedUnits += item.reservedQuantity;
    cur.totalAvailableUnits += item.availableQuantity;
    if (item.isLowStock) cur.lowStockCount += 1;
    if (item.availability_status === "OUT_OF_STOCK") cur.outOfStockCount += 1;
    catAgg.set(key, cur);
  }

  return {
    generatedAt: nowIso,
    summary: {
      totalSkus: summary.totalListed,
      totalPhysicalUnits: summary.totalPhysicalUnits,
      totalReservedUnits: summary.totalReservedUnits,
      totalAvailableUnits: summary.totalAvailableUnits,
      availableSkus: summary.availableCount,
      limitedSkus: summary.limitedCount,
      lowStockSkus: summary.lowStockCount,
      outOfStockSkus: summary.outOfStockCount,
      temporarilyUnavailableSkus: summary.temporarilyUnavailableCount,
      discontinuedSkus: summary.discontinuedCount,
      activeReservationsCount: resRes.pagination.total,
    },
    lowStockItems,
    outOfStockItems,
    recentlyUpdatedItems: hydrated.slice(0, 15),
    categoryBreakdown: Array.from(catAgg.values()).sort((a, b) => b.skuCount - a.skuCount),
    recentMovements: movementsRes.items,
    activeReservations: resRes.items,
  };
}

export async function exportShopInventoryReportCsv(
  context: AuthenticatedContext,
  reportType: ShopInventoryReportType,
  deps?: ShopStockDeps,
): Promise<{ filename: string; csv: string; rowCount: number }> {
  const report = await getShopInventoryReports(context, deps);
  let headers: string[] = [];
  let rows: Array<Array<string | number | boolean | null>> = [];

  switch (reportType) {
    case "LOW_STOCK": {
      headers = [
        "SKU",
        "Brand",
        "Model",
        "Category",
        "Stock Qty",
        "Reserved",
        "Available",
        "Min Threshold",
      ];
      rows = report.lowStockItems.map((i) => [
        i.component.sku_code,
        i.component.brand,
        i.component.model_name,
        i.category?.name ?? "",
        i.stockQuantity,
        i.reservedQuantity,
        i.availableQuantity,
        i.minStockThreshold,
      ]);
      break;
    }
    case "OUT_OF_STOCK": {
      headers = ["SKU", "Brand", "Model", "Category", "Last Stock Update"];
      rows = report.outOfStockItems.map((i) => [
        i.component.sku_code,
        i.component.brand,
        i.component.model_name,
        i.category?.name ?? "",
        i.lastStockUpdateAt ?? i.updated_at,
      ]);
      break;
    }
    case "MOVEMENT_HISTORY": {
      headers = [
        "Timestamp",
        "SKU",
        "Component",
        "Movement Type",
        "Quantity",
        "Previous Stock",
        "New Stock",
        "Reason",
        "Actor",
      ];
      rows = report.recentMovements.map((m) => [
        m.created_at,
        m.component?.sku_code ?? "",
        m.component ? `${m.component.brand} ${m.component.model_name}` : "",
        m.movement_type,
        m.quantity,
        m.previous_stock,
        m.new_stock,
        m.reason,
        m.actorName ?? m.performed_by,
      ]);
      break;
    }
    case "CATEGORY_WISE": {
      headers = [
        "Category",
        "Listed SKUs",
        "Physical Units",
        "Reserved Units",
        "Available Units",
        "Low Stock SKUs",
        "Out of Stock SKUs",
      ];
      rows = report.categoryBreakdown.map((c) => [
        c.categoryName,
        c.skuCount,
        c.totalPhysicalUnits,
        c.totalReservedUnits,
        c.totalAvailableUnits,
        c.lowStockCount,
        c.outOfStockCount,
      ]);
      break;
    }
    case "RESERVED_STOCK": {
      headers = [
        "Reservation ID",
        "SKU",
        "Component",
        "Reserved Qty",
        "Status",
        "Reason",
        "Expires At",
      ];
      rows = report.activeReservations.map((r) => [
        r.id,
        r.component?.sku_code ?? "",
        r.component ? `${r.component.brand} ${r.component.model_name}` : "",
        r.reserved_quantity,
        r.status,
        r.reason,
        r.expires_at ?? "No Expiry",
      ]);
      break;
    }
    default: {
      return exportShopInventoryCsv(context, deps);
    }
  }

  const csv = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ].join("\n");

  const day = (deps?.now ?? new Date()).toISOString().slice(0, 10);
  return {
    filename: `buildmyrig-shop-report-${reportType.toLowerCase()}-${day}.csv`,
    csv,
    rowCount: rows.length,
  };
}
