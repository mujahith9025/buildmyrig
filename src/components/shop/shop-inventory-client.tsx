"use client";

import {
  AlertTriangle,
  ArrowDownUp,
  BarChart3,
  CheckCircle2,
  Download,
  History,
  Lock,
  PackageCheck,
  PackagePlus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { hasShopPermission } from "@/lib/auth/permissions";
import {
  SHOP_AVAILABILITY_STATES,
  SHOP_STOCK_STATUSES,
  STOCK_ADJUSTMENT_OPERATIONS,
  STOCK_MOVEMENT_TYPES,
  STOCK_RESERVATION_STATUSES,
  type StockAdjustmentOperation,
} from "@/lib/validation/inventory";
import type { CategoryDto } from "@/services/category.service";
import type {
  MasterComponentForShopItem,
  ShopInventoryDashboardSummary,
  ShopInventoryItemView,
} from "@/services/shop-inventory.service";
import type {
  CsvImportPreviewResult,
  ShopInventoryReportDto,
  ShopInventoryReportType,
  StockMovementView,
  StockReservationView,
} from "@/services/shop-stock.service";
import type {
  ShopItemAvailability,
  ShopMemberRole,
  ShopStockStatus,
  StockMovementType,
  StockReservationStatus,
} from "@/types/database.types";

const AVAILABILITY_LABELS: Record<ShopItemAvailability, string> = {
  AVAILABLE: "Available",
  LIMITED: "Limited Availability",
  OUT_OF_STOCK: "Out of Stock",
  TEMPORARILY_UNAVAILABLE: "Temporarily Unavailable",
  DISCONTINUED: "Discontinued",
};

const STOCK_LABELS: Record<ShopStockStatus, string> = {
  IN_STOCK: "In Stock",
  LOW_STOCK: "Low Stock",
  ON_ORDER: "On Order",
  OUT_OF_STOCK: "Out of Stock",
};

const MOVEMENT_LABELS: Record<StockMovementType, string> = {
  INITIAL_STOCK: "Initial Stock",
  STOCK_RECEIVED: "Stock Received (+)",
  STOCK_ISSUED: "Stock Issued (-)",
  STOCK_ADJUSTMENT: "Stock Adjustment",
  STOCK_CORRECTION: "Stock Correction",
  STOCK_RESERVATION: "Stock Reserved",
  RESERVATION_RELEASE: "Reservation Released",
};

const OPERATION_LABELS: Record<StockAdjustmentOperation, string> = {
  INCREASE: "Add / Receive Stock (+)",
  REDUCE: "Reduce / Issue Stock (-)",
  CORRECT: "Set Exact Stock Count (=)",
  SET_OUT_OF_STOCK: "Mark Out of Stock (0)",
  RESTORE: "Restore Stock (+)",
};

const RESERVATION_STATUS_VARIANT: Record<
  StockReservationStatus,
  "info" | "success" | "warning" | "error" | "neutral"
> = {
  ACTIVE: "info",
  RELEASED: "neutral",
  EXPIRED: "warning",
  CANCELLED: "error",
  CONSUMED: "success",
};

type WorkspaceTab = "stock" | "master" | "movements" | "reservations" | "bulk" | "reports";

interface ShopInventoryClientProps {
  memberRole: ShopMemberRole;
  categories: CategoryDto[];
  initialSummary: ShopInventoryDashboardSummary;
  initialInventory: {
    items: ShopInventoryItemView[];
    pagination: { page: number; pageSize: number; total: number; totalPages: number };
  };
  initialMaster: {
    items: MasterComponentForShopItem[];
    pagination: { page: number; pageSize: number; total: number; totalPages: number };
  };
  initialMovements: {
    items: StockMovementView[];
    pagination: { page: number; pageSize: number; total: number; totalPages: number };
  };
  initialReservations: {
    items: StockReservationView[];
    pagination: { page: number; pageSize: number; total: number; totalPages: number };
  };
}

export function ShopInventoryClient({
  memberRole,
  categories,
  initialSummary,
  initialInventory,
  initialMaster,
  initialMovements,
  initialReservations,
}: ShopInventoryClientProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("stock");
  const [summary, setSummary] = useState(initialSummary);
  const [inventory, setInventory] = useState(initialInventory);
  const [master, setMaster] = useState(initialMaster);
  const [movements, setMovements] = useState(initialMovements);
  const [reservations, setReservations] = useState(initialReservations);
  const [report, setReport] = useState<ShopInventoryReportDto | null>(null);
  const canEditCommercial = hasShopPermission(memberRole, "SHOP_PROFILE_EDIT");

  // Stock List Filters
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [availabilityStatus, setAvailabilityStatus] = useState("ALL");
  const [stockStatus, setStockStatus] = useState("ALL");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [sort, setSort] = useState("updated_desc");
  const [loading, setLoading] = useState(false);

  // Bulk Selection inside My Shop Stock
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkOp, setBulkOp] = useState<"INCREASE" | "REDUCE" | "SET_OUT_OF_STOCK">("INCREASE");
  const [bulkQty, setBulkQty] = useState("1");
  const [bulkReason, setBulkReason] = useState("Batch inventory update");
  const [runningBulk, setRunningBulk] = useState(false);

  // Master Catalogue Filters
  const [masterQ, setMasterQ] = useState("");
  const [masterCatId, setMasterCatId] = useState("");
  const [loadingMaster, setLoadingMaster] = useState(false);

  // Movements Filters
  const [movType, setMovType] = useState<string>("ALL");
  const [movQ, setMovQ] = useState("");
  const [loadingMovements, setLoadingMovements] = useState(false);

  // Reservations Filters
  const [resStatus, setResStatus] = useState<string>("ALL");
  const [loadingReservations, setLoadingReservations] = useState(false);

  // Notes & Private Cost Modal
  const [editingItem, setEditingItem] = useState<ShopInventoryItemView | null>(null);
  const [editShopSku, setEditShopSku] = useState("");
  const [editLeadTime, setEditLeadTime] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editPurchaseInr, setEditPurchaseInr] = useState("");
  const [editSellingInr, setEditSellingInr] = useState("");
  const [editSupplierNote, setEditSupplierNote] = useState("");
  const [savingDetails, setSavingDetails] = useState(false);

  // Adjust Stock & Threshold Modal
  const [stockModalItem, setStockModalItem] = useState<ShopInventoryItemView | null>(null);
  const [stockOp, setStockOp] = useState<StockAdjustmentOperation>("INCREASE");
  const [stockQtyInput, setStockQtyInput] = useState("1");
  const [stockReason, setStockReason] = useState("");
  const [minThresholdInput, setMinThresholdInput] = useState("2");
  const [maxThresholdInput, setMaxThresholdInput] = useState("");
  const [savingStock, setSavingStock] = useState(false);

  // Reserve Stock Modal
  const [reserveModalItem, setReserveModalItem] = useState<ShopInventoryItemView | null>(null);
  const [reserveQtyInput, setReserveQtyInput] = useState("1");
  const [reserveExpiryHours, setReserveExpiryHours] = useState("48");
  const [reserveBuildRef, setReserveBuildRef] = useState("");
  const [reserveReason, setReserveReason] = useState("Customer build hold requested by shop");
  const [savingReserve, setSavingReserve] = useState(false);

  // CSV Import State
  const [csvText, setCsvText] = useState(
    "sku_code,stock_quantity,min_stock_threshold,availability_status,reason\n",
  );
  const [csvPreview, setCsvPreview] = useState<CsvImportPreviewResult | null>(null);
  const [runningCsv, setRunningCsv] = useState(false);

  // Reports State
  const [loadingReport, setLoadingReport] = useState(false);
  const [exportReportType, setExportReportType] =
    useState<ShopInventoryReportType>("STOCK_SUMMARY");

  async function refreshSummary() {
    const res = await fetch("/api/v1/shop/inventory/summary", { cache: "no-store" });
    const json = (await res.json()) as { ok: boolean; data?: ShopInventoryDashboardSummary };
    if (res.ok && json.ok && json.data) {
      setSummary(json.data);
    }
  }

  async function fetchInventory(nextPage = 1) {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        availabilityStatus,
        stockStatus,
        lowStockOnly: String(lowStockOnly),
        sort,
      });
      if (categoryId) params.set("categoryId", categoryId);
      if (q.trim()) params.set("q", q.trim());

      const res = await fetch(`/api/v1/shop/inventory?${params.toString()}`, { cache: "no-store" });
      const json = (await res.json()) as {
        ok: boolean;
        data?: typeof initialInventory;
      };
      if (res.ok && json.ok && json.data) {
        setInventory(json.data);
      }
    } finally {
      setLoading(false);
    }
  }

  async function fetchMaster(nextPage = 1) {
    setLoadingMaster(true);
    try {
      const params = new URLSearchParams({ page: String(nextPage) });
      if (masterCatId) params.set("categoryId", masterCatId);
      if (masterQ.trim()) params.set("q", masterQ.trim());

      const res = await fetch(`/api/v1/shop/inventory/master?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as { ok: boolean; data?: typeof initialMaster };
      if (res.ok && json.ok && json.data) {
        setMaster(json.data);
      }
    } finally {
      setLoadingMaster(false);
    }
  }

  async function fetchMovements(nextPage = 1) {
    setLoadingMovements(true);
    try {
      const params = new URLSearchParams({ page: String(nextPage), movementType: movType });
      if (movQ.trim()) params.set("q", movQ.trim());
      const res = await fetch(`/api/v1/shop/inventory/movements?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as { ok: boolean; data?: typeof initialMovements };
      if (res.ok && json.ok && json.data) {
        setMovements(json.data);
      }
    } finally {
      setLoadingMovements(false);
    }
  }

  async function fetchReservations(nextPage = 1) {
    setLoadingReservations(true);
    try {
      const params = new URLSearchParams({ page: String(nextPage), status: resStatus });
      const res = await fetch(`/api/v1/shop/inventory/reservations?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as { ok: boolean; data?: typeof initialReservations };
      if (res.ok && json.ok && json.data) {
        setReservations(json.data);
      }
    } finally {
      setLoadingReservations(false);
    }
  }

  async function fetchReport() {
    setLoadingReport(true);
    try {
      const res = await fetch("/api/v1/shop/inventory/reports", { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; data?: ShopInventoryReportDto };
      if (res.ok && json.ok && json.data) {
        setReport(json.data);
      }
    } finally {
      setLoadingReport(false);
    }
  }

  async function handleAddMasterComponent(componentId: string) {
    try {
      const res = await fetch("/api/v1/shop/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          componentId,
          availabilityStatus: "AVAILABLE",
          stockStatus: "IN_STOCK",
          stockQuantity: 5,
          minStockThreshold: 2,
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: { message: string } };
      if (!res.ok || !json.ok) {
        toast.error(json.error?.message ?? "Unable to add component.");
        return;
      }
      toast.success("Added component with initial stock.");
      await Promise.all([
        fetchMaster(master.pagination.page),
        fetchInventory(1),
        refreshSummary(),
        fetchMovements(1),
      ]);
    } catch {
      toast.error("Network error adding component.");
    }
  }

  async function handleQuickPatch(
    item: ShopInventoryItemView,
    patch: {
      availabilityStatus?: ShopItemAvailability;
      stockStatus?: ShopStockStatus;
      isEnabled?: boolean;
    },
  ) {
    try {
      const res = await fetch(`/api/v1/shop/inventory/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: ShopInventoryItemView;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Could not update inventory status.");
        return;
      }
      setInventory((prev) => ({
        ...prev,
        items: prev.items.map((row) => (row.id === item.id ? json.data! : row)),
      }));
      void refreshSummary();
      toast.success("Inventory state updated.");
    } catch {
      toast.error("Network error updating item.");
    }
  }

  function openStockModal(
    item: ShopInventoryItemView,
    initialOp: StockAdjustmentOperation = "INCREASE",
  ) {
    setStockModalItem(item);
    setStockOp(initialOp);
    setStockQtyInput(initialOp === "CORRECT" ? String(item.stockQuantity) : "1");
    setStockReason("");
    setMinThresholdInput(String(item.minStockThreshold));
    setMaxThresholdInput(item.maxStockThreshold != null ? String(item.maxStockThreshold) : "");
  }

  async function handleSubmitStockAdjustment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!stockModalItem) return;
    setSavingStock(true);
    try {
      const res = await fetch("/api/v1/shop/inventory/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inventoryId: stockModalItem.id,
          operation: stockOp,
          quantity: Number(stockQtyInput),
          expectedVersion: stockModalItem.version,
          reason: stockReason.trim() || `${OPERATION_LABELS[stockOp]} via dashboard`,
          referenceType: "MANUAL",
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: ShopInventoryItemView;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Unable to adjust stock quantity.");
        return;
      }

      setInventory((prev) => ({
        ...prev,
        items: prev.items.map((row) => (row.id === stockModalItem.id ? json.data! : row)),
      }));
      setStockModalItem(null);
      toast.success("Stock adjusted and movement ledger updated.");
      await Promise.all([refreshSummary(), fetchMovements(1)]);
    } finally {
      setSavingStock(false);
    }
  }

  async function handleSaveThresholds() {
    if (!stockModalItem) return;
    setSavingStock(true);
    try {
      const res = await fetch("/api/v1/shop/inventory/stock", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inventoryId: stockModalItem.id,
          minStockThreshold: Number(minThresholdInput),
          maxStockThreshold: maxThresholdInput.trim() ? Number(maxThresholdInput) : null,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: ShopInventoryItemView;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Unable to save thresholds.");
        return;
      }
      setInventory((prev) => ({
        ...prev,
        items: prev.items.map((row) => (row.id === stockModalItem.id ? json.data! : row)),
      }));
      setStockModalItem(json.data);
      void refreshSummary();
      toast.success("Stock thresholds updated.");
    } finally {
      setSavingStock(false);
    }
  }

  function openReserveModal(item: ShopInventoryItemView) {
    setReserveModalItem(item);
    setReserveQtyInput("1");
    setReserveExpiryHours("48");
    setReserveBuildRef("");
    setReserveReason("Customer build hold requested by shop");
  }

  async function handleCreateReservation(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!reserveModalItem) return;
    setSavingReserve(true);
    try {
      const res = await fetch("/api/v1/shop/inventory/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inventoryId: reserveModalItem.id,
          quantity: Number(reserveQtyInput),
          expiresInHours: reserveExpiryHours.trim() ? Number(reserveExpiryHours) : null,
          buildReference: reserveBuildRef.trim() || null,
          reason: reserveReason.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { inventory: ShopInventoryItemView };
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Unable to reserve stock.");
        return;
      }
      setInventory((prev) => ({
        ...prev,
        items: prev.items.map((r) => (r.id === reserveModalItem.id ? json.data!.inventory : r)),
      }));
      setReserveModalItem(null);
      toast.success("Stock reservation created.");
      await Promise.all([refreshSummary(), fetchReservations(1), fetchMovements(1)]);
    } finally {
      setSavingReserve(false);
    }
  }

  async function handleReservationAction(
    reservationId: string,
    action: "RELEASE" | "CANCEL" | "CONSUME",
  ) {
    const defaultReasons = {
      RELEASE: "Manual release back to available shop stock",
      CANCEL: "Reservation cancelled by shop staff",
      CONSUME: "Stock issued and fulfilled for customer build",
    };
    const res = await fetch(`/api/v1/shop/inventory/reservations/${reservationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, reason: defaultReasons[action] }),
    });
    const json = (await res.json()) as { ok: boolean; error?: { message: string } };
    if (!res.ok || !json.ok) {
      toast.error(json.error?.message ?? "Unable to update reservation.");
      return;
    }
    toast.success(`Reservation ${action.toLowerCase()}d.`);
    await Promise.all([
      fetchReservations(reservations.pagination.page),
      fetchInventory(inventory.pagination.page),
      refreshSummary(),
      fetchMovements(1),
    ]);
  }

  async function handleReleaseExpired() {
    const res = await fetch("/api/v1/shop/inventory/reservations/expire", { method: "POST" });
    const json = (await res.json()) as {
      ok: boolean;
      data?: { expiredCount: number };
      error?: { message: string };
    };
    if (!res.ok || !json.ok) {
      toast.error(json.error?.message ?? "Unable to release expired reservations.");
      return;
    }
    toast.success(`Released ${json.data?.expiredCount ?? 0} expired reservation(s).`);
    await Promise.all([
      fetchReservations(1),
      fetchInventory(1),
      refreshSummary(),
      fetchMovements(1),
    ]);
  }

  async function handleRunBulk() {
    if (selectedIds.length === 0) return;
    setRunningBulk(true);
    try {
      const res = await fetch("/api/v1/shop/inventory/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          updates: selectedIds.map((id) => ({
            inventoryId: id,
            operation: bulkOp,
            quantity: bulkOp === "SET_OUT_OF_STOCK" ? 0 : Number(bulkQty),
            reason: bulkReason.trim() || "Batch inventory update",
          })),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { updatedCount: number; failedCount: number };
        error?: { message: string };
      };
      if (!res.ok || !json.ok) {
        toast.error(json.error?.message ?? "Bulk update failed.");
        return;
      }
      toast.success(
        `Bulk update complete: ${json.data?.updatedCount ?? 0} updated, ${json.data?.failedCount ?? 0} skipped.`,
      );
      setSelectedIds([]);
      await Promise.all([
        fetchInventory(inventory.pagination.page),
        refreshSummary(),
        fetchMovements(1),
      ]);
    } finally {
      setRunningBulk(false);
    }
  }

  async function handleCsvImport(mode: "PREVIEW" | "APPLY") {
    setRunningCsv(true);
    try {
      const res = await fetch("/api/v1/shop/inventory/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText, mode }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: CsvImportPreviewResult;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "CSV validation failed.");
        return;
      }
      setCsvPreview(json.data);
      if (mode === "APPLY") {
        toast.success(`Applied ${json.data.appliedCount} validated CSV row(s).`);
        await Promise.all([fetchInventory(1), refreshSummary(), fetchMovements(1)]);
      } else {
        toast.success(
          `CSV preview ready: ${json.data.validCount} valid, ${json.data.invalidCount + json.data.duplicateCount} rejected.`,
        );
      }
    } finally {
      setRunningCsv(false);
    }
  }

  function openEditModal(item: ShopInventoryItemView) {
    setEditingItem(item);
    setEditShopSku(item.shop_sku ?? "");
    setEditLeadTime(item.lead_time_note ?? "");
    setEditNotes(item.internal_notes ?? "");
    setEditPurchaseInr(
      item.commercial?.purchase_price_paise != null
        ? String(item.commercial.purchase_price_paise / 100)
        : "",
    );
    setEditSellingInr(
      item.commercial?.internal_selling_price_paise != null
        ? String(item.commercial.internal_selling_price_paise / 100)
        : "",
    );
    setEditSupplierNote(item.commercial?.supplier_note ?? "");
  }

  async function handleSaveDetails(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingItem) return;
    setSavingDetails(true);
    try {
      const commercialPayload = canEditCommercial
        ? {
            purchasePricePaise: editPurchaseInr.trim()
              ? Math.round(Number(editPurchaseInr) * 100)
              : null,
            internalSellingPricePaise: editSellingInr.trim()
              ? Math.round(Number(editSellingInr) * 100)
              : null,
            supplierNote: editSupplierNote.trim() || null,
          }
        : undefined;

      const res = await fetch(`/api/v1/shop/inventory/${editingItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopSku: editShopSku || null,
          leadTimeNote: editLeadTime || null,
          internalNotes: editNotes || null,
          ...(commercialPayload ? { commercial: commercialPayload } : {}),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: ShopInventoryItemView;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Unable to save inventory notes.");
        return;
      }
      setInventory((prev) => ({
        ...prev,
        items: prev.items.map((r) => (r.id === editingItem.id ? json.data! : r)),
      }));
      setEditingItem(null);
      toast.success("Shop inventory details updated.");
    } finally {
      setSavingDetails(false);
    }
  }

  async function handleRemoveFromActive(itemId: string) {
    try {
      const res = await fetch(`/api/v1/shop/inventory/${itemId}`, { method: "DELETE" });
      if (!res.ok) {
        toast.error("Unable to deactivate inventory item.");
        return;
      }
      toast.success("Marked temporarily unavailable on storefront.");
      await Promise.all([fetchInventory(inventory.pagination.page), refreshSummary()]);
    } catch {
      toast.error("Network error removing inventory item.");
    }
  }

  function toggleSelected(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Shop Inventory &amp; Stock Control
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage exact unit quantities, low-stock thresholds, audit movements, manual build
            reservations, and shop availability without modifying central master specifications.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild className="min-h-11 shrink-0">
          <a href="/api/v1/shop/inventory/export" download>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export Inventory CSV</span>
          </a>
        </Button>
      </div>

      {/* Responsive 6-Card Stock Overview */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card>
          <CardContent className="p-3.5">
            <p className="text-xs text-muted-foreground">Total Listed SKUs</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums">
              {summary.totalListed}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-xs text-muted-foreground">Available / Limited</p>
            <p className="mt-1 font-display text-2xl font-bold text-success-fg tabular-nums">
              {summary.availableCount}
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                ({summary.limitedCount} ltd)
              </span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-xs text-muted-foreground">Low-Stock Alerts</p>
            <p className="mt-1 font-display text-2xl font-bold text-warning-fg tabular-nums">
              {summary.lowStockCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-xs text-muted-foreground">Out of Stock</p>
            <p className="mt-1 font-display text-2xl font-bold text-error-fg tabular-nums">
              {summary.outOfStockCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-xs text-muted-foreground">Temp Hold / Discont.</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums">
              {summary.temporarilyUnavailableCount} / {summary.discontinuedCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-xs text-muted-foreground">Avail / Reserved Units</p>
            <p className="mt-1 font-display text-xl font-bold text-primary tabular-nums">
              {summary.totalAvailableUnits}
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                / {summary.totalReservedUnits} res
              </span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Workspace Navigation Tabs */}
      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label="Inventory workspace sections"
      >
        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === "stock"}
          size="sm"
          variant={activeTab === "stock" ? "primary" : "outline"}
          className="min-h-11"
          onClick={() => setActiveTab("stock")}
        >
          My Shop Stock ({summary.totalListed})
        </Button>
        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === "master"}
          size="sm"
          variant={activeTab === "master" ? "primary" : "outline"}
          className="min-h-11"
          onClick={() => setActiveTab("master")}
        >
          <PackagePlus className="h-4 w-4" aria-hidden="true" />
          <span>Add from Master</span>
        </Button>
        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === "movements"}
          size="sm"
          variant={activeTab === "movements" ? "primary" : "outline"}
          className="min-h-11"
          onClick={() => {
            setActiveTab("movements");
            void fetchMovements(1);
          }}
        >
          <History className="h-4 w-4" aria-hidden="true" />
          <span>Stock Movements</span>
        </Button>
        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === "reservations"}
          size="sm"
          variant={activeTab === "reservations" ? "primary" : "outline"}
          className="min-h-11"
          onClick={() => {
            setActiveTab("reservations");
            void fetchReservations(1);
          }}
        >
          <PackageCheck className="h-4 w-4" aria-hidden="true" />
          <span>Reservations ({summary.totalReservedUnits}u)</span>
        </Button>
        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === "bulk"}
          size="sm"
          variant={activeTab === "bulk" ? "primary" : "outline"}
          className="min-h-11"
          onClick={() => setActiveTab("bulk")}
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>CSV Import / Export</span>
        </Button>
        <Button
          type="button"
          role="tab"
          aria-selected={activeTab === "reports"}
          size="sm"
          variant={activeTab === "reports" ? "primary" : "outline"}
          className="min-h-11"
          onClick={() => {
            setActiveTab("reports");
            void fetchReport();
          }}
        >
          <BarChart3 className="h-4 w-4" aria-hidden="true" />
          <span>Inventory Reports</span>
        </Button>
      </div>

      {/* TAB 1: MY SHOP STOCK */}
      {activeTab === "stock" ? (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void fetchInventory(1);
            }}
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6"
          >
            <Input
              aria-label="Search shop inventory"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search brand, model, SKU..."
            />
            <select
              aria-label="Filter inventory by category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="min-h-11 rounded-lg border border-border bg-surface px-3 py-2 text-base md:text-sm"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by availability state"
              value={availabilityStatus}
              onChange={(e) => setAvailabilityStatus(e.target.value)}
              className="min-h-11 rounded-lg border border-border bg-surface px-3 py-2 text-base md:text-sm"
            >
              <option value="ALL">All Availability</option>
              {SHOP_AVAILABILITY_STATES.map((st) => (
                <option key={st} value={st}>
                  {AVAILABILITY_LABELS[st]}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by stock status"
              value={stockStatus}
              onChange={(e) => setStockStatus(e.target.value)}
              className="min-h-11 rounded-lg border border-border bg-surface px-3 py-2 text-base md:text-sm"
            >
              <option value="ALL">All Stock Statuses</option>
              {SHOP_STOCK_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {STOCK_LABELS[st]}
                </option>
              ))}
            </select>
            <label className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs font-medium">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>Low / Zero Stock Only</span>
            </label>
            <div className="flex min-w-0 gap-2">
              <select
                aria-label="Sort shop inventory"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-base md:text-sm"
              >
                <option value="updated_desc">Recently Updated</option>
                <option value="brand_asc">Brand A–Z</option>
                <option value="availability">Availability</option>
                <option value="stock_asc">Lowest Available First</option>
              </select>
              <Button type="submit" loading={loading} aria-label="Apply inventory filters">
                <Search className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </form>

          {selectedIds.length > 0 ? (
            <Card className="border-primary/40 bg-surface-elevated">
              <CardContent className="flex flex-wrap items-center gap-2.5 p-3 text-xs">
                <span className="font-semibold text-foreground">
                  {selectedIds.length} item(s) selected:
                </span>
                <select
                  aria-label="Bulk operation"
                  value={bulkOp}
                  onChange={(e) =>
                    setBulkOp(e.target.value as "INCREASE" | "REDUCE" | "SET_OUT_OF_STOCK")
                  }
                  className="min-h-10 rounded-lg border border-border bg-surface px-2.5 text-xs"
                >
                  <option value="INCREASE">Increase Stock (+)</option>
                  <option value="REDUCE">Reduce Stock (-)</option>
                  <option value="SET_OUT_OF_STOCK">Mark Out of Stock (0)</option>
                </select>
                {bulkOp !== "SET_OUT_OF_STOCK" ? (
                  <Input
                    type="number"
                    min={1}
                    aria-label="Bulk quantity"
                    value={bulkQty}
                    onChange={(e) => setBulkQty(e.target.value)}
                    className="h-10 w-20"
                  />
                ) : null}
                <Input
                  aria-label="Bulk movement reason"
                  value={bulkReason}
                  onChange={(e) => setBulkReason(e.target.value)}
                  placeholder="Batch movement reason"
                  className="h-10 min-w-[180px] flex-1"
                />
                <Button
                  type="button"
                  size="sm"
                  loading={runningBulk}
                  onClick={() => void handleRunBulk()}
                >
                  Apply Bulk Update
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
                  Clear
                </Button>
              </CardContent>
            </Card>
          ) : null}

          {inventory.items.length === 0 ? (
            <Card>
              <CardContent className="space-y-3 p-6 text-center text-sm text-muted-foreground">
                <p>No shop components listed under these filters yet.</p>
                <Button variant="secondary" onClick={() => setActiveTab("master")}>
                  Browse Master Catalogue
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {inventory.items.map((item) => (
                <Card key={item.id} className="min-w-0">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="checkbox"
                            aria-label={`Select ${item.component.model_name} for bulk action`}
                            checked={selectedIds.includes(item.id)}
                            onChange={() => toggleSelected(item.id)}
                            className="h-4 w-4 accent-primary"
                          />
                          <Badge variant="neutral">{item.category?.name ?? "Component"}</Badge>
                          {item.isLowStock ? (
                            <Badge variant="warning">
                              <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
                              Low Stock
                            </Badge>
                          ) : null}
                          {item.availability_status === "DISCONTINUED" ? (
                            <Badge variant="error">Discontinued</Badge>
                          ) : null}
                        </div>
                        <CardTitle className="mt-1.5 truncate text-base">
                          {item.component.brand} {item.component.model_name}
                        </CardTitle>
                        <CardDescription className="truncate font-mono text-xs">
                          SKU: {item.component.sku_code}
                          {item.shop_sku ? ` · Shop Ref: ${item.shop_sku}` : ""}
                        </CardDescription>
                      </div>
                      <Switch
                        aria-label={`Toggle storefront active for ${item.component.model_name}`}
                        checked={item.is_enabled}
                        onCheckedChange={(checked) =>
                          void handleQuickPatch(item, { isEnabled: checked })
                        }
                      />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    {/* Quantitative Stock Accounting Strip */}
                    <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-border bg-surface-elevated p-2.5 text-center">
                      <div>
                        <p className="text-[10px] text-muted-foreground">Physical</p>
                        <p className="font-mono text-sm font-bold text-foreground tabular-nums">
                          {item.stockQuantity}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">Reserved</p>
                        <p className="font-mono text-sm font-bold text-warning-fg tabular-nums">
                          {item.reservedQuantity}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">Available</p>
                        <p className="font-mono text-sm font-bold text-primary tabular-nums">
                          {item.availableQuantity}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">Min / Max</p>
                        <p className="font-mono text-xs font-semibold text-muted-foreground tabular-nums">
                          {item.minStockThreshold} / {item.maxStockThreshold ?? "—"}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <select
                        aria-label={`Availability for ${item.component.model_name}`}
                        value={item.availability_status}
                        onChange={(e) =>
                          void handleQuickPatch(item, {
                            availabilityStatus: e.target.value as ShopItemAvailability,
                          })
                        }
                        className="min-h-11 rounded-lg border border-border bg-surface px-2.5 text-base md:text-xs"
                      >
                        {SHOP_AVAILABILITY_STATES.map((st) => (
                          <option key={st} value={st}>
                            {AVAILABILITY_LABELS[st]}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label={`Stock status for ${item.component.model_name}`}
                        value={item.stock_status}
                        onChange={(e) =>
                          void handleQuickPatch(item, {
                            stockStatus: e.target.value as ShopStockStatus,
                          })
                        }
                        className="min-h-11 rounded-lg border border-border bg-surface px-2.5 text-base md:text-xs"
                      >
                        {SHOP_STOCK_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {STOCK_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => openStockModal(item, "INCREASE")}
                      >
                        <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Adjust Stock &amp; Thresholds</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={
                          item.availableQuantity <= 0 || item.availability_status === "DISCONTINUED"
                        }
                        onClick={() => openReserveModal(item)}
                      >
                        <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reserve</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openEditModal(item)}
                      >
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Notes &amp; Cost</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`Deactivate ${item.component.model_name}`}
                        onClick={() => void handleRemoveFromActive(item.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-error-fg" aria-hidden="true" />
                      </Button>
                    </div>

                    <p className="text-[11px] text-muted-foreground">
                      v{item.version} &middot; Updated{" "}
                      {new Date(item.lastStockUpdateAt ?? item.updated_at).toLocaleString()}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 2: ADD FROM MASTER CATALOGUE */}
      {activeTab === "master" ? (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void fetchMaster(1);
            }}
            className="flex flex-col gap-2.5 sm:flex-row"
          >
            <Input
              aria-label="Search master catalogue to add"
              value={masterQ}
              onChange={(e) => setMasterQ(e.target.value)}
              placeholder="Search master CPU, GPU, motherboard..."
              className="sm:max-w-md"
            />
            <select
              aria-label="Filter master catalogue by category"
              value={masterCatId}
              onChange={(e) => setMasterCatId(e.target.value)}
              className="min-h-11 rounded-lg border border-border bg-surface px-3 py-2 text-base md:text-sm"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <Button type="submit" loading={loadingMaster}>
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Find Master Parts</span>
            </Button>
          </form>

          {master.items.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center text-sm text-muted-foreground">
                No approved master components found. Super Admin adds canonical SKUs under Master
                Catalogue.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {master.items.map((comp) => (
                <Card key={comp.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">
                      {comp.brand} {comp.modelName}
                    </CardTitle>
                    <CardDescription className="font-mono text-xs">
                      {comp.category?.name ?? "Component"} &middot; {comp.skuCode}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-muted-foreground">
                      {comp.shortSpecSummary ?? comp.socket ?? comp.formFactor ?? "Master SKU"}
                    </span>
                    {comp.alreadyInShop ? (
                      <Badge variant="success">In Shop Stock</Badge>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleAddMasterComponent(comp.id)}
                      >
                        Add to Shop
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 3: IMMUTABLE STOCK MOVEMENT HISTORY */}
      {activeTab === "movements" ? (
        <div className="space-y-4">
          <Alert variant="info">
            <History className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>Append-Only Movement Audit Ledger</AlertTitle>
            <AlertDescription className="text-xs">
              Historical stock movements are immutable for inventory accountability. To fix a count
              mistake, record a new Stock Correction adjustment from My Shop Stock.
            </AlertDescription>
          </Alert>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void fetchMovements(1);
            }}
            className="flex flex-col gap-2.5 sm:flex-row"
          >
            <Input
              aria-label="Search movement reason or component"
              value={movQ}
              onChange={(e) => setMovQ(e.target.value)}
              placeholder="Search reason, SKU, or model..."
              className="sm:max-w-sm"
            />
            <select
              aria-label="Filter by movement type"
              value={movType}
              onChange={(e) => setMovType(e.target.value)}
              className="min-h-11 rounded-lg border border-border bg-surface px-3 py-2 text-sm"
            >
              <option value="ALL">All Movement Types</option>
              {STOCK_MOVEMENT_TYPES.map((mt) => (
                <option key={mt} value={mt}>
                  {MOVEMENT_LABELS[mt]}
                </option>
              ))}
            </select>
            <Button type="submit" loading={loadingMovements}>
              Apply Filters
            </Button>
          </form>

          {movements.items.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center text-sm text-muted-foreground">
                No stock movements recorded yet under this filter.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {movements.items.map((mov) => (
                <Card key={mov.id}>
                  <CardContent className="flex flex-col gap-2 p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="info">{MOVEMENT_LABELS[mov.movement_type]}</Badge>
                        <span className="font-semibold text-foreground">
                          {mov.component
                            ? `${mov.component.brand} ${mov.component.model_name}`
                            : mov.component_id}
                        </span>
                        {mov.component ? (
                          <span className="font-mono text-[11px] text-muted-foreground">
                            ({mov.component.sku_code})
                          </span>
                        ) : null}
                      </div>
                      <p className="text-foreground">{mov.reason}</p>
                      <p className="text-[11px] text-muted-foreground">
                        By {mov.actorName ?? "Shop Staff"} &middot;{" "}
                        {new Date(mov.created_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="shrink-0 rounded-lg border border-border bg-surface-elevated px-3 py-2 font-mono text-xs">
                      <span>
                        Stock: {mov.previous_stock} &rarr; <strong>{mov.new_stock}</strong>
                      </span>
                      {mov.previous_reserved !== mov.new_reserved ? (
                        <span className="ml-2 text-warning-fg">
                          | Res: {mov.previous_reserved} &rarr; {mov.new_reserved}
                        </span>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 4: EXPLICIT STOCK RESERVATIONS */}
      {activeTab === "reservations" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter reservations by status"
                value={resStatus}
                onChange={(e) => {
                  setResStatus(e.target.value);
                }}
                className="min-h-11 rounded-lg border border-border bg-surface px-3 text-sm"
              >
                <option value="ALL">All Reservations</option>
                {STOCK_RESERVATION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                loading={loadingReservations}
                onClick={() => void fetchReservations(1)}
              >
                Refresh
              </Button>
            </div>
            <Button type="button" variant="secondary" onClick={() => void handleReleaseExpired()}>
              Release Expired Holds
            </Button>
          </div>

          <Alert variant="info">
            <PackageCheck className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>Explicit Shop Reservation Policy</AlertTitle>
            <AlertDescription className="text-xs">
              Customer builds and submitted enquiries never auto-lock shop stock. Only authorized
              shop members reserve stock manually here or from My Shop Stock.
            </AlertDescription>
          </Alert>

          {reservations.items.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center text-sm text-muted-foreground">
                No stock reservations recorded yet. Use Reserve on any available item in My Shop
                Stock.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {reservations.items.map((resv) => (
                <Card key={resv.id}>
                  <CardContent className="flex flex-col gap-3 p-4 text-xs sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={RESERVATION_STATUS_VARIANT[resv.status]}>
                          {resv.status}
                        </Badge>
                        <span className="text-sm font-semibold text-foreground">
                          {resv.component
                            ? `${resv.component.brand} ${resv.component.model_name}`
                            : resv.component_id}
                        </span>
                        <Badge variant="neutral">{resv.reserved_quantity} unit(s)</Badge>
                      </div>
                      <p className="text-foreground">{resv.reason}</p>
                      <p className="text-[11px] text-muted-foreground">
                        Created {new Date(resv.created_at).toLocaleString()}
                        {resv.expires_at
                          ? ` · Expires ${new Date(resv.expires_at).toLocaleString()}`
                          : " · No expiry"}
                        {resv.build_reference ? ` · Ref: ${resv.build_reference}` : ""}
                      </p>
                    </div>
                    {resv.status === "ACTIVE" ? (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => void handleReservationAction(resv.id, "RELEASE")}
                        >
                          Release Hold
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          onClick={() => void handleReservationAction(resv.id, "CONSUME")}
                        >
                          Fulfill / Issue
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleReservationAction(resv.id, "CANCEL")}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 5: CSV IMPORT PREVIEW & APPLY */}
      {activeTab === "bulk" ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Upload className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Validated CSV Stock Import (Preview Before Commit)</span>
              </CardTitle>
              <CardDescription>
                Required headers: <code>sku_code</code>, <code>stock_quantity</code>. Optional:{" "}
                <code>min_stock_threshold</code>, <code>max_stock_threshold</code>,{" "}
                <code>availability_status</code>, <code>reason</code>.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <textarea
                aria-label="Inventory CSV payload"
                rows={6}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface p-3 font-mono text-xs text-foreground"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  loading={runningCsv}
                  onClick={() => void handleCsvImport("PREVIEW")}
                >
                  Preview &amp; Validate CSV
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  disabled={!csvPreview || csvPreview.validCount === 0}
                  loading={runningCsv}
                  onClick={() => void handleCsvImport("APPLY")}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Apply {csvPreview?.validCount ?? 0} Valid Row(s)</span>
                </Button>
              </div>

              {csvPreview ? (
                <div className="space-y-3 rounded-xl border border-border bg-surface-elevated p-4 text-xs">
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="success">Valid: {csvPreview.validCount}</Badge>
                    <Badge variant="error">Rejected: {csvPreview.invalidCount}</Badge>
                    <Badge variant="warning">Duplicates: {csvPreview.duplicateCount}</Badge>
                    {csvPreview.mode === "APPLY" ? (
                      <Badge variant="primary">Applied: {csvPreview.appliedCount}</Badge>
                    ) : null}
                  </div>
                  {[...csvPreview.invalidRows, ...csvPreview.duplicateRows].length > 0 ? (
                    <div className="space-y-1 text-error-fg">
                      <p className="font-semibold">Rejected / Duplicate Rows:</p>
                      {[...csvPreview.invalidRows, ...csvPreview.duplicateRows].map((r) => (
                        <p key={`${r.rowNumber}-${r.rawSku}`}>
                          Row {r.rowNumber} ({r.rawSku}): {r.reason}
                        </p>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* TAB 6: SHOP INVENTORY REPORTS */}
      {activeTab === "reports" ? (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <h2 className="text-base font-semibold">Operational Inventory Reports</h2>
                <p className="text-xs text-muted-foreground">
                  Download structured shop reports without exposing other vendors or customer PII.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Select inventory report type"
                  value={exportReportType}
                  onChange={(e) => setExportReportType(e.target.value as ShopInventoryReportType)}
                  className="min-h-11 rounded-lg border border-border bg-surface px-3 text-xs"
                >
                  <option value="STOCK_SUMMARY">Full Stock Summary</option>
                  <option value="LOW_STOCK">Low-Stock Restock List</option>
                  <option value="OUT_OF_STOCK">Out-of-Stock List</option>
                  <option value="CATEGORY_WISE">Category-Wise Breakdown</option>
                  <option value="MOVEMENT_HISTORY">Recent Stock Movements</option>
                  <option value="RESERVED_STOCK">Active Reservations</option>
                </select>
                <Button variant="primary" size="sm" asChild className="min-h-11">
                  <a
                    href={`/api/v1/shop/inventory/reports?format=csv&reportType=${exportReportType}`}
                    download
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Export Report CSV</span>
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>

          {loadingReport || !report ? (
            <Card>
              <CardContent className="p-6 text-center text-sm text-muted-foreground">
                Loading real-time shop inventory report...
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Low-Stock Restock Queue ({report.lowStockItems.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {report.lowStockItems.length === 0 ? (
                    <p className="text-muted-foreground">All listed items exceed min thresholds.</p>
                  ) : (
                    report.lowStockItems.map((i) => (
                      <div
                        key={i.id}
                        className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated p-2.5"
                      >
                        <span className="font-medium">
                          {i.component.brand} {i.component.model_name}
                        </span>
                        <Badge variant="warning">
                          {i.availableQuantity} avail (min {i.minStockThreshold})
                        </Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Category Stock Breakdown</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {report.categoryBreakdown.length === 0 ? (
                    <p className="text-muted-foreground">No categories in inventory yet.</p>
                  ) : (
                    report.categoryBreakdown.map((c) => (
                      <div
                        key={c.categoryId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-elevated p-2.5"
                      >
                        <span className="font-semibold">{c.categoryName}</span>
                        <div className="flex flex-wrap gap-1.5 font-mono">
                          <Badge variant="neutral">{c.skuCount} SKUs</Badge>
                          <Badge variant="info">{c.totalAvailableUnits} avail</Badge>
                          {c.outOfStockCount > 0 ? (
                            <Badge variant="error">{c.outOfStockCount} OOS</Badge>
                          ) : null}
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      ) : null}

      {/* MODAL: ADJUST STOCK QUANTITY & THRESHOLDS */}
      <Dialog
        open={Boolean(stockModalItem)}
        onOpenChange={(open) => (!open ? setStockModalItem(null) : undefined)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Adjust Stock: {stockModalItem?.component.brand} {stockModalItem?.component.model_name}
            </DialogTitle>
            <DialogDescription>
              Current Physical: {stockModalItem?.stockQuantity ?? 0} &middot; Reserved:{" "}
              {stockModalItem?.reservedQuantity ?? 0} &middot; Available:{" "}
              {stockModalItem?.availableQuantity ?? 0} (v{stockModalItem?.version ?? 1})
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitStockAdjustment} className="mt-2 space-y-3">
            <div className="space-y-1">
              <label htmlFor="st-op" className="block text-sm font-medium">
                Movement Operation
              </label>
              <select
                id="st-op"
                value={stockOp}
                onChange={(e) => setStockOp(e.target.value as StockAdjustmentOperation)}
                className="min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm"
              >
                {STOCK_ADJUSTMENT_OPERATIONS.map((op) => (
                  <option key={op} value={op}>
                    {OPERATION_LABELS[op]}
                  </option>
                ))}
              </select>
            </div>
            {stockOp !== "SET_OUT_OF_STOCK" ? (
              <div className="space-y-1">
                <label htmlFor="st-qty" className="block text-sm font-medium">
                  {stockOp === "CORRECT" ? "Corrected Total Stock Count" : "Quantity"}
                </label>
                <Input
                  id="st-qty"
                  type="number"
                  min={stockOp === "CORRECT" ? 0 : 1}
                  required
                  value={stockQtyInput}
                  onChange={(e) => setStockQtyInput(e.target.value)}
                />
              </div>
            ) : null}
            <div className="space-y-1">
              <label htmlFor="st-reason" className="block text-sm font-medium">
                Movement Reason (Audit Trail)
              </label>
              <Input
                id="st-reason"
                required
                minLength={3}
                value={stockReason}
                onChange={(e) => setStockReason(e.target.value)}
                placeholder="Supplier delivery batch #14 / Physical cycle count"
              />
            </div>
            <Button type="submit" className="w-full" loading={savingStock}>
              Confirm Stock Adjustment
            </Button>
          </form>

          <div className="mt-4 space-y-2 border-t border-border pt-3">
            <p className="text-xs font-semibold text-muted-foreground">
              Low-Stock &amp; Target Thresholds
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="thr-min" className="text-xs font-medium">
                  Min Threshold
                </label>
                <Input
                  id="thr-min"
                  type="number"
                  min={0}
                  value={minThresholdInput}
                  onChange={(e) => setMinThresholdInput(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="thr-max" className="text-xs font-medium">
                  Max Target (Optional)
                </label>
                <Input
                  id="thr-max"
                  type="number"
                  min={0}
                  value={maxThresholdInput}
                  onChange={(e) => setMaxThresholdInput(e.target.value)}
                />
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={savingStock}
              onClick={() => void handleSaveThresholds()}
            >
              Update Thresholds Only
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL: EXPLICIT RESERVE STOCK */}
      <Dialog
        open={Boolean(reserveModalItem)}
        onOpenChange={(open) => (!open ? setReserveModalItem(null) : undefined)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Reserve Stock: {reserveModalItem?.component.brand}{" "}
              {reserveModalItem?.component.model_name}
            </DialogTitle>
            <DialogDescription>
              Max Unreserved Available: {reserveModalItem?.availableQuantity ?? 0} unit(s). Holds
              require explicit shop staff authorization.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateReservation} className="mt-2 space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label htmlFor="res-qty" className="block text-sm font-medium">
                  Units to Reserve
                </label>
                <Input
                  id="res-qty"
                  type="number"
                  min={1}
                  max={Math.max(1, reserveModalItem?.availableQuantity ?? 1)}
                  required
                  value={reserveQtyInput}
                  onChange={(e) => setReserveQtyInput(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="res-exp" className="block text-sm font-medium">
                  Expiry (Hours)
                </label>
                <Input
                  id="res-exp"
                  type="number"
                  min={1}
                  max={720}
                  value={reserveExpiryHours}
                  onChange={(e) => setReserveExpiryHours(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="res-ref" className="block text-sm font-medium">
                Enquiry / Build Reference (Optional)
              </label>
              <Input
                id="res-ref"
                value={reserveBuildRef}
                onChange={(e) => setReserveBuildRef(e.target.value)}
                placeholder="BMR-ENQ-2026-..."
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="res-reason" className="block text-sm font-medium">
                Reservation Reason
              </label>
              <Input
                id="res-reason"
                required
                value={reserveReason}
                onChange={(e) => setReserveReason(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" loading={savingReserve}>
              Create Authorized Stock Hold
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: NOTES & PRIVATE COST */}
      <Dialog
        open={Boolean(editingItem)}
        onOpenChange={(open) => (!open ? setEditingItem(null) : undefined)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingItem?.component.brand} {editingItem?.component.model_name}
            </DialogTitle>
            <DialogDescription>
              Internal notes and commercial costs are strictly private to your shop and never
              exposed to customers.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveDetails} className="mt-3 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="ed-sku" className="block text-sm font-medium">
                  Shop Internal SKU (Optional)
                </label>
                <Input
                  id="ed-sku"
                  value={editShopSku}
                  onChange={(e) => setEditShopSku(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="ed-lead" className="block text-sm font-medium">
                  Lead Time Note (Optional)
                </label>
                <Input
                  id="ed-lead"
                  value={editLeadTime}
                  onChange={(e) => setEditLeadTime(e.target.value)}
                  placeholder="2–3 business days"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="ed-notes" className="block text-sm font-medium">
                Internal Stock Notes
              </label>
              <Input
                id="ed-notes"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Shelf B2, sealed retail pack"
              />
            </div>

            {canEditCommercial ? (
              <div className="space-y-3 rounded-lg border border-border bg-surface-elevated p-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Private Commercial Ledger (Owner / Manager Only)
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Input
                    type="number"
                    step="0.01"
                    aria-label="Private purchase price (INR)"
                    value={editPurchaseInr}
                    onChange={(e) => setEditPurchaseInr(e.target.value)}
                    placeholder="Purchase Price"
                  />
                  <Input
                    type="number"
                    step="0.01"
                    aria-label="Internal selling price (INR)"
                    value={editSellingInr}
                    onChange={(e) => setEditSellingInr(e.target.value)}
                    placeholder="Internal Quote Price"
                  />
                </div>
                <Input
                  aria-label="Private supplier note"
                  value={editSupplierNote}
                  onChange={(e) => setEditSupplierNote(e.target.value)}
                  placeholder="Distributor / batch reference"
                />
              </div>
            ) : null}

            <Button type="submit" className="w-full" loading={savingDetails}>
              Save Shop Inventory Details
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
