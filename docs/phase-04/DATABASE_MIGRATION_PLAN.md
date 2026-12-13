# Phase 04 – Database Migration & Seeding Plan

**Date:** 2026-12-11  
**Execution Status:** Specification only — **zero migrations have been created or executed against any database**.

---

## 1. Migration Tooling & Repository Strategy

- **Location:** Version-controlled forward SQL files inside `d:\My Project\BuildMyRig\supabase\migrations\` (using timestamped Supabase migration convention `YYYYMMDDHHMMSS_<name>.sql`), paired with `supabase/seed.sql` for non-production development data.
- **Type Safety:** Run `supabase gen types typescript --linked > src/types/database.types.ts` after each schema migration so TypeScript Route Handlers and domain services stay 100% synchronized with PostgreSQL columns and enums.
- **Golden Rule:** Never edit an already-applied migration file in staging or production. All schema evolutions use forward-only **expand-and-contract** migrations.

---

## 2. Ordered Migration Sequence (Phase 05+ Implementation Plan)

| Migration Step | File Identifier | Contents | Verification Check |
| :---: | :--- | :--- | :--- |
| **0001** | `0001_extensions_and_enums.sql` | `pgcrypto`, `pg_trgm`, all `12` PostgreSQL `ENUM` types (`app_role`, `shop_approval_status`, `enquiry_status`, etc.), and shared `set_updated_at()` trigger function. | Verify extensions & enum values exist. |
| **0002** | `0002_identity_and_shops.sql` | `profiles`, `role_permissions`, `customer_addresses`, `shops`, `shop_members`, `shop_invitations`, `handle_new_user()` auth trigger, and `guard_profile_privileged_columns()` / `guard_shop_approval_columns()` anti-escalation triggers. | Verify signup creates `CUSTOMER` profile; client role update fails. |
| **0003** | `0003_catalogue_and_inventory.sql` | `component_categories`, `components`, `component_images`, `shop_components`, `shop_component_commercials` (isolated costs), and `compatibility_rules`. | Verify zero price columns on `components`/`shop_components`. |
| **0004** | `0004_builds_and_enquiries.sql` | `pc_builds`, `pc_build_items`, `enquiries`, `enquiry_items`, `enquiry_internal_notes`, `enquiry_status_history`, and `enquiry_no` sequence generator (`BMR-ENQ-YYYYMMDD-XXXXXX`). | Verify snapshot FK `ON DELETE SET NULL` behavior. |
| **0005** | `0005_governance_reviews_notifications.sql` | `notifications`, `shop_reviews`, `audit_logs` (with `REVOKE UPDATE, DELETE`), `platform_settings`, and price-safe views (`v_customer_enquiries`, `v_customer_shop_components`). | Verify `audit_logs` rejects `UPDATE`/`DELETE`. |
| **0006** | `0006_indexes_and_rls.sql` | All B-tree, GIN, trigram, and partial unique indexes; `ENABLE ROW LEVEL SECURITY` + helper functions (`is_super_admin`, `is_approved_shop_member`) + complete RLS policies + Storage bucket policies. | Run automated RLS integration test matrix (`Customer` vs `Shop A` vs `Shop B` vs `Admin`). |
| **0007** | `0007_atomic_rpcs.sql` | `rpc.submit_enquiry(...)` and `rpc.review_shop_application(...)` ACID PL/pgSQL functions. | Verify rollback on unavailable/incompatible component. |

---

## 3. Initial Seed Data Plan (`supabase/seed.sql` & Production Seeds)

1. **Production-Required Seeds (Idempotent `ON CONFLICT DO NOTHING`):**
   - **18 `component_categories`** (`processor` through `accessories`) with `display_order`, `is_required_in_build`, `allow_multiple`, `max_quantity`, and JSON `spec_schema`.
   - **Core `compatibility_rules`** (`CPU_MOBO_SOCKET`, `CPU_MOBO_RAM_DDR`, `RAM_SLOTS_COUNT`, `RAM_MAX_GB`, `CABINET_MOBO_FF`, `CABINET_GPU_LENGTH`, `CABINET_COOLER_HEIGHT`, `CABINET_RADIATOR_SIZE`, `COOLER_SOCKET`, `STORAGE_M2_SLOTS`, `STORAGE_SATA_PORTS`, `PSU_WATTAGE`, `PSU_CONNECTORS`, `CPU_IGPU_WARNING`, `UPS_VA_WARNING`).
   - **Default `platform_settings`** (`psu_headroom_multiplier: 1.25`, `enquiry_cooldown_hours: 24`, `maintenance_mode: false`).
   - **`role_permissions`** mapping for `CUSTOMER`, `SHOP_OWNER`, `SUPER_ADMIN`.
2. **Development/Staging Only Seeds:**
   - Sample `APPROVED` and `PENDING_APPROVAL` test shops, sample normalized components across all 18 categories (derived cleanly from open hardware specs—never copying NukePC proprietary descriptions/media), and synthetic customer builds.
3. **Initial Super Admin Bootstrap:**
   - First `SUPER_ADMIN` user promoted strictly via protected server-side/SQL bootstrap script (`service_role` / SQL Editor) outside public signup endpoints.

---

## 4. Expand-and-Contract Rollback & Safety Rules

- **No Destructive Changes in Production:** Never drop columns/tables immediately when refactoring; first add new columns/tables (`Expand`), backfill & deploy app reading new structures, then remove deprecated columns in a later release (`Contract`).
- **Pre-Migration Backup:** Staging & Production migrations require automated Supabase snapshot/PITR checkpoint verification before `supabase db push`.
- **Automated Post-Migration Smoke Test:** Immediately verify RLS price isolation (`SELECT` on `shop_component_commercials` and `enquiry_internal_notes` fails as `CUSTOMER`) after every migration.
