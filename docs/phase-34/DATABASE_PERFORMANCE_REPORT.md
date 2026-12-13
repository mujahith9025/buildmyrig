# BuildMyRig – Database Performance Report

## Pre-Optimization Inspection Findings

Inspecting migrations `0001`–`0019` revealed existing `pg_trgm` indexes on `components` (`idx_components_search_trgm`) and `specs` (`idx_components_specs_gin`), alongside missing targeted indexes for Phase 34 multi-entity search and hot join paths:

- Approved shops lacked a trigram GIN index for city/state/name/description search.
- `pc_builds` lacked a `(customer_id, updated_at DESC)` composite index and a `name` trigram index.
- `shop_components` lacked a partial covering index (`INCLUDE (availability_status, stock_status)`) for active customer stock aggregation (`loadPublicShopStockCounts`).
- `enquiries` lacked a composite trigram index over `(enquiry_no || ' ' || build_name)` and `(shop_id, updated_at DESC)`.
- `enquiry_follow_ups` lacked a `(shop_id, scheduled_for ASC)` index.
- `profiles` lacked a trigram index over name and email for Shop/Admin customer lookups.
- `shop_reviews` lacked a partial covering index (`INCLUDE (overall_rating) WHERE status = 'PUBLISHED'`).

## Implemented Optimizations (`0020_phase34_search_and_performance_indexes.sql`)

Created 8 targeted partial, covering, and GIN `pg_trgm` indexes while keeping all PostgreSQL RLS policies completely intact:
- `idx_shops_public_search_trgm`
- `idx_categories_search_trgm`
- `idx_pc_builds_customer_updated` and `idx_pc_builds_name_trgm`
- `idx_shop_components_available_cover`
- `idx_enquiries_search_trgm` and `idx_enquiries_shop_updated`
- `idx_followups_shop_due`
- `idx_profiles_name_email_trgm`
- `idx_shop_reviews_published_shop`

## Query Design Safeguards

- `searchPlatform` applies narrow column projections (`.select(...)`) instead of `select("*")` and caps each scope query (`SCOPE_LIMIT = 40` / `80`) to prevent unbounded full-table scans.
- Note: Live PostgreSQL `EXPLAIN ANALYZE` query timings remain unmeasured in this workspace because `.env.local` database credentials are not configured; index behavior should be verified against staging with `EXPLAIN (ANALYZE, BUFFERS)` post-migration.
