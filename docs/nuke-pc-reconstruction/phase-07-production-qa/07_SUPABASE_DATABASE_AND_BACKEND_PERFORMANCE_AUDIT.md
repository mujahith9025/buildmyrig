# Supabase, PostgreSQL & Backend Performance Audit

## Schema & Migration Integrity (`supabase/migrations/0001` through `0021`)
- **Normalized Table Footprint:** `28` application tables in `public` covering identity (`profiles`, `customer_addresses`, `role_permissions`), multi-vendor tenancy (`shops`, `shop_members`, `shop_invitations`), centralized catalogue (`component_categories`, `components`, `component_images`), shop inventory & stock ledger (`shop_components`, `shop_component_commercials`, `stock_movements`, `stock_reservations`), builder & comparisons (`pc_builds`, `pc_build_items`, `saved_comparisons`, `recommendation_decisions`), CRM & reviews (`enquiries`, `enquiry_items`, `enquiry_status_history`, `enquiry_activities`, `enquiry_internal_notes`, `enquiry_follow_ups`, `shop_reviews`, `shop_review_responses`, `shop_review_reports`), and governance (`notifications`, `audit_logs`).
- **Indexing:** `65` indexes created across migrations `0001`–`0021`, including dedicated Phase 29 analytics indexes (`0016_phase29_admin_analytics_indexes.sql`) and Phase 34 search & performance indexes (`0020_phase34_search_and_performance_indexes.sql`).
- **Atomic RPCs:** Critical multi-table writes (`save_pc_build_atomic`, `create_enquiry_atomic`, `transition_shop_enquiry_atomic`, `adjust_shop_stock_atomic`) execute server-side atomically in PostgreSQL transactions rather than multi-round-trip client mutations.

## Supabase Security Advisor Hardening (`0021_phase40_supabase_security_hardening.sql`)
- Converted `public.v_customer_shop_components` from `SECURITY DEFINER` to `SECURITY INVOKER` (`security_invoker = true`) so querying callers respect base table RLS.
- Pinned explicit `SET search_path = public` on utility and trigger functions (`set_updated_at`, `prevent_stock_movement_mutation`).
- Revoked `EXECUTE` from `PUBLIC`, `anon`, and trigger internals so anonymous API callers cannot execute mutating triggers or atomic RPCs via `/rest/v1/rpc/*`.

## Observed Query & Backend Findings (Non-Blocking Proposals)
- **Column Projection Hygiene (Low Priority):** `src/services/` contains `.select("*")` calls (`admin.service.ts`, `catalogue.service.ts`, `review.service.ts`, `shop-stock.service.ts`, etc.) where rows are subsequently projected into strict server DTOs before leaving the server (`assertCustomerPricePrivacy` blocks any accidental commercial key leakage). Long-term, narrowing `.select(...)` column lists on large tables will further cut network serialization overhead.
- **Environment Scope Note:** Live database query latency benchmarking against remote hosted PostgreSQL could not run during local offline audit because `.env.local` is intentionally absent on this local checkout (`DATABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` unset locally). Local server API round-trips (`/api/v1/health`, `/api/v1/shops`, `/api/v1/search`) measured in Phase 39 under mock/unconfigured mode consistently complete in `<= 25ms`.
