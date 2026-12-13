# Phase 18 Commercial & Customer Data Privacy Controls

## 1. Zero Customer-Facing Price Exposure

BuildMyRig strictly enforces commercial price privacy across database views, API serializers, and React views:
- `public.components` stores **zero** commercial or pricing fields (`assertNoCommercialFields()` rejects commercial keys even on admin master writes).
- `public.shop_component_commercials` has **zero** customer or anonymous RLS policies and is never joined in any customer endpoint (`src/services/catalogue.service.ts`, `src/services/shop-selection.service.ts`, `src/services/customer-availability.service.ts`).
- `resolveShopAvailabilityContext()` selects **only** `component_id, availability_status, is_enabled, approval_status` from `public.shop_components` — stripping `internal_notes`, `shop_sku`, and `lead_time_note`.
- Every serialized return object from `listPublicCatalogueComponents()`, `getPublicComponentBySlug()`, `revalidateBuildComponentsAtShop()`, and `validateAndAttachComponentToBuild()` passes through `assertCustomerPricePrivacy()`.

## 2. Query Parameter & URL Safeguards

- `assertNoPriceSearchParams()` runs at entry of `GET /api/v1/components` and `GET /api/v1/shops/[slug]/components`, returning `400 VALIDATION_ERROR` on `minPrice`, `maxPrice`, `price`, `min_price`, `max_price`, or any `sort` containing `price`.
- Technical sorts (`brand_asc`, `brand_desc`, `model_asc`, `wattage_desc`, `tdp_asc`, `newest`) are allowlisted via Zod enum `PUBLIC_COMPONENT_SORT_OPTIONS`.

## 3. Verification Evidence

- `tests/unit/phase18-catalogue-browsing.test.ts` confirms `findForbiddenCommercialKeys()` returns `[]` across filtered listings, shop-availability enrichments, and selection validation responses, even when underlying mock `shop_components` rows contain `purchase_price_paise`.
- `tests/e2e/phase18-catalogue.spec.ts` asserts HTTP `GET /api/v1/components?sort=wattage_desc&brand=AMD` contains zero commercial keys and `?sort=price_asc` / `?minPrice=1000` return `400`.
