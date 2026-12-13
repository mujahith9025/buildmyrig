# Shop Inventory Management Guide

## 1. Accessing Shop Inventory

Approved shop owners, managers, and staff access inventory at `/shop/inventory` (with live summary metrics surfaced directly on `/shop/dashboard` including `totalListed`, `availableCount`, `outOfStockCount`, `unavailableCount`, and category breakdown).

Unapproved, pending, rejected, suspended, or customer accounts attempting to visit `/shop/inventory` are redirected or denied by `requirePageAccess(["SHOP_OWNER"], { requireApprovedShop: true })`.

## 2. Dashboard Views & Tabs

1. **Summary KPI Cards**:
   - **Total Listed**: Total rows in the shop's `shop_components` mapping.
   - **Available**: Enabled items marked `AVAILABLE` or `LIMITED`.
   - **Out of Stock**: Items with `availability_status = 'OUT_OF_STOCK'`.
   - **Unavailable / Paused**: Items deactivated or marked `TEMPORARILY_UNAVAILABLE` / `DISCONTINUED`.
2. **My Shop Stock Tab**:
   - Filter by category, manufacturer/brand, availability status, stock status, enabled-only toggle, and free-text query (`q`).
   - Inline selectors update `availability_status` and `stock_status` (`PATCH /api/v1/shop/inventory/[id]`).
   - Toggle `is_enabled` cleanly to pause/resume public visibility.
   - Open notes/commercial drawer (internal notes & SKU editable by shop team; `commercial` fields visible/editable exclusively by `OWNER` and `MANAGER` roles).
   - **Deactivate** button calls `DELETE /api/v1/shop/inventory/[id]` safely without losing historical build links.
3. **Add from Master Catalogue Tab**:
   - Searches approved central components with pagination (`pageSize = 18`).
   - Clearly labels parts already present in the shop (`alreadyInShop`) to avoid duplicate errors.
