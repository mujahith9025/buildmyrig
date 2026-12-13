# Phase 18 Customer Component API Documentation

## 1. Component Categories (`GET /api/v1/categories`)
- **Handler**: `src/app/api/v1/categories/route.ts`
- **Response**: Active ordered categories (`id`, `slug`, `name`, `description`, `icon_key`, `display_order`, `is_required_in_build`, `allow_multiple`, `max_quantity`, `spec_schema`, `imageUrl`).

## 2. Component Listing, Search & Technical Filtering (`GET /api/v1/components`)
- **Handler**: `src/app/api/v1/components/route.ts`
- **Price Guard**: `assertNoPriceSearchParams(url.searchParams)` rejects `minPrice`, `maxPrice`, `price`, `min_price`, `max_price`, and `sort=price_*` with `400 VALIDATION_ERROR`.
- **Supported Query Parameters (`publicCatalogueQuerySchema`)**:
  - `category`: category slug (`processor`, `gpu`, etc.)
  - `q`: searches brand, model name, SKU code, short summary, socket, DDR generation, and chipset
  - `brand`, `socket`, `ddr`, `formFactor`, `chipset`
  - `minCapacityGb`, `minWattage`, `minVramGb`
  - `storageInterface`, `coolerType` (`ALL | AIR | AIO | CUSTOM_LOOP`)
  - `shop`: shop slug (defaults to active `bmr_selected_shop` cookie when present)
  - `availability`: `ALL | AVAILABLE_ONLY` (filters to shop-selectable parts when `shop` is resolved)
  - `sort`: `brand_asc | brand_desc | model_asc | wattage_desc | tdp_asc | newest`
  - `page` (`>= 1`, default `1`), `pageSize` (`1..36`, default `18`)
- **Response**: `{ configured, items: PublicComponentDto[], shopContext, pagination }`.

## 3. Component Detail (`GET /api/v1/components/[slug]`)
- **Handler**: `src/app/api/v1/components/[slug]/route.ts`
- **Behavior**: Returns full public component specs, ordered gallery `images`, `compatibilityReadiness`, and `shopAvailability` for the active shop (`?shop=` or cookie). Returns `404 NOT_FOUND` if unpublished, inactive, rejected, pending, or deleted.

## 4. Component Selection Validation (`POST /api/v1/components/select-validate`)
- **Handler**: `src/app/api/v1/components/select-validate/route.ts` (`assertSameOrigin` enforced)
- **Body**: `{ "componentId": "uuid", "shopSlug"?: "slug" }`
- **Behavior**: Calls `validateAndAttachComponentToBuild()` verifying:
  1. Component exists and is `APPROVED`, `is_active = true`, `deleted_at IS NULL` (`404` otherwise).
  2. Selected shop is resolved and `APPROVED` / active (`400 BAD_REQUEST` if no shop selected, `404 NOT_FOUND` if shop unavailable).
  3. Shop stocks the component as enabled, approved, and `AVAILABLE` or `LIMITED` (`409 CONFLICT` if `OUT_OF_STOCK`, `DISCONTINUED`, `TEMPORARILY_UNAVAILABLE`, or `NOT_STOCKED`).
  4. Persists `componentId` into `bmr_selected_shop` build draft cookie and returns `{ valid: true, componentId, shopSlug, availabilityStatus, draftComponentIds }`.
