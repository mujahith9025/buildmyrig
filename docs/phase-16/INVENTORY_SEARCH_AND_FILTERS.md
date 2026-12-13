# Inventory Search, Filtering & Database Indexing

## 1. Indexed Query Strategy (`supabase/migrations/0006_phase16_shop_inventory.sql`)

To ensure mobile-first responsiveness and prevent loading the full catalogue into the browser, `public.shop_components` defines three targeted composite indexes:

- `idx_shop_components_shop_filter` on `(shop_id, is_enabled, availability_status, stock_status)`
- `idx_shop_components_component_avail` on `(component_id, is_enabled, availability_status)`
- `idx_shop_components_shop_updated` on `(shop_id, updated_at DESC)`

## 2. Shop Inventory Search & Filter Parameters (`shopInventoryFilterSchema`)

Validated via `GET /api/v1/shop/inventory`:

- `categoryId`: optional UUID matching `components.category_id`
- `brand`: optional case-insensitive manufacturer search
- `availabilityStatus`: `"ALL" | "AVAILABLE" | "LIMITED" | "OUT_OF_STOCK" | "TEMPORARILY_UNAVAILABLE" | "DISCONTINUED"` (default `"ALL"`)
- `stockStatus`: `"ALL" | "IN_STOCK" | "LOW_STOCK" | "ON_ORDER" | "OUT_OF_STOCK"` (default `"ALL"`)
- `enabledOnly`: boolean (default `false`)
- `q`: bounded search query matching SKU code, brand, model name, or short summary
- `sort`: `"updated_desc" | "brand_asc" | "availability"` (default `"updated_desc"`)
- `page`: `>= 1` (default `1`)
- `pageSize`: `1..48` (default `20`)

## 3. Customer Shop Availability Filters (`customerShopCatalogueQuerySchema`)

Validated via `GET /api/v1/shops/[slug]/components` and `/components?shop=<slug>`:

- `category`, `brand`, `socket`, `ddr`, `formFactor`, `q`
- `includeOutOfStock`: boolean (default `false`)
- `page` (default `1`), `pageSize` (`1..36`, default `18`)
- Price filter or price sort parameters (`minPrice`, `maxPrice`, `sort=price_asc`, etc.) are rejected with `400 BAD_REQUEST` via `assertNoPriceSearchParams()`.
