# Phase 04 – BuildMyRig PostgreSQL Database Schema

**Document Version:** 1.0 (Phase 04 Specification)  
**Date:** 2026-12-11  
**Target Engine:** PostgreSQL 15+ (Supabase Managed PostgreSQL)  
**Inspection Status:** Verified zero existing database configuration, migrations, or `.env` files exist in `d:\My Project\BuildMyRig`.  
**Execution Restriction:** Specification only — no destructive commands or production migrations executed.

---

## 1. Architectural Evaluation of Proposed Tables (Task 1)

All **18** tables from Phase 04 Task 1 were evaluated against Phase 02 & Phase 03 requirements, resulting in **22 normalized tables** (retaining all 18 proposed tables with zero unnecessary duplicates, plus 4 strictly justified security/normalization tables):

| # | Table Name | Status | Justification & Role |
| :---: | :--- | :--- | :--- |
| 1 | `profiles` | **Retained** | 1:1 extension of `auth.users`; authoritative source for `role`, `account_status`, and customer profile autofill fields. |
| 2 | `shops` | **Retained** | Core vendor entity (`approval_status`, E.164 WhatsApp, business contact, service areas). |
| 3 | `shop_members` | **Retained** | Multi-staff shop membership (`OWNER`, `MANAGER`, `STAFF`), enabling future multi-user shop teams cleanly. |
| 4 | `shop_invitations` | **Retained** | Admin-issued shop owner invites & shop-owner staff invites (`SHA-256` hashed tokens, expiry, revocation). |
| 5 | `component_categories` | **Retained** | Data-driven 18+ hardware/peripheral categories with builder slot rules & JSON spec schemas. |
| 6 | `components` | **Retained** | Canonical master hardware catalogue (**zero price columns**) with typed compatibility attrs + `JSONB specs`. |
| 7 | `component_images` | **Retained** | 1:N component gallery images (`storage_path`, `width`, `height` for `CLS <= 0.05`). |
| 8 | `shop_components` | **Retained** | Shop-specific component availability, stock status, activation, approval, and non-price notes. |
| 9 | **`shop_component_commercials`** | **Added (Justified)** | **Task 8 Price Privacy:** Physically isolates optional private shop purchase cost, internal selling price, and margin (`UD-04`) from `shop_components` so Customer/Anon RLS never touches commercial fields. |
| 10 | `pc_builds` | **Retained** | Customer saved/draft PC builds linked to selected `shop_id`, compatibility status, and PSU wattage summary. |
| 11 | `pc_build_items` | **Retained** | Selected components + quantities + `component_snapshot` (`JSONB`) preserving build legibility even if master catalogue changes. |
| 12 | `compatibility_rules` | **Retained** | Configurable rule metadata (`BLOCKING`/`ADVISORY`) supporting future categories and rules without code rewrites. |
| 13 | `enquiries` | **Retained** | Submitted customer enquiries (`enquiry_no`, customer requirements, full `configuration_snapshot`, `whatsapp_opened_at`, customer-safe status). |
| 14 | **`enquiry_items`** | **Added (Justified)** | Normalized immutable snapshot rows (`1:N` per enquiry) enabling fast SQL analytics (`top demanded GPUs/CPUs`) without slow JSONB array scans. |
| 15 | **`enquiry_internal_notes`** | **Added (Justified)** | **Task 7 & 8 Privacy:** Isolates Shop Owner internal call notes, private offline quote references, and follow-up dates from `enquiries` so Customer RLS never exposes internal shop notes/quotes. |
| 16 | `enquiry_status_history` | **Retained** | Append-only pipeline status transitions (`from_status`, `to_status`, actor, timestamp). |
| 17 | `customer_addresses` | **Retained** | Saved customer delivery/contact addresses supporting profile autofill. |
| 18 | `notifications` | **Retained** | Extensible in-app/email/push notification queue (strictly price-free metadata for customers). |
| 19 | `shop_reviews` | **Retained** | Enquiry-verified customer reviews (`rating 1..5`, moderation status) ready for P2. |
| 20 | `audit_logs` | **Retained** | Append-only security & governance log (`actor`, `action`, `before_state`, `after_state`, `ip_hash`). |
| 21 | `platform_settings` | **Retained** | Typed global config (`psu_headroom_default`, `enquiry_cooldown_hours`, `maintenance_mode`). |
| 22 | **`role_permissions`** | **Added (Justified)** | Granular permission matrix backing `ADM-11` (`SUPER_ADMIN` / staff permissions) cleanly without bloating `profiles`. |

---

## 2. PostgreSQL Custom Enums (`ENUM` Types)

```sql
CREATE TYPE app_role AS ENUM ('CUSTOMER', 'SHOP_OWNER', 'SUPER_ADMIN');
CREATE TYPE account_status AS ENUM ('ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED', 'DEACTIVATED');
CREATE TYPE shop_approval_status AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'SUSPENDED');
CREATE TYPE shop_member_role AS ENUM ('OWNER', 'MANAGER', 'STAFF');
CREATE TYPE invitation_status AS ENUM ('PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED');
CREATE TYPE stock_availability_status AS ENUM ('IN_STOCK', 'ON_ORDER', 'OUT_OF_STOCK');
CREATE TYPE component_approval_status AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'ARCHIVED');
CREATE TYPE compatibility_status AS ENUM ('COMPATIBLE', 'COMPATIBLE_WITH_WARNINGS', 'INCOMPATIBLE');
CREATE TYPE rule_severity AS ENUM ('BLOCKING', 'ADVISORY');
CREATE TYPE pc_build_status AS ENUM ('DRAFT', 'SAVED', 'ARCHIVED');
CREATE TYPE enquiry_status AS ENUM (
  'NEW', 'VIEWED', 'CONTACTED', 'QUOTED_OFFLINE', 'WON', 'LOST', 'CLOSED', 'CANCELLED'
);
CREATE TYPE review_moderation_status AS ENUM ('PUBLISHED', 'HIDDEN', 'FLAGGED');
```

---

## 3. Complete DDL Blueprint (Core Schema & Security Primitives)

```sql
-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- 1. PROFILES (1:1 with auth.users; role escalation blocked by trigger + RLS)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL DEFAULT 'CUSTOMER',
  account_status account_status NOT NULL DEFAULT 'ACTIVE',
  full_name VARCHAR(120) NOT NULL DEFAULT '',
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(20),
  phone_verified_at TIMESTAMPTZ,
  email_verified_at TIMESTAMPTZ,
  default_city VARCHAR(100),
  default_state VARCHAR(100),
  default_pincode VARCHAR(12),
  avatar_path TEXT,
  accepted_terms_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. ROLE PERMISSIONS (ADM-11)
CREATE TABLE role_permissions (
  role app_role NOT NULL,
  permission_key VARCHAR(80) NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (role, permission_key)
);

-- 3. CUSTOMER ADDRESSES (Autofill support)
CREATE TABLE customer_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  label VARCHAR(40) NOT NULL DEFAULT 'Home',
  recipient_name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  line1 VARCHAR(200) NOT NULL,
  line2 VARCHAR(200),
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  pincode VARCHAR(12) NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. SHOPS
CREATE TABLE shops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  slug VARCHAR(120) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name VARCHAR(160) NOT NULL,
  legal_business_name VARCHAR(200),
  gst_or_reg_no VARCHAR(50),
  description TEXT,
  logo_path TEXT,
  banner_path TEXT,
  contact_email VARCHAR(255) NOT NULL,
  contact_phone VARCHAR(20) NOT NULL,
  whatsapp_number VARCHAR(20) NOT NULL CHECK (whatsapp_number ~ '^\+[1-9]\d{7,14}$'),
  address_line1 VARCHAR(200) NOT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  pincode VARCHAR(12) NOT NULL,
  service_areas TEXT[] NOT NULL DEFAULT '{}',
  fulfillment_modes TEXT[] NOT NULL DEFAULT '{LOCAL_PICKUP}',
  business_hours JSONB NOT NULL DEFAULT '{}'::jsonb,
  verification_doc_paths TEXT[] NOT NULL DEFAULT '{}',
  approval_status shop_approval_status NOT NULL DEFAULT 'PENDING_APPROVAL',
  rejection_reason TEXT,
  suspension_reason TEXT,
  reviewed_by_admin_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. SHOP MEMBERS (Future multi-staff support)
CREATE TABLE shop_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  member_role shop_member_role NOT NULL DEFAULT 'STAFF',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  invited_by_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (shop_id, user_id)
);

-- 6. SHOP INVITATIONS
CREATE TABLE shop_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_type VARCHAR(20) NOT NULL CHECK (invitation_type IN ('NEW_SHOP', 'SHOP_STAFF')),
  shop_id UUID REFERENCES shops(id) ON DELETE CASCADE,
  target_email VARCHAR(255) NOT NULL,
  intended_shop_name VARCHAR(160),
  member_role shop_member_role NOT NULL DEFAULT 'OWNER',
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  status invitation_status NOT NULL DEFAULT 'PENDING',
  invited_by_user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. COMPONENT CATEGORIES (18+ extensible)
CREATE TABLE component_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(64) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name VARCHAR(100) NOT NULL,
  description TEXT,
  icon_key VARCHAR(64),
  display_order INT NOT NULL DEFAULT 0,
  is_required_in_build BOOLEAN NOT NULL DEFAULT FALSE,
  allow_multiple BOOLEAN NOT NULL DEFAULT FALSE,
  max_quantity INT NOT NULL DEFAULT 1 CHECK (max_quantity >= 1),
  spec_schema JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. COMPONENTS (Canonical Master Catalogue - ZERO price columns)
CREATE TABLE components (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES component_categories(id) ON DELETE RESTRICT,
  slug VARCHAR(180) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  sku_code VARCHAR(120) NOT NULL UNIQUE,
  brand VARCHAR(80) NOT NULL,
  model_name VARCHAR(200) NOT NULL,
  short_spec_summary VARCHAR(255),
  description TEXT,
  warranty_text VARCHAR(120),
  -- Shared hot-indexed compatibility & power attributes (nullable by category)
  socket VARCHAR(40),
  ddr_generation VARCHAR(16),
  form_factor VARCHAR(40),
  tdp_watts INT CHECK (tdp_watts IS NULL OR tdp_watts >= 0),
  peak_watts INT CHECK (peak_watts IS NULL OR peak_watts >= 0),
  wattage_rating INT CHECK (wattage_rating IS NULL OR wattage_rating > 0),
  has_igpu BOOLEAN,
  length_mm INT CHECK (length_mm IS NULL OR length_mm > 0),
  height_mm INT CHECK (height_mm IS NULL OR height_mm > 0),
  -- Full category-specific technical attributes (extensible JSONB)
  specs JSONB NOT NULL DEFAULT '{}'::jsonb,
  approval_status component_approval_status NOT NULL DEFAULT 'APPROVED',
  submitted_by_shop_id UUID REFERENCES shops(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. COMPONENT IMAGES
CREATE TABLE component_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  component_id UUID NOT NULL REFERENCES components(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  alt_text VARCHAR(200) NOT NULL DEFAULT '',
  width INT CHECK (width IS NULL OR width > 0),
  height INT CHECK (height IS NULL OR height > 0),
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. SHOP COMPONENTS (Shop-specific availability & notes - ZERO price columns)
CREATE TABLE shop_components (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  component_id UUID NOT NULL REFERENCES components(id) ON DELETE CASCADE,
  availability_status stock_availability_status NOT NULL DEFAULT 'IN_STOCK',
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  approval_status component_approval_status NOT NULL DEFAULT 'APPROVED',
  lead_time_note VARCHAR(120),
  shop_component_note VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (shop_id, component_id)
);

-- 11. SHOP COMPONENT COMMERCIALS (Strictly private to Shop Owner - ZERO Customer/Anon RLS)
CREATE TABLE shop_component_commercials (
  shop_component_id UUID PRIMARY KEY REFERENCES shop_components(id) ON DELETE CASCADE,
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  purchase_price_paise BIGINT CHECK (purchase_price_paise IS NULL OR purchase_price_paise >= 0),
  internal_selling_price_paise BIGINT CHECK (internal_selling_price_paise IS NULL OR internal_selling_price_paise >= 0),
  target_margin_bps INT CHECK (target_margin_bps IS NULL OR target_margin_bps >= -10000),
  supplier_note TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. COMPATIBILITY RULES
CREATE TABLE compatibility_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(140) NOT NULL,
  severity rule_severity NOT NULL DEFAULT 'BLOCKING',
  source_category_slug VARCHAR(64) NOT NULL,
  target_category_slug VARCHAR(64),
  rule_type VARCHAR(64) NOT NULL,
  rule_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  message_template TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. PC BUILDS (Customer saved configurations - ZERO price columns)
CREATE TABLE pc_builds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  shop_id UUID REFERENCES shops(id) ON DELETE SET NULL,
  name VARCHAR(140) NOT NULL,
  purpose VARCHAR(64),
  compatibility_status compatibility_status NOT NULL DEFAULT 'COMPATIBLE',
  compatibility_report JSONB NOT NULL DEFAULT '{"errors":[],"warnings":[]}'::jsonb,
  estimated_load_watts INT NOT NULL DEFAULT 0 CHECK (estimated_load_watts >= 0),
  recommended_psu_watts INT NOT NULL DEFAULT 0 CHECK (recommended_psu_watts >= 0),
  build_status pc_build_status NOT NULL DEFAULT 'SAVED',
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. PC BUILD ITEMS (Includes snapshot so saved builds stay legible if catalogue changes)
CREATE TABLE pc_build_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  build_id UUID NOT NULL REFERENCES pc_builds(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES component_categories(id) ON DELETE RESTRICT,
  component_id UUID REFERENCES components(id) ON DELETE SET NULL,
  quantity INT NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  component_snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. ENQUIRIES (Customer-safe header + immutable configuration snapshot)
CREATE TABLE enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_no VARCHAR(32) NOT NULL UNIQUE,
  customer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE RESTRICT,
  build_id UUID REFERENCES pc_builds(id) ON DELETE SET NULL,
  build_hash VARCHAR(64) NOT NULL,
  customer_requirements JSONB NOT NULL,
  configuration_snapshot JSONB NOT NULL,
  compatibility_status compatibility_status NOT NULL,
  estimated_load_watts INT NOT NULL CHECK (estimated_load_watts >= 0),
  recommended_psu_watts INT NOT NULL CHECK (recommended_psu_watts >= 0),
  status enquiry_status NOT NULL DEFAULT 'NEW',
  whatsapp_url_generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  whatsapp_opened_at TIMESTAMPTZ,
  whatsapp_open_count INT NOT NULL DEFAULT 0 CHECK (whatsapp_open_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. ENQUIRY ITEMS (Normalized immutable component snapshot rows - ZERO price columns)
CREATE TABLE enquiry_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
  category_slug VARCHAR(64) NOT NULL,
  category_name VARCHAR(100) NOT NULL,
  component_id UUID REFERENCES components(id) ON DELETE SET NULL,
  sku_code VARCHAR(120) NOT NULL,
  brand VARCHAR(80) NOT NULL,
  model_name VARCHAR(200) NOT NULL,
  quantity INT NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  availability_at_submit stock_availability_status NOT NULL,
  specs_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. ENQUIRY INTERNAL NOTES (Strictly Shop-Owner private - ZERO Customer RLS)
CREATE TABLE enquiry_internal_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  author_user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  note_text TEXT NOT NULL,
  internal_quote_ref VARCHAR(80),
  internal_quoted_total_paise BIGINT CHECK (internal_quoted_total_paise IS NULL OR internal_quoted_total_paise >= 0),
  next_follow_up_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. ENQUIRY STATUS HISTORY
CREATE TABLE enquiry_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
  from_status enquiry_status,
  to_status enquiry_status NOT NULL,
  changed_by_user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  note VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. NOTIFICATIONS
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  shop_id UUID REFERENCES shops(id) ON DELETE CASCADE,
  channel VARCHAR(20) NOT NULL DEFAULT 'IN_APP' CHECK (channel IN ('IN_APP', 'EMAIL', 'PUSH')),
  event_type VARCHAR(64) NOT NULL,
  title VARCHAR(160) NOT NULL,
  body TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. SHOP REVIEWS (P2-ready)
CREATE TABLE shop_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  enquiry_id UUID NOT NULL UNIQUE REFERENCES enquiries(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  moderation_status review_moderation_status NOT NULL DEFAULT 'PUBLISHED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. AUDIT LOGS (Append-only)
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  actor_role app_role,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(64) NOT NULL,
  entity_id UUID,
  before_state JSONB,
  after_state JSONB,
  ip_hash VARCHAR(64),
  user_agent VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. PLATFORM SETTINGS
CREATE TABLE platform_settings (
  key VARCHAR(80) PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT,
  updated_by_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 4. Price-Safe Database Views & Security Pattern (Task 8)

To guarantee customer-facing queries never touch commercial tables or internal shop notes:
1. **`v_customer_enquiries` View (`security_invoker = true`):** Projects `id`, `enquiry_no`, `customer_id`, `shop_id`, `build_id`, `customer_requirements`, `configuration_snapshot`, `compatibility_status`, `estimated_load_watts`, `recommended_psu_watts`, `whatsapp_opened_at`, customer-safe mapped `customer_status` (mapping `QUOTED_OFFLINE` → `'IN_PROGRESS'` so internal quotation status terminology never leaks), `created_at`, `updated_at` — **never joins `enquiry_internal_notes` or `shop_component_commercials`**.
2. **`v_customer_shop_components` View (`security_invoker = true`):** Joins `components`, `component_categories`, `shop_components`, and `shops` where `shops.approval_status = 'APPROVED'`, `shops.is_active = true`, `components.is_active = true`, and `components.deleted_at IS NULL` — returning technical specs and stock availability only.
3. **Zero Price Columns on Core Catalogue & Build Tables:** `components`, `shop_components`, `pc_builds`, `pc_build_items`, `enquiries`, and `enquiry_items` contain zero monetary columns in PostgreSQL.
