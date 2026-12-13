# Build Persistence, Snapshots & Versioning (Phase 20)

## 1. Transactional Save & Version Increment (`saveCustomerBuild` + `save_pc_build_atomic`)

- Saving a new build starts at `version = 1`. Each edit increments `version = COALESCE(version, 1) + 1`.
- PostgreSQL function `public.save_pc_build_atomic()` (`supabase/migrations/0008_phase20_build_management.sql`) executes the build header upsert and `pc_build_items` replacement within a single database transaction so partial failures roll back atomically without leaving empty or half-written configurations.
- Every `saveCustomerBuild`, `renameCustomerBuild`, `duplicateCustomerBuild`, and `deleteCustomerBuild` call records an audit trail event (`BUILD_SAVED`, `BUILD_UPDATED`, `BUILD_RENAMED`, `BUILD_DUPLICATED`, `BUILD_ARCHIVED`) in `public.audit_logs`.

## 2. Snapshot Preservation & Catalogue Change Handling

- `public.pc_build_items.component_snapshot` (`JSONB`) captures `skuCode`, `slug`, `brand`, `modelName`, `categorySlug`, `categoryName`, `shortSpecSummary`, `socket`, `ddrGeneration`, `formFactor`, `tdpWatts`, `wattageRating`, and structured `specs` (strictly zero commercial/price columns).
- **If a master component is updated later**: `/my-builds/[id]` displays the preserved snapshot values and surfaces a **Catalogue Updated** warning badge (`masterUpdatedSinceSnapshot = true`).
- **If a master component is soft-deleted or goes out of stock at the shop**: Reopening `/builder?buildId=<id>` runs `hydrateItemsWithShopCheck(..., { preserveUnavailable: true, savedItemsByCompId })` — reconstructing unavailable parts from `component_snapshot` cleanly, surfacing an explicit replacement warning (`Out of Stock / Discontinued — Replace`), and keeping the original saved DB record untouched until the customer explicitly confirms an update.

## 3. Independent Duplication

- `duplicateCustomerBuild()` copies valid item rows + snapshots into a brand-new `pc_builds` UUID (`version: 1`, `duplicated_from_build_id: source.id`), preserving `shop_id` and `purpose`. Editing, renaming, or deleting the duplicate leaves the original build unmodified.
