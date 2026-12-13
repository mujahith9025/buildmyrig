# Phase 30 – Shop Inventory API Documentation

All endpoints require an authenticated, **APPROVED** shop member session (`SHOP_INVENTORY_MANAGE` for mutations/exports, `SHOP_DASHBOARD_VIEW` for reads/reports), enforce CSRF same-origin validation (`assertSameOrigin`), block master-spec/tenant spoofing (`assertNoMasterSpecTampering`), and apply sliding-window rate limits.

| Method & Path | Purpose | Key Payload / Query Params |
|---|---|---|
| `GET /api/v1/shop/inventory` | Paginated shop inventory with `lowStockOnly` & `stock_asc` sort | `q`, `categoryId`, `availabilityStatus`, `stockStatus`, `lowStockOnly`, `sort`, `page`, `pageSize` |
| `POST /api/v1/shop/inventory` | Add approved master component with optional initial `stockQuantity` & thresholds | `componentId`, `availabilityStatus`, `stockStatus`, `stockQuantity`, `minStockThreshold`, `maxStockThreshold` |
| `POST /api/v1/shop/inventory/stock` | Quantitative stock adjustment (`INCREASE`, `REDUCE`, `CORRECT`, `SET_OUT_OF_STOCK`, `RESTORE`) | `inventoryId`, `operation`, `quantity`, `expectedVersion`, `reason` |
| `PATCH /api/v1/shop/inventory/stock` | Update `minStockThreshold` / `maxStockThreshold` & re-evaluate availability | `inventoryId`, `minStockThreshold`, `maxStockThreshold` |
| `GET /api/v1/shop/inventory/movements` | Paginated immutable `stock_movements` history for own shop | `inventoryId`, `movementType`, `q`, `page`, `pageSize` |
| `GET /api/v1/shop/inventory/reservations` | List shop `stock_reservations` | `status`, `inventoryId`, `page`, `pageSize` |
| `POST /api/v1/shop/inventory/reservations` | Explicitly reserve available shop stock | `inventoryId`, `quantity`, `enquiryId`, `buildReference`, `reason`, `expiresInHours` |
| `PATCH /api/v1/shop/inventory/reservations/[id]` | `RELEASE`, `CANCEL`, or `CONSUME` active reservation | `action`, `reason` |
| `POST /api/v1/shop/inventory/reservations/expire` | Release expired active reservations back to available stock | *(none)* |
| `POST /api/v1/shop/inventory/bulk` | Batch update up to 100 shop items | `updates[]` (`inventoryId`, `operation`, `quantity`, `reason`) |
| `POST /api/v1/shop/inventory/import` | CSV import `PREVIEW` (dry-run) and `APPLY` | `csvText`, `mode`, `defaultReason` |
| `GET /api/v1/shop/inventory/export` | Download sanitized shop inventory CSV | *(none)* |
| `GET /api/v1/shop/inventory/reports` | Structured shop inventory report JSON or CSV export | `format=json|csv`, `reportType` |
