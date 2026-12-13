-- =============================================================================
-- BuildMyRig Phase 11 Reference Schema Bootstrap (Derived from docs/phase-04/)
-- NOTE: Non-executed in Phase 11; review and apply once Supabase project is linked.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Role & Workflow Enums
DO $$ BEGIN
  CREATE TYPE app_role AS ENUM ('CUSTOMER', 'SHOP_OWNER', 'SUPER_ADMIN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE account_status AS ENUM ('ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED', 'DEACTIVATED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE shop_approval_status AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'SUSPENDED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE enquiry_status AS ENUM (
    'NEW',
    'WHATSAPP_INITIATED',
    'CONTACTED',
    'UNDER_DISCUSSION',
    'QUOTATION_SHARED',
    'CONFIRMED',
    'COMPLETED',
    'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Core Profiles Table (No commercial or price columns allowed on customer-accessible views)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL DEFAULT 'CUSTOMER',
  account_status account_status NOT NULL DEFAULT 'ACTIVE',
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  phone_verified_at TIMESTAMPTZ,
  email_verified_at TIMESTAMPTZ,
  default_city TEXT,
  default_state TEXT,
  default_pincode TEXT,
  avatar_path TEXT,
  accepted_terms_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Shops Table
CREATE TABLE IF NOT EXISTS public.shops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  legal_business_name TEXT,
  gst_or_reg_no TEXT,
  description TEXT,
  logo_path TEXT,
  banner_path TEXT,
  contact_email TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL,
  address_line1 TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT NOT NULL,
  service_areas TEXT[] NOT NULL DEFAULT '{}',
  fulfillment_modes TEXT[] NOT NULL DEFAULT '{}',
  approval_status shop_approval_status NOT NULL DEFAULT 'PENDING_APPROVAL',
  rejection_reason TEXT,
  suspension_reason TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Baseline RLS enablement
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
