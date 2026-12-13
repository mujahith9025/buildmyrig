# Phase 16 – Shop Inventory Implementation

## 1. Architecture Overview

Phase 16 delivers the shop-specific component inventory and availability management subsystem for **BuildMyRig**. Individual approved shops subscribe to standardized, super-admin-approved components in `public.components` via the multi-vendor mapping table `public.shop_components`, without duplicating master technical specifications or exposing confidential commercial pricing to customers.

## 2. Database Layer (`supabase/migrations/0006_phase16_shop_inventory.sql`)

- **`shop_item_availability` enum**: `AVAILABLE`, `LIMITED`, `OUT_OF_STOCK`, `TEMPORARILY_UNAVAILABLE`, `DISCONTINUED`.
- **`shop_stock_status` enum**: `IN_STOCK`, `LOW_STOCK`, `ON_ORDER`, `OUT_OF_STOCK`.
- **`public.shop_components`**:
  - Foreign keys: `shop_id -> public.shops(id)` and `component_id -> public.components(id)` with `UNIQUE (shop_id, component_id)`.
  - Zero customer-visible price/cost/margin columns.
  - Trigger `trg_guard_shop_components` (`guard_shop_component_integrity()`) rejects linking unapproved/inactive/soft-deleted master components and blocks reassigning `shop_id` or `component_id`.
- **`public.shop_component_commercials`**:
  - Separated 1:1 commercial storage (`purchase_price_paise`, `internal_selling_price_paise`, `target_margin_bps`, `supplier_note`) protected by RLS (`shop_commercials_owner_manager_only`) restricted strictly to `OWNER` and `MANAGER` shop members, with **zero customer or anonymous policies**.
- **`public.v_customer_shop_components`**:
  - Customer-safe projection exposing only `AVAILABLE` / `LIMITED` enabled rows for active, approved shops and active, approved master components, omitting `internal_notes`, `shop_sku`, `lead_time_note`, and commercial records.

## 3. Application Layer

- **Validation (`src/lib/validation/inventory.ts`)**:
  - `assertNoMasterSpecTampering()` blocks any request attempting to pass `shopId`, `componentId` mutation, `brand`, `modelName`, `socket`, `specs`, `approvalStatus`, or master fields.
  - `validateInventoryStateConsistency()` rejects contradictory `AVAILABLE` + `OUT_OF_STOCK` states and forces `DISCONTINUED` items to `isEnabled = false` and `stockStatus = OUT_OF_STOCK`.
- **Services**:
  - `src/services/shop-inventory.service.ts`: `getShopInventoryDashboard()`, `listShopInventory()`, `listMasterCatalogueForShop()`, `addMasterComponentToShop()`, `updateShopInventoryItem()`, `removeShopInventoryItem()`.
  - `src/services/customer-availability.service.ts`: `listShopAvailableComponents()`.
- **API Endpoints**:
  - `GET /api/v1/shop/inventory/summary`
  - `GET /api/v1/shop/inventory` & `POST /api/v1/shop/inventory`
  - `PATCH /api/v1/shop/inventory/[id]` & `DELETE /api/v1/shop/inventory/[id]`
  - `GET /api/v1/shop/inventory/master`
  - `GET /api/v1/shops/[slug]/components`
- **Frontend Routes & Components**:
  - `/shop/inventory` (`src/app/(shop)/shop/inventory/page.tsx`, `src/components/shop/shop-inventory-client.tsx`)
  - `/shop/dashboard` (`src/app/(shop)/shop/dashboard/page.tsx`, `src/components/shop/shop-dashboard-client.tsx`) displaying live KPI totals and category breakdown
  - `/shops/[slug]` (`src/components/customer/shop-available-catalogue.tsx`)
  - `/components?shop=<slug>` (`src/app/(customer)/components/page.tsx`, `src/components/customer/public-catalogue-client.tsx`)
