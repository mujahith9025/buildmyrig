# Phase 30 – Stock Availability Derivation & Low-Stock Rules

## 1. Deterministic Derivation (`deriveAvailabilityFromStock`)
Availability is computed from `availableQuantity = stockQuantity - reservedQuantity`:
1. **`DISCONTINUED`**: Disables customer visibility (`isEnabled = false`), sets `stockStatus = "OUT_OF_STOCK"`, blocks new builds and new reservations.
2. **`TEMPORARILY_UNAVAILABLE`**: Preserves distinct temporary-hold state on the item without marking it permanently discontinued (`stockStatus` reflects current available quantity).
3. **`availableQuantity === 0`**: Forces `availabilityStatus = "OUT_OF_STOCK"` and `stockStatus = "OUT_OF_STOCK"`. Attempting to set `AVAILABLE` or `LIMITED` while `availableQuantity === 0` fails with `400 VALIDATION_ERROR`.
4. **`0 < availableQuantity <= minStockThreshold`**: Automatically transitions to `availabilityStatus = "LIMITED"` and `stockStatus = "LOW_STOCK"` (`isLowStock = true`), enabling customer selection cleanly.
5. **`availableQuantity > minStockThreshold`**: Transitions to `AVAILABLE` (unless explicitly pinned to `LIMITED`) and `stockStatus = "IN_STOCK"` (`isEnabled = true`).

## 2. Low-Stock Notifications & Thresholds
- Default `min_stock_threshold` is `2` (`max_stock_threshold` optional, must satisfy `>= min_stock_threshold`).
- When stock drops to `0` (`SHOP_STOCK_DEPLETED`) or `<= min_stock_threshold` (`SHOP_LOW_STOCK_ALERT`), `maybeDispatchLowStockAlerts` emits deduplicated `IN_APP` notifications (`notifications` table) to active shop `OWNER` and `MANAGER` accounts without aborting the stock transaction if notification delivery is unavailable.
