# Phase 30 – Stock Reservation Workflow

## 1. Anti-Auto-Lock Policy
Customer PC build saves and customer enquiry submissions **never** automatically reserve shop inventory. Only authenticated shop staff (`SHOP_INVENTORY_MANAGE`) can explicitly authorize a stock hold.

## 2. Reservation Lifecycle
1. **Create Hold (`ACTIVE`)**: `createShopStockReservation` verifies `quantity <= availableQuantity`, validates any linked `enquiryId` belongs to `scoped.shopId` (`404` otherwise), blocks `DISCONTINUED` items, increments `reserved_quantity`, derives updated availability (`OUT_OF_STOCK` if `available === 0`), creates `stock_reservations`, and logs `STOCK_RESERVATION`.
2. **Release (`RELEASED`) / Cancel (`CANCELLED`)**: Decrements `reserved_quantity`, recomputes `availableQuantity` & storefront availability, updates reservation timestamps/actor, and logs `RESERVATION_RELEASE`.
3. **Consume (`CONSUMED`)**: Deducts both `stock_quantity` and `reserved_quantity` upon shop fulfillment/issue and logs `STOCK_ISSUED`.
4. **Expiry Cleanup (`EXPIRED`)**: `releaseExpiredShopReservations` (`POST /api/v1/shop/inventory/reservations/expire`) finds `ACTIVE` rows past `expires_at`, decrements `reserved_quantity`, restores availability, marks them `EXPIRED`, and logs `RESERVATION_RELEASE`.
