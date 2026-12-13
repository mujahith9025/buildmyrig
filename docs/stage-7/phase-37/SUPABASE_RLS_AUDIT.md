# BuildMyRig – Supabase Row Level Security (RLS) Audit

## Migration Coverage Verification (`supabase/migrations/0001`–`0020`)

Audited all `CREATE TABLE` statements across all 20 migrations:

- **100% RLS Coverage:** Every public application table enables Row Level Security (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`):
  - Core/Auth (`0001`, `0002`, `0003`): `profiles`, `shops`, `customer_addresses`, `shop_members`, `shop_invitations`, `role_permissions`, `audit_logs`, `notifications`.
  - Catalogue/Inventory (`0005`, `0006`, `0017`): `component_categories`, `components`, `component_images`, `shop_components`, `shop_component_commercials`, `stock_movements`, `stock_reservations`.
  - Builder/Compare (`0007`, `0018`): `pc_builds`, `pc_build_items`, `saved_comparisons`, `recommendation_decisions`.
  - Enquiries/Follow-ups (`0010`, `0012`, `0015`): `enquiries`, `enquiry_items`, `enquiry_status_history`, `enquiry_activities`, `enquiry_internal_notes`, `enquiry_follow_ups`.
  - Reviews (`0019`): `shop_reviews`, `shop_review_responses`, `shop_review_reports`.

## Security Helper Functions & Triggers

- `SECURITY DEFINER` helpers (`is_super_admin`, `has_shop_member_role`, `guard_shop_review_eligibility`, atomic enquiry/build/stock RPCs) consistently set `SET search_path = public` to prevent schema-shadowing hijacks.
- Storage Buckets (`0004_phase14_shops_storage_membership.sql`):
  - `shop-assets` (`public: true`, `2 MB`, JPEG/PNG/WebP): public read; write/update/delete restricted to matching shop `OWNER`/`MANAGER` folder prefix or `is_super_admin()`.
  - `shop-verification-docs` (`public: false`, `10 MB`): strictly non-public bucket protecting business registration docs.
- **Note:** Zero RLS policies were weakened during Phase 34–37 performance or security work (`0020` added indexes only).
