# BuildMyRig – Phase 23 Enquiry Database Schema & RLS

Defined in [supabase/migrations/0010_phase23_enquiries.sql](file:///d:/My%20Project/BuildMyRig/supabase/migrations/0010_phase23_enquiries.sql) and typed in [src/types/database.types.ts](file:///d:/My%20Project/BuildMyRig/src/types/database.types.ts).

## 1. Tables & Zero Commercial Columns

1. **`public.enquiries`**
   - `id` (`UUID PK`), `enquiry_no` (`VARCHAR(32) UNIQUE`, format `BMR-ENQ-YYYY-XXXXXX`), `idempotency_key` (`VARCHAR(128)`, unique per `customer_id` where not deleted)
   - `customer_id`, `shop_id`, `build_id` (`ON DELETE SET NULL`), `build_name`, `build_hash` (SHA-256)
   - `status` (`enquiry_status`, initialized strictly to `'NEW'`)
   - `customer_contact_snapshot` (`JSONB`), `customer_requirements` (`JSONB`), `configuration_snapshot` (`JSONB`)
   - `compatibility_status`, `estimated_load_watts`, `recommended_psu_watts`
   - `submitted_at`, `whatsapp_url_generated_at` (`NULL` at submission), `whatsapp_opened_at` (`NULL`), `whatsapp_open_count` (`0`), `deleted_at`, `created_at`, `updated_at`

2. **`public.enquiry_items`**
   - Immutable component lines (`enquiry_id`, `category_id`, `category_slug`, `category_name`, `component_id` `ON DELETE SET NULL`, `sku_code`, `brand`, `model_name`, `quantity`, `availability_at_submit`, `specs_snapshot`, `primary_image_url`, `created_at`).

3. **`public.enquiry_status_history`**
   - Append-only status ledger (`enquiry_id`, `from_status` (`NULL` for initial entry), `to_status` (`'NEW'`), `changed_by_user_id`, `change_reason`, `created_at`).

4. **`public.enquiry_activities`**
   - Activity stream (`enquiry_id`, `activity_type` (`'ENQUIRY_CREATED'`), `actor_user_id`, `actor_role`, `description`, `metadata`, `created_at`).

## 2. Atomic RPC & Row Level Security

- **`public.create_enquiry_atomic(...)`** (`SECURITY DEFINER`): Atomically validates active customer profile, idempotency replay, build ownership, and approved active shop before inserting `enquiries`, `enquiry_items`, `enquiry_status_history`, `enquiry_activities`, updating `pc_builds.build_status = 'SUBMITTED'`, and writing `audit_logs`.
- **RLS Policies (`SELECT`):** Scoped cleanly on all 4 tables to `customer_id = auth.uid()`, `public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF'])`, or `public.is_super_admin()`.
