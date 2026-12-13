# Builder State Management & Persistence Architecture

## 1. Two-Tier State Model (Session Draft + Database Persistence)

### A. Server-Validated Session Cookie (`bmr_selected_shop`)
Managed by `src/lib/shop-selection.ts` and `PUT /api/v1/builder/draft`:
- Tracks `shopId`, `shopSlug`, `buildId`, `buildName`, `purpose`, `purposeNotes`, `draftComponentIds`, `draftItems` (`[{ componentId, quantity }]`), and `selectedAt`.
- Survives closing the component picker sheet, opening `/components/[slug]`, navigating across routes, page refreshes, and pre-login checkout redirects without relying solely on unvalidated `localStorage`.

### B. Authenticated PostgreSQL Persistence (`supabase/migrations/0007_phase19_pc_builds.sql`)
- **`public.pc_builds`**: Stores `id`, `customer_id`, `shop_id`, `name`, `purpose`, `purpose_notes`, `compatibility_status`, `compatibility_report`, `estimated_load_watts`, `recommended_psu_watts`, `build_status` (`DRAFT | SAVED | SUBMITTED | ARCHIVED`), `deleted_at`, `created_at`, `updated_at` — **zero price columns**.
- **`public.pc_build_items`**: Stores `build_id`, `category_id`, `component_id`, `quantity`, and immutable `component_snapshot` (`skuCode`, `brand`, `modelName`, `categorySlug`, `categoryName`, `specs` — zero commercial fields).
- **RLS Isolation**: `pc_builds_customer_own` and `pc_build_items_customer_own` restrict reads and writes strictly to `customer_id = auth.uid()`.
- **Shop Availability Revalidation on Re-Hydration**: Whenever `hydrateBuilderWorkspace()` loads a draft or saved build, `hydrateItemsWithShopCheck()` re-checks live `shop_components` stock and moves unavailable/out-of-stock parts into `unavailableRemoved` with an explicit user warning banner rather than failing silently.
