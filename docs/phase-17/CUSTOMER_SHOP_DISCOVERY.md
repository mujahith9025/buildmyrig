# Phase 17 – Customer Shop Discovery, Selection & Public Shop Profiles

## 1. Overview

Phase 17 delivers the complete customer-facing shop discovery, public shop profile, persistent shop selection, and builder context revalidation system inside **BuildMyRig**. All shop discovery and profile data is resolved server-side from Supabase (`public.shops`, `public.shop_components`, `public.components`, and `public.component_categories`) using strictly `APPROVED` and `is_active = true` stores. No static/mock shop directory is injected into production paths.

## 2. Shop Discovery (`/shops`)

Implemented in `src/app/(customer)/shops/page.tsx` and `src/components/customer/public-shops-client.tsx` backed by `listPublicApprovedShops()` (`src/services/public-shop.service.ts`):
- **Visibility Filtering**: Always constrains queries to `.eq("approval_status", "APPROVED").eq("is_active", true).is("deleted_at", null)`. Pending, rejected, suspended, or deactivated shops never appear.
- **Backend Search, Filtering, Sorting & Pagination**:
  - `q`: searches shop name, city, state, description, and service areas.
  - `city`: matches city or `service_areas[]` values.
  - `fulfillment`: `ALL | LOCAL_PICKUP | CITY_DELIVERY | PAN_INDIA`.
  - `sort`: `name_asc | name_desc | most_stocked | newest`.
  - `page` & `pageSize` (default `12`, max `36`): returns `pagination` and `availableCities`.
- **Availability Enrichment**: Counts enabled, approved `AVAILABLE` / `LIMITED` entries per shop across active approved master components (`availablePartsCount`, `stockedCategoriesCount`) without exposing prices, internal notes, or owner commercial fields.
- **UI States**: Renders active selected-shop banner, unconfigured Supabase informational notice, loading `Skeleton` cards (`aria-busy="true"`), network/API error alert with Retry action, empty filter state with Clear Applied Filters button, and Pagination controls.

## 3. Public Shop Profile (`/shops/[slug]`)

Implemented in `src/app/(customer)/shops/[slug]/page.tsx`, `src/components/customer/select-shop-action.tsx`, and `src/components/customer/shop-available-catalogue.tsx`:
- Displays public banner (`bannerUrl`), logo (`logoUrl`), Verified Partner badge, available parts badge, description, full showroom address (`address_line1`, `city`, `state`, `pincode`), `serviceAreas`, tap-to-call (`tel:`), public contact email (`mailto:`), 7-day `businessHours`, WhatsApp Click-to-Chat link (`wa.me/...`), stocked category breakdown chips linking directly to `/components?shop=<slug>&category=<catSlug>`, and live `ShopAvailableCatalogue` component search.
- Strictly excludes `owner_user_id`, `gst_or_reg_no`, `verification_doc_paths`, `rejection_reason`, `suspension_reason`, `info_request_note`, `internal_notes`, `shop_sku`, and all pricing/margin data via explicit column projections and `assertCustomerPricePrivacy()`.

## 4. Persistent Shop Selection & Builder Revalidation (`/builder`)

Implemented in `src/lib/shop-selection.ts`, `src/services/shop-selection.service.ts`, `src/app/api/v1/shop-selection/route.ts`, `src/components/customer/builder-shop-context.tsx`, and `src/app/(customer)/builder/page.tsx`:
1. Customers select a shop from `/shops` or `/shops/[slug]`, calling `POST /api/v1/shop-selection`.
2. `selectShopForBuild()` verifies the target shop is still `APPROVED` and active, runs `revalidateBuildComponentsAtShop()` on any carried-over `draftComponentIds`, explicitly drops any component not `AVAILABLE` or `LIMITED` at the new shop (`droppedComponents`), and persists `bmr_selected_shop` as an `httpOnly`, `sameSite: "lax"` cookie (`SHOP_SELECTION_MAX_AGE_SECONDS = 7 days`).
3. Navigating to `/builder` (or `/builder?shop=<slug>`) displays the active `BuilderShopContext` card (with Change Shop, View Profile, and Clear actions), any revalidation removal notice, `ShopAvailableCatalogue` for the selected shop, and authorized `EnquiryAutofillPanel`.
4. If a persisted shop later becomes suspended or inactive, `getPersistedShopSelection()` clears the selection cleanly (`clearedReason: "SHOP_UNAVAILABLE"`).
