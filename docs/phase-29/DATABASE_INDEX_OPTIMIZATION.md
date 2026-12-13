# Phase 29 – Database Index & Query Optimization

## Migration: `supabase/migrations/0016_phase29_admin_analytics_indexes.sql`

Adds 7 targeted B-tree composite/partial indexes across existing Phase 04–28 tables without duplicating data:

1. `idx_profiles_role_status_created` (`profiles(role, account_status, created_at DESC) WHERE deleted_at IS NULL`) — Accelerates customer & shop-owner counts and registration trends.
2. `idx_shops_approval_active_created` (`shops(approval_status, is_active, created_at DESC) WHERE deleted_at IS NULL`) — Speeds up shop approval funnels and onboarding trend aggregation.
3. `idx_pc_builds_created` (`pc_builds(created_at DESC) WHERE deleted_at IS NULL`) — Optimizes build growth time-series.
4. `idx_components_active_approval_created` (`components(is_active, approval_status, created_at DESC) WHERE deleted_at IS NULL`) — Accelerates master catalogue metrics.
5. `idx_shop_components_updated_status` (`shop_components(updated_at DESC, availability_status)`) — Supports inventory update trend queries.
6. `idx_enquiries_created_status_shop` (`enquiries(created_at DESC, status, shop_id) WHERE deleted_at IS NULL`) — Accelerates date-windowed platform & per-shop enquiry grouping.
7. `idx_audit_logs_created_role_action` (`audit_logs(created_at DESC, actor_role, action)`) — Optimizes filtered Super Admin audit log queries.

## Backend Efficiency & Caching

- `fetchPlatformSnapshotRows` executes all 11 table reads cleanly in a single `Promise.all` batch (zero N+1 loops across shops or enquiries).
- `getAdminComprehensiveAnalytics` caches aggregate payloads cleanly in memory for `15s` (bypassed on `?refresh=1` and test injections), with `invalidateAdminAnalyticsCache()` exported for mutation invalidation.
