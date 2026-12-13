# Phase 30 – Inventory Bulk Operations & CSV Import/Export

## 1. Bulk Updates (`POST /api/v1/shop/inventory/bulk`)
- Accepts 1–100 inventory items scoped to the authenticated shop (`bulkInventoryUpdateSchema`).
- Executes stock operations (`INCREASE`, `REDUCE`, `CORRECT`, `SET_OUT_OF_STOCK`), threshold edits, or availability switches item-by-item and returns explicit `updatedCount`, `failedCount`, and per-item status messages without corrupting valid rows if another item fails tenant/stock validation.

## 2. Validated CSV Import (`POST /api/v1/shop/inventory/import`)
- Required headers: `sku_code`, `stock_quantity`. Optional headers: `min_stock_threshold`, `max_stock_threshold`, `availability_status`, `reason`.
- **Dry-Run Preview (`mode: "PREVIEW"`)**: Validates header structure, SKU membership in the authenticated shop, duplicate SKUs within the CSV payload, integer non-negative bounds (`0..100000`), `stock_quantity >= reserved_quantity`, threshold ordering (`max >= min`), and availability state rules without modifying database rows.
- **Confirmed Apply (`mode: "APPLY"`)**: Applies only validated non-duplicate rows via `updateShopStockThresholds` and `adjustShopStockQuantity` (`referenceType: "CSV_IMPORT"`), creating `STOCK_CORRECTION` movement ledger records and a `SHOP_CSV_IMPORT_APPLIED` audit entry.

## 3. CSV Export (`GET /api/v1/shop/inventory/export`)
- Returns shop-scoped inventory (`sku_code`, `brand`, `model_name`, `category`, `shop_sku`, `stock_quantity`, `reserved_quantity`, `available_quantity`, `min_stock_threshold`, `max_stock_threshold`, `availability_status`, `stock_status`, `is_enabled`, `last_stock_update_at`).
- Formula-injection protection prefixes any cell starting with `=`, `+`, `-`, or `@` with a leading single quote (`escapeCsvCell`).
