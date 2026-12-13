# Phase 04 – Database Table Reference (`22` Tables)

**Date:** 2026-12-11  
**Scope:** Column-by-column reference, data types, nullability, defaults, keys, and privacy boundaries for every BuildMyRig PostgreSQL table.

---

## 1. Identity, Roles & Addresses

### 1.1 `profiles`
| Column | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK, FK -> auth.users(id) ON DELETE CASCADE` | Created automatically via `handle_new_user()` trigger |
| `role` | `app_role` | `NOT NULL DEFAULT 'CUSTOMER'` | Client updates blocked by trigger + RLS |
| `account_status` | `account_status` | `NOT NULL DEFAULT 'ACTIVE'` | `ACTIVE \| PENDING_VERIFICATION \| SUSPENDED \| DEACTIVATED` |
| `full_name` | `VARCHAR(120)` | `NOT NULL DEFAULT ''` | Used for enquiry autofill |
| `email` | `VARCHAR(255)` | `NOT NULL UNIQUE` | Synced from `auth.users` |
| `phone` | `VARCHAR(20)` | `NULL` | E.164 / 10-digit Indian mobile for autofill |
| `phone_verified_at` | `TIMESTAMPTZ` | `NULL` | Set on OTP verification if enabled (`UD-06`) |
| `email_verified_at` | `TIMESTAMPTZ` | `NULL` | Synced from email confirmation |
| `default_city` | `VARCHAR(100)` | `NULL` | Autofill city |
| `default_state` | `VARCHAR(100)` | `NULL` | Autofill state |
| `default_pincode` | `VARCHAR(12)` | `NULL` | Autofill pincode |
| `avatar_path` | `TEXT` | `NULL` | Supabase Storage `user-avatars` path |
| `accepted_terms_at` | `TIMESTAMPTZ` | `NULL` | Legal acceptance timestamp |
| `created_at`, `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Auto-updated `updated_at` trigger |

### 1.2 `role_permissions`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `role` | `app_role` | `PK (composite)` | Role identifier |
| `permission_key` | `VARCHAR(80)` | `PK (composite)` | e.g., `shops:approve`, `catalogue:write`, `audit:read` |
| `description` | `TEXT` | `NULL` | Human-readable explanation |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Audit timestamp |

### 1.3 `customer_addresses`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK DEFAULT gen_random_uuid()` | Address ID |
| `customer_id` | `UUID` | `NOT NULL FK -> profiles(id) CASCADE` | Owning customer |
| `label` | `VARCHAR(40)` | `NOT NULL DEFAULT 'Home'` | `Home`, `Office`, etc. |
| `recipient_name` | `VARCHAR(120)` | `NOT NULL` | Autofill contact name |
| `phone` | `VARCHAR(20)` | `NOT NULL` | Autofill delivery phone |
| `line1`, `line2` | `VARCHAR(200)` | `line1 NOT NULL`, `line2 NULL` | Street address |
| `city`, `state`, `pincode` | `VARCHAR(100/100/12)` | `NOT NULL` | Location |
| `is_default` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | Partial unique index guarantees `<= 1` default per user |
| `deleted_at` | `TIMESTAMPTZ` | `NULL` | Soft delete |
| `created_at`, `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Timestamps |

---

## 2. Multi-Vendor Shops & Onboarding

### 2.1 `shops`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK DEFAULT gen_random_uuid()` | Shop tenant ID |
| `owner_user_id` | `UUID` | `NOT NULL FK -> profiles(id) RESTRICT` | Primary shop owner |
| `slug` | `VARCHAR(120)` | `NOT NULL UNIQUE` | URL-safe lowercase slug |
| `name`, `legal_business_name`, `gst_or_reg_no` | `VARCHAR` | `name NOT NULL` | Public shop name & verification identity |
| `description` | `TEXT` | `NULL` | Shop bio |
| `logo_path`, `banner_path` | `TEXT` | `NULL` | `shop-branding` bucket paths |
| `contact_email`, `contact_phone` | `VARCHAR` | `NOT NULL` | Public business contact |
| `whatsapp_number` | `VARCHAR(20)` | `NOT NULL CHECK (E.164)` | Validated `^\+[1-9]\d{7,14}$` for `wa.me` |
| `address_line1`, `city`, `state`, `pincode` | `VARCHAR` | `NOT NULL` | Physical showroom address |
| `service_areas`, `fulfillment_modes` | `TEXT[]` | `NOT NULL DEFAULT '{}'` | Delivery regions & pickup/shipping tags |
| `business_hours` | `JSONB` | `NOT NULL DEFAULT '{}'` | Structured weekly hours |
| `verification_doc_paths` | `TEXT[]` | `NOT NULL DEFAULT '{}'` | Private `shop-verification-docs` paths |
| `approval_status` | `shop_approval_status` | `NOT NULL DEFAULT 'PENDING_APPROVAL'` | Admin-only controlled |
| `rejection_reason`, `suspension_reason` | `TEXT` | `NULL` | Mandatory on Reject/Suspend |
| `reviewed_by_admin_id`, `reviewed_at` | `UUID / TIMESTAMPTZ` | `FK -> profiles(id) SET NULL` | Audit attribution |
| `is_active`, `deleted_at` | `BOOLEAN / TIMESTAMPTZ` | `is_active DEFAULT TRUE` | Visibility & soft delete |
| `created_at`, `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Timestamps |

### 2.2 `shop_members` & 2.3 `shop_invitations`
- **`shop_members`**: `id (PK)`, `shop_id (FK -> shops CASCADE)`, `user_id (FK -> profiles CASCADE)`, `member_role (OWNER | MANAGER | STAFF)`, `is_active`, `invited_by_user_id`, `created_at`, `updated_at`. Unique `(shop_id, user_id)`.
- **`shop_invitations`**: `id (PK)`, `invitation_type (NEW_SHOP | SHOP_STAFF)`, `shop_id (FK -> shops CASCADE NULLABLE)`, `target_email`, `intended_shop_name`, `member_role`, `token_hash (UNIQUE)`, `status`, `invited_by_user_id (FK -> profiles)`, `expires_at`, `accepted_at`, `created_at`.

---

## 3. Master Component Catalogue & Shop Inventory

### 3.1 `component_categories`
`id (PK)`, `slug (UNIQUE)`, `name`, `description`, `icon_key`, `display_order`, `is_required_in_build`, `allow_multiple`, `max_quantity (CHECK >= 1)`, `spec_schema (JSONB)`, `is_active`, `created_at`, `updated_at`.

### 3.2 `components` *(Zero Price Columns)*
`id (PK)`, `category_id (FK -> component_categories RESTRICT)`, `slug (UNIQUE)`, `sku_code (UNIQUE)`, `brand`, `model_name`, `short_spec_summary`, `description`, `warranty_text`, `socket`, `ddr_generation`, `form_factor`, `tdp_watts`, `peak_watts`, `wattage_rating`, `has_igpu`, `length_mm`, `height_mm`, `specs (JSONB)`, `approval_status`, `submitted_by_shop_id (FK -> shops SET NULL)`, `is_active`, `deleted_at`, `created_at`, `updated_at`.

### 3.3 `component_images`
`id (PK)`, `component_id (FK -> components CASCADE)`, `storage_path`, `alt_text`, `width`, `height`, `is_primary`, `sort_order`, `created_at`.

### 3.4 `shop_components` *(Zero Price Columns)*
`id (PK)`, `shop_id (FK -> shops CASCADE)`, `component_id (FK -> components CASCADE)`, `availability_status (IN_STOCK | ON_ORDER | OUT_OF_STOCK)`, `is_enabled`, `approval_status`, `lead_time_note`, `shop_component_note`, `created_at`, `updated_at`. Unique `(shop_id, component_id)`.

### 3.5 `shop_component_commercials` *(Private Shop-Only Table — Never Customer-Accessible)*
`shop_component_id (PK/FK -> shop_components CASCADE)`, `shop_id (FK -> shops CASCADE)`, `currency (CHAR(3))`, `purchase_price_paise (BIGINT)`, `internal_selling_price_paise (BIGINT)`, `target_margin_bps (INT)`, `supplier_note`, `updated_at`.

### 3.6 `compatibility_rules`
`id (PK)`, `code (UNIQUE)`, `name`, `severity (BLOCKING | ADVISORY)`, `source_category_slug`, `target_category_slug`, `rule_type`, `rule_config (JSONB)`, `message_template`, `is_active`, `created_at`, `updated_at`.

---

## 4. Saved Builds & Enquiries

### 4.1 `pc_builds` & 4.2 `pc_build_items` *(Zero Price Columns)*
- **`pc_builds`**: `id (PK)`, `customer_id (FK -> profiles CASCADE)`, `shop_id (FK -> shops SET NULL)`, `name`, `purpose`, `compatibility_status`, `compatibility_report (JSONB)`, `estimated_load_watts`, `recommended_psu_watts`, `build_status (DRAFT | SAVED | ARCHIVED)`, `deleted_at`, `created_at`, `updated_at`.
- **`pc_build_items`**: `id (PK)`, `build_id (FK -> pc_builds CASCADE)`, `category_id (FK -> component_categories RESTRICT)`, `component_id (FK -> components SET NULL)`, `quantity (CHECK >= 1)`, `component_snapshot (JSONB)`, `created_at`, `updated_at`.

### 4.3 `enquiries`, 4.4 `enquiry_items`, 4.5 `enquiry_internal_notes`, 4.6 `enquiry_status_history`
- **`enquiries`**: `id (PK)`, `enquiry_no (UNIQUE)`, `customer_id (FK -> profiles RESTRICT)`, `shop_id (FK -> shops RESTRICT)`, `build_id (FK -> pc_builds SET NULL)`, `build_hash`, `customer_requirements (JSONB)`, `configuration_snapshot (JSONB)`, `compatibility_status`, `estimated_load_watts`, `recommended_psu_watts`, `status`, `whatsapp_url_generated_at`, `whatsapp_opened_at`, `whatsapp_open_count`, `created_at`, `updated_at`.
- **`enquiry_items`**: `id (PK)`, `enquiry_id (FK -> enquiries CASCADE)`, `category_slug`, `category_name`, `component_id (FK -> components SET NULL)`, `sku_code`, `brand`, `model_name`, `quantity`, `availability_at_submit`, `specs_snapshot (JSONB)`, `created_at`.
- **`enquiry_internal_notes`** *(Strictly Shop-Private)*: `id (PK)`, `enquiry_id (FK -> enquiries CASCADE)`, `shop_id (FK -> shops CASCADE)`, `author_user_id (FK -> profiles RESTRICT)`, `note_text`, `internal_quote_ref`, `internal_quoted_total_paise`, `next_follow_up_at`, `created_at`, `updated_at`.
- **`enquiry_status_history`**: `id (PK)`, `enquiry_id (FK -> enquiries CASCADE)`, `from_status`, `to_status`, `changed_by_user_id (FK -> profiles RESTRICT)`, `note`, `created_at`.

---

## 5. Notifications, Reviews, Governance & Settings

- **`notifications`**: `id (PK)`, `user_id (FK -> profiles CASCADE)`, `shop_id (FK -> shops CASCADE NULLABLE)`, `channel`, `event_type`, `title`, `body`, `metadata (JSONB)`, `read_at`, `created_at`.
- **`shop_reviews`**: `id (PK)`, `shop_id (FK -> shops CASCADE)`, `customer_id (FK -> profiles CASCADE)`, `enquiry_id (UNIQUE FK -> enquiries CASCADE)`, `rating (CHECK 1..5)`, `comment`, `moderation_status`, `created_at`, `updated_at`.
- **`audit_logs`**: `id (PK)`, `actor_user_id (FK -> profiles SET NULL)`, `actor_role`, `action`, `entity_type`, `entity_id`, `before_state (JSONB)`, `after_state (JSONB)`, `ip_hash`, `user_agent`, `created_at`.
- **`platform_settings`**: `key (PK)`, `value (JSONB)`, `description`, `updated_by_user_id (FK -> profiles SET NULL)`, `updated_at`.
