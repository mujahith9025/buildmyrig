# Phase 04 – Database Indexing, Constraints, Transactions & Integrity

**Date:** 2026-12-11  
**Scope:** Task 10 — Primary keys, foreign keys, unique/check constraints, B-tree/GIN/partial indexes, cascade behavior, soft deletes, transactions, and audit fields.

---

## 1. Constraints & Cascading Behavior Rules

1. **Primary Keys:** UUIDv4 (`gen_random_uuid()`) across all domain tables (preventing sequential ID enumeration); composite PK `(role, permission_key)` on `role_permissions`; `1:1` PK/FK `shop_component_id` on `shop_component_commercials`.
2. **Foreign Key Cascade Matrix:**
   - **Strict Preservation (`ON DELETE RESTRICT`):** `shops.owner_user_id`, `components.category_id`, `enquiries.customer_id`, `enquiries.shop_id`, `pc_build_items.category_id`, `enquiry_status_history.changed_by_user_id`. Prevents orphaned enquiries or accidental deletion of active commercial history.
   - **Snapshot Preservation (`ON DELETE SET NULL`):** `pc_builds.shop_id`, `pc_build_items.component_id`, `enquiries.build_id`, `enquiry_items.component_id`, `audit_logs.actor_user_id`. Ensures historical builds, enquiries, and audit trails remain intact forever.
   - **Owned Child Cleanup (`ON DELETE CASCADE`):** `customer_addresses`, `shop_members`, `component_images`, `shop_components`, `shop_component_commercials`, `pc_build_items`, `enquiry_items`, `enquiry_internal_notes`, `enquiry_status_history`.
3. **Unique Constraints:**
   - `profiles.email`
   - `shops.slug`
   - `shop_members(shop_id, user_id)`
   - `shop_invitations.token_hash`
   - `component_categories.slug`
   - `components.slug`, `components.sku_code`
   - `shop_components(shop_id, component_id)`
   - `compatibility_rules.code`
   - `enquiries.enquiry_no`
   - `shop_reviews.enquiry_id`
   - **Partial Unique Indexes:**
     - `CREATE UNIQUE INDEX uq_one_default_address_per_customer ON customer_addresses(customer_id) WHERE is_default = TRUE AND deleted_at IS NULL;`
     - `CREATE UNIQUE INDEX uq_one_primary_image_per_component ON component_images(component_id) WHERE is_primary = TRUE;`
4. **Check Constraints:**
   - Valid slug regex `^[a-z0-9]+(?:-[a-z0-9]+)*$` on `shops`, `component_categories`, `components`.
   - E.164 WhatsApp number format `^\+[1-9]\d{7,14}$` on `shops.whatsapp_number`.
   - Non-negative power/dimension/quantity checks (`quantity >= 1`, `tdp_watts >= 0`, `wattage_rating > 0`, `length_mm > 0`, `height_mm > 0`, `rating BETWEEN 1 AND 5`).
   - Non-negative monetary checks inside private table `shop_component_commercials` (`purchase_price_paise >= 0`).

---

## 2. High-Performance Indexing Strategy

| Table | Index Name & Definition | Query Accelerated |
| :--- | :--- | :--- |
| `profiles` | `idx_profiles_role_status ON profiles(role, account_status)` | Admin user filtering & role guard lookups |
| `shops` | `idx_shops_public_city ON shops(approval_status, is_active, city) WHERE deleted_at IS NULL` | Customer shop discovery (`CUST-04`) |
| `shops` | `idx_shops_service_areas_gin ON shops USING GIN (service_areas)` | Service-area filtering |
| `components` | `idx_components_cat_active ON components(category_id, approval_status, is_active) WHERE deleted_at IS NULL` | Builder category drawer listing |
| `components` | `idx_components_compat_attrs ON components(socket, ddr_generation, form_factor, wattage_rating)` | Real-time compatible parts filtering |
| `components` | `idx_components_specs_gin ON components USING GIN (specs jsonb_path_ops)` | Attribute filters (`vramGb`, `refreshRateHz`, `capacityGb`) |
| `components` | `idx_components_search_trgm ON components USING GIN ((brand || ' ' || model_name) gin_trgm_ops)` | Fast mobile fuzzy/tokenized search (`CUST-07`) |
| `shop_components` | `idx_shop_components_shop_avail ON shop_components(shop_id, availability_status) WHERE is_enabled = TRUE AND approval_status = 'APPROVED'` | Shop-scoped builder inventory availability join |
| `pc_builds` | `idx_pc_builds_customer ON pc_builds(customer_id, updated_at DESC) WHERE deleted_at IS NULL` | Customer `My Builds` list (`CUST-12`) |
| `enquiries` | `idx_enquiries_shop_inbox ON enquiries(shop_id, status, created_at DESC)` | Shop Owner Enquiry Inbox (`SHOP-07`) |
| `enquiries` | `idx_enquiries_customer_hist ON enquiries(customer_id, created_at DESC)` | Customer Enquiry History (`CUST-15`) |
| `enquiries` | `idx_enquiries_dedupe ON enquiries(customer_id, shop_id, build_hash, created_at DESC)` | Enquiry cooldown / duplicate guard (`UD-05`) |
| `enquiry_items` | `idx_enquiry_items_component ON enquiry_items(component_id, category_slug, created_at DESC)` | Platform & Shop popular component analytics |
| `enquiry_internal_notes` | `idx_internal_notes_followup ON enquiry_internal_notes(shop_id, next_follow_up_at) WHERE next_follow_up_at IS NOT NULL` | Shop follow-up reminder alerts (`SHOP-10`) |
| `notifications` | `idx_notifications_unread ON notifications(user_id, created_at DESC) WHERE read_at IS NULL` | Unread notification badge & inbox |
| `audit_logs` | `idx_audit_logs_created ON audit_logs(created_at DESC)` & `(entity_type, entity_id)` | Admin audit timeline (`ADM-12`) |

---

## 3. Transactions, Soft Deletion & Audit Fields

- **ACID Transactions (`PL/pgSQL` RPCs):**
  - `submit_enquiry(...)`: Validates customer, approved shop, stock availability, compatibility & PSU math, saves build, inserts `enquiries` + `enquiry_items` + `enquiry_status_history` + `audit_logs` in a single atomic Postgres transaction.
  - `review_shop_application(...)`: Updates `shops.approval_status` + creates initial `shop_members` `OWNER` row (if approved) + writes `audit_logs` atomically.
- **Soft Deletion (`deleted_at`):** Used on `shops`, `components`, `pc_builds`, and `customer_addresses` so historical enquiries and foreign-key reports never break. Hard deletion is restricted to draft/ephemeral rows or GDPR anonymization routines.
- **Audit Fields (`created_at`, `updated_at`, `audit_logs`):** Every mutable table carries `updated_at` maintained by a shared `set_updated_at()` `BEFORE UPDATE` trigger; security/governance events write immutable rows to `audit_logs`.
