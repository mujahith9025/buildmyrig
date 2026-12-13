# Customer Component Availability API (`GET /api/v1/shops/[slug]/components`)

## 1. Endpoint Contract

- **Route**: `GET /api/v1/shops/[slug]/components`
- **Service**: `listShopAvailableComponents()` in `src/services/customer-availability.service.ts`
- **SQL Projection Reference**: `public.v_customer_shop_components`

## 2. Shop & Component Eligibility Rules

A component is returned to customers ONLY when all of the following conditions hold simultaneously:
1. Shop exists with matching `slug`, `approval_status = 'APPROVED'`, `is_active = true`, and `deleted_at IS NULL` (`404 NOT_FOUND` otherwise when Supabase is configured; `{ configured: false, items: [] }` when Supabase env vars are unconfigured).
2. Master component exists in `public.components` with `approval_status = 'APPROVED'`, `is_active = true`, and `deleted_at IS NULL`.
3. `shop_components.is_enabled = true` and `shop_components.approval_status = 'APPROVED'`.
4. `shop_components.availability_status IN ('AVAILABLE', 'LIMITED')` (or `OUT_OF_STOCK` only when explicitly requested via `includeOutOfStock=true`, never presented as `AVAILABLE`).

## 3. Returned Payload Shape & Customer Price Privacy

Each item in `data.items` exposes strictly public hardware specifications and shop availability status:
- `componentId`, `slug`, `skuCode`, `brand`, `modelName`, `shortSpecSummary`, `category` (`id`, `slug`, `name`)
- `socket`, `ddrGeneration`, `formFactor`, `tdpWatts`, `wattageRating`, `lengthMm`, `heightMm`, `specs`, `primaryImageUrl`
- `availabilityStatus`, `stockStatus`, `updatedAt`

**Strictly Stripped / Never Returned**:
- `purchase_price_paise`, `internal_selling_price_paise`, `target_margin_bps`, `supplier_note`, `currency`
- `internal_notes`, `shop_sku`, `lead_time_note`
- Cross-checked programmatically via `assertCustomerPricePrivacy()` before returning any response.

## 4. Customer UI Integration

- Storefront detail page `/shops/[slug]` renders `ShopAvailableCatalogue` directly with search & category filters.
- Public catalogue page `/components?shop=<slug>` filters `/components` cleanly to available items at the selected approved shop and displays a clear badge + "Clear Shop Filter" reset control, or a safe non-leaking warning banner if the shop slug is unapproved/unavailable.
