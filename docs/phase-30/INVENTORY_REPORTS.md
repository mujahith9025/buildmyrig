# Phase 30 – Shop Inventory & Super Admin Aggregate Reports

## 1. Shop Owner Reports (`GET /api/v1/shop/inventory/reports`)
Every shop report is scoped strictly to `scoped.shopId`:
- **`STOCK_SUMMARY`**: Full shop SKU inventory accounting (`totalSkus`, `totalPhysicalUnits`, `totalReservedUnits`, `totalAvailableUnits`, `availableSkus`, `limitedSkus`, `lowStockSkus`, `outOfStockSkus`, `temporarilyUnavailableSkus`, `discontinuedSkus`, `activeReservationsCount`).
- **`LOW_STOCK`**: Active items where `0 < availableQuantity <= minStockThreshold`, sorted ascending by remaining units.
- **`OUT_OF_STOCK`**: Shop items at zero available stock.
- **`CATEGORY_WISE`**: Category aggregation of SKU count, physical/reserved/available units, low-stock count, and out-of-stock count.
- **`MOVEMENT_HISTORY`**: Latest immutable `stock_movements` for the shop.
- **`RECENTLY_UPDATED`**: Latest 15 updated inventory records.
- **`RESERVED_STOCK`**: Active reservations holding stock units.
- Passing `?format=csv&reportType=<TYPE>` exports any report cleanly as downloadable CSV.

## 2. Super Admin Aggregate Visibility
`getAdminComprehensiveAnalytics` computes platform-wide aggregate inventory totals inside `catalogueStats`:
- `lowStockShopListings`
- `outOfStockShopListings`
- `totalPhysicalUnits`
- `totalReservedUnits`
- `totalAvailableUnits`
without exposing shop-specific commercial prices or customer PII.
