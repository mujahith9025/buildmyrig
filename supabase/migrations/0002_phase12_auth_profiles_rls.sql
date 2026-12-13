-- =============================================================================
-- BuildMyRig Phase 12: Authentication, User Profiles, Shop Invites & Security RLS
-- Aligns with Phase 04 & Phase 05 specifications (Non-executed in offline workspace)
-- =============================================================================

DO $$ BEGIN
  CREATE TYPE shop_member_role AS ENUM ('OWNER', 'MANAGER', 'STAFF');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE invitation_status AS ENUM ('PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Extend shops table with review audit & verification columns from Phase 04
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS verification_doc_paths TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS reviewed_by_admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

-- Customer saved addresses for profile autofill
CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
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

-- Multi-member shop associations
CREATE TABLE IF NOT EXISTS public.shop_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_role shop_member_role NOT NULL DEFAULT 'STAFF',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  invited_by_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (shop_id, user_id)
);

-- Controlled admin & owner shop invitations
CREATE TABLE IF NOT EXISTS public.shop_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_type VARCHAR(20) NOT NULL CHECK (invitation_type IN ('NEW_SHOP', 'SHOP_STAFF')),
  shop_id UUID REFERENCES public.shops(id) ON DELETE CASCADE,
  target_email VARCHAR(255) NOT NULL,
  intended_shop_name VARCHAR(160),
  member_role shop_member_role NOT NULL DEFAULT 'OWNER',
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  status invitation_status NOT NULL DEFAULT 'PENDING',
  invited_by_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Immutable role permissions lookup
CREATE TABLE IF NOT EXISTS public.role_permissions (
  role app_role NOT NULL,
  permission_key VARCHAR(80) NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (role, permission_key)
);

-- Immutable audit log table
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role app_role,
  action VARCHAR(120) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id TEXT,
  before_state JSONB,
  after_state JSONB,
  ip_hash VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- Security Helper Functions (SECURITY DEFINER, safe search_path)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND account_status = 'ACTIVE';
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'SUPER_ADMIN'
      AND account_status = 'ACTIVE'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_approved_shop_member(target_shop_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.shops s
    JOIN public.profiles p ON p.id = auth.uid()
    LEFT JOIN public.shop_members sm ON sm.shop_id = s.id AND sm.user_id = auth.uid() AND sm.is_active = TRUE
    WHERE s.id = target_shop_id
      AND s.approval_status = 'APPROVED'
      AND s.is_active = TRUE
      AND s.deleted_at IS NULL
      AND p.role = 'SHOP_OWNER'
      AND p.account_status = 'ACTIVE'
      AND (s.owner_user_id = auth.uid() OR sm.id IS NOT NULL)
  );
$$;

-- =============================================================================
-- Anti-Privilege-Escalation & Automatic Timestamp Triggers
-- =============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.account_status IS DISTINCT FROM OLD.account_status) THEN
    IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
       AND NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Unauthorized modification of role or account_status';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_shop_approval_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (
    NEW.approval_status IS DISTINCT FROM OLD.approval_status
    OR NEW.reviewed_by_admin_id IS DISTINCT FROM OLD.reviewed_by_admin_id
    OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
    OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason
    OR NEW.suspension_reason IS DISTINCT FROM OLD.suspension_reason
  ) THEN
    IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
       AND NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Unauthorized modification of shop approval status';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Forces public Auth sign-ups to CUSTOMER role regardless of client metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    role,
    account_status,
    full_name,
    email,
    phone,
    default_city,
    default_state,
    default_pincode,
    accepted_terms_at,
    email_verified_at
  )
  VALUES (
    NEW.id,
    'CUSTOMER',
    'ACTIVE',
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), ''),
    COALESCE(NEW.email, ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'phone'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'default_city'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'default_state'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'default_pincode'), ''),
    CASE
      WHEN (NEW.raw_user_meta_data ->> 'accepted_terms_at') IS NOT NULL
      THEN (NEW.raw_user_meta_data ->> 'accepted_terms_at')::timestamptz
      ELSE NOW()
    END,
    NEW.email_confirmed_at
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_guard_profiles ON public.profiles;
CREATE TRIGGER trg_guard_profiles
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_privileged_columns();

DROP TRIGGER IF EXISTS trg_guard_shops ON public.shops;
CREATE TRIGGER trg_guard_shops
  BEFORE UPDATE ON public.shops
  FOR EACH ROW EXECUTE FUNCTION public.guard_shop_approval_columns();

DROP TRIGGER IF EXISTS trg_auth_user_created ON auth.users;
CREATE TRIGGER trg_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- Row Level Security Policies (Deny-by-default)
-- =============================================================================

ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles
DROP POLICY IF EXISTS profiles_select_self_or_admin ON public.profiles;
CREATE POLICY profiles_select_self_or_admin ON public.profiles
  FOR SELECT
  USING (id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS profiles_update_self_or_admin ON public.profiles;
CREATE POLICY profiles_update_self_or_admin ON public.profiles
  FOR UPDATE
  USING (id = auth.uid() OR public.is_super_admin())
  WITH CHECK (id = auth.uid() OR public.is_super_admin());

-- Customer Addresses
DROP POLICY IF EXISTS customer_addresses_own ON public.customer_addresses;
CREATE POLICY customer_addresses_own ON public.customer_addresses
  FOR ALL
  USING (customer_id = auth.uid() AND deleted_at IS NULL)
  WITH CHECK (customer_id = auth.uid());

-- Shops
DROP POLICY IF EXISTS shops_public_approved_or_owner_admin ON public.shops;
CREATE POLICY shops_public_approved_or_owner_admin ON public.shops
  FOR SELECT
  USING (
    (approval_status = 'APPROVED' AND is_active = TRUE AND deleted_at IS NULL)
    OR owner_user_id = auth.uid()
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS shops_insert_owner_pending ON public.shops;
CREATE POLICY shops_insert_owner_pending ON public.shops
  FOR INSERT
  WITH CHECK (
    owner_user_id = auth.uid()
    AND approval_status = 'PENDING_APPROVAL'
  );

DROP POLICY IF EXISTS shops_update_owner_or_admin ON public.shops;
CREATE POLICY shops_update_owner_or_admin ON public.shops
  FOR UPDATE
  USING (
    (owner_user_id = auth.uid() AND approval_status <> 'SUSPENDED')
    OR public.is_super_admin()
  )
  WITH CHECK (
    (owner_user_id = auth.uid() AND approval_status <> 'SUSPENDED')
    OR public.is_super_admin()
  );

-- Shop Members
DROP POLICY IF EXISTS shop_members_select_own_or_admin ON public.shop_members;
CREATE POLICY shop_members_select_own_or_admin ON public.shop_members
  FOR SELECT
  USING (user_id = auth.uid() OR public.is_approved_shop_member(shop_id) OR public.is_super_admin());

-- Shop Invitations (Super Admin only; tokens redeemed server-side via hashed RPC/service_role)
DROP POLICY IF EXISTS shop_invitations_admin_only ON public.shop_invitations;
CREATE POLICY shop_invitations_admin_only ON public.shop_invitations
  FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- Audit Logs (Read-only for Super Admin; writes restricted to server service_role/triggers)
DROP POLICY IF EXISTS audit_logs_admin_read ON public.audit_logs;
CREATE POLICY audit_logs_admin_read ON public.audit_logs
  FOR SELECT
  USING (public.is_super_admin());

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_profiles_role_status ON public.profiles(role, account_status);
CREATE INDEX IF NOT EXISTS idx_customer_addresses_customer ON public.customer_addresses(customer_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_shops_owner_approval ON public.shops(owner_user_id, approval_status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_created ON public.audit_logs(actor_user_id, created_at DESC);
