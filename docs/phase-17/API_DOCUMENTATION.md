# Phase 17 API Documentation

## 1. Public Approved Shop Directory (`GET /api/v1/shops`)

- **Handler**: `src/app/api/v1/shops/route.ts`
- **Query Schema (`publicShopListQuerySchema` in `src/lib/validation/shop.ts`)**:
  - `q` (optional string): Search shop name, city, state, description, or service areas.
  - `city` (optional string): Filter by city or service area.
  - `fulfillment` (`ALL | LOCAL_PICKUP | CITY_DELIVERY | PAN_INDIA`, default `ALL`).
  - `sort` (`name_asc | name_desc | most_stocked | newest`, default `name_asc`).
  - `page` (integer `>= 1`, default `1`), `pageSize` (integer `1..36`, default `12`).
- **Response (`200 OK`)**:
  ```json
  {
    "ok": true,
    "data": {
      "configured": true,
      "shops": [
        {
          "id": "uuid",
          "slug": "alpha-pc-bengaluru",
          "name": "Alpha PC Builders",
          "description": "...",
          "logoUrl": "https://.../logo.png",
          "bannerUrl": "https://.../banner.png",
          "contactPhone": "+919800011122",
          "city": "Bengaluru",
          "state": "Karnataka",
          "serviceAreas": ["Bengaluru"],
          "fulfillmentModes": ["LOCAL_PICKUP"],
          "availablePartsCount": 3,
          "stockedCategoriesCount": 2
        }
      ],
      "availableCities": ["Bengaluru"],
      "pagination": { "page": 1, "pageSize": 12, "totalCount": 1, "totalPages": 1 }
    }
  }
  ```
- **Errors**: `400 VALIDATION_ERROR` on invalid query params (e.g. `sort=price_asc`).

## 2. Public Shop Detail (`GET /api/v1/shops/[slug]`)

- **Handler**: `src/app/api/v1/shops/[slug]/route.ts`
- **Behavior**: Resolves `getPublicShopBySlug(slug)` for approved active non-deleted shops, enriched with `categoryBreakdown` and `availablePartsCount` (zero commercial fields).
- **Errors**: `404 NOT_FOUND` when shop does not exist or is pending/rejected/suspended/inactive.

## 3. Customer Shop Selection & Revalidation (`/api/v1/shop-selection`)

- **Handler**: `src/app/api/v1/shop-selection/route.ts`
- **`GET /api/v1/shop-selection`**:
  - Validates persisted `bmr_selected_shop` cookie against active approved shops. Clears stale cookie automatically if the shop became unavailable (`clearedReason: "SHOP_UNAVAILABLE"`).
- **`POST /api/v1/shop-selection`** (`assertSameOrigin` protected):
  - **Body (`shopSelectionRequestSchema`)**: `{ "shopSlug": string, "currentComponentIds"?: string[] }`
  - **Behavior**: Verifies target shop (`404` if pending/suspended/missing, `503` if Supabase unconfigured), revalidates `currentComponentIds` (or carried-over cookie `draftComponentIds`) against target shop's `shop_components` (`AVAILABLE` / `LIMITED`), updates `bmr_selected_shop` cookie, and returns `{ selectedShop, switchedFromSlug, revalidation }`.
- **`PATCH /api/v1/shop-selection`** (`assertSameOrigin` protected):
  - **Body (`shopDraftComponentsUpdateSchema`)**: `{ "componentIds": string[] }`
  - Updates `draftComponentIds` on the active shop cookie and returns revalidation status (`retainedComponentIds`, `droppedComponents`).
- **`DELETE /api/v1/shop-selection`** (`assertSameOrigin` protected):
  - Clears `bmr_selected_shop` cookie (`{ cleared: true }`).

## 4. Shop Customer Stock Feed (`GET /api/v1/shops/[slug]/components`)

- **Handler**: `src/app/api/v1/shops/[slug]/components/route.ts`
- Exposes standardized hardware specifications and availability statuses (`AVAILABLE`, `LIMITED`) for approved active shops. Rejects price filters/sorts (`400`) via `assertNoPriceSearchParams()` and runs `assertCustomerPricePrivacy()`.
