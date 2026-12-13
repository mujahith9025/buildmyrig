-- =============================================================================
-- BuildMyRig Phase 14: Multi-Vendor Shop Profiles, Membership, Storage & RLS
-- Aligns with Phase 03, Phase 04 & Phase 05 specifications
-- =============================================================================

-- Extend shops table with operating hours, optional coordinates, and greeting
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS business_hours JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS latitude NUMERIC(9, 6),
  ADD COLUMN IF NOT EXISTS longitude NUMERIC(9, 6),
  ADD COLUMN IF NOT EXISTS whatsapp_greeting TEXT;

-- =============================================================================
-- Multi-Vendor Membership & Role-Scoped RLS Helpers
-- =============================================================================

CREATE OR REPLACE FUNCTION public.has_shop_member_role(
  target_shop_id UUID,
  allowed_roles shop_member_role[]
)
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
    LEFT JOIN public.shop_members sm
      ON sm.shop_id = s.id AND sm.user_id = auth.uid() AND sm.is_active = TRUE
    WHERE s.id = target_shop_id
      AND s.approval_status = 'APPROVED'
      AND s.deleted_at IS NULL
      AND p.role = 'SHOP_OWNER'
      AND p.account_status = 'ACTIVE'
      AND (
        (s.owner_user_id = auth.uid() AND 'OWNER' = ANY(allowed_roles))
        OR (sm.id IS NOT NULL AND sm.member_role = ANY(allowed_roles))
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_shop_owner_only(target_shop_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_shop_member_role(target_shop_id, ARRAY['OWNER']::shop_member_role[]);
$$;

-- =============================================================================
-- Updated RLS for shops & shop_members (Tenant & Role Isolation)
-- =============================================================================

DROP POLICY IF EXISTS shops_public_approved_or_owner_admin ON public.shops;
CREATE POLICY shops_public_approved_or_owner_admin ON public.shops
  FOR SELECT
  USING (
    (approval_status = 'APPROVED' AND is_active = TRUE AND deleted_at IS NULL)
    OR owner_user_id = auth.uid()
    OR public.has_shop_member_role(id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS shops_update_owner_or_admin ON public.shops;
CREATE POLICY shops_update_owner_or_admin ON public.shops
  FOR UPDATE
  USING (
    public.has_shop_member_role(id, ARRAY['OWNER', 'MANAGER']::shop_member_role[])
    OR public.is_super_admin()
  )
  WITH CHECK (
    public.has_shop_member_role(id, ARRAY['OWNER', 'MANAGER']::shop_member_role[])
    OR public.is_super_admin()
  );

-- Restrict shop_members reads to members of the same approved shop or Super Admin;
-- restrict INSERT/UPDATE/DELETE strictly to primary shop OWNER or Super Admin.
DROP POLICY IF EXISTS shop_members_select_own_or_admin ON public.shop_members;
CREATE POLICY shop_members_select_own_or_admin ON public.shop_members
  FOR SELECT
  USING (
    user_id = auth.uid()
    OR public.is_approved_shop_member(shop_id)
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS shop_members_owner_manage ON public.shop_members;
CREATE POLICY shop_members_owner_manage ON public.shop_members
  FOR ALL
  USING (public.is_shop_owner_only(shop_id) OR public.is_super_admin())
  WITH CHECK (public.is_shop_owner_only(shop_id) OR public.is_super_admin());

-- =============================================================================
-- Supabase Storage Buckets & Per-Shop Isolation Policies
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'shop-assets',
  'shop-assets',
  TRUE,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
  SET public = TRUE,
      file_size_limit = 2097152,
      allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'shop-verification-docs',
  'shop-verification-docs',
  FALSE,
  10485760,
  ARRAY['application/pdf', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS shop_assets_public_read ON storage.objects;
CREATE POLICY shop_assets_public_read ON storage.objects
  FOR SELECT
  USING (bucket_id = 'shop-assets');

DROP POLICY IF EXISTS shop_assets_tenant_write ON storage.objects;
CREATE POLICY shop_assets_tenant_write ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'shop-assets'
    AND (
      public.has_shop_member_role(
        NULLIF((storage.foldername(name))[1], '')::uuid,
        ARRAY['OWNER', 'MANAGER']::shop_member_role[]
      )
      OR public.is_super_admin()
    )
  );

DROP POLICY IF EXISTS shop_assets_tenant_update ON storage.objects;
CREATE POLICY shop_assets_tenant_update ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'shop-assets'
    AND (
      public.has_shop_member_role(
        NULLIF((storage.foldername(name))[1], '')::uuid,
        ARRAY['OWNER', 'MANAGER']::shop_member_role[]
      )
      OR public.is_super_admin()
    )
  );

DROP POLICY IF EXISTS shop_assets_tenant_delete ON storage.objects;
CREATE POLICY shop_assets_tenant_delete ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'shop-assets'
    AND (
      public.has_shop_member_role(
        NULLIF((storage.foldername(name))[1], '')::uuid,
        ARRAY['OWNER', 'MANAGER']::shop_member_role[]
      )
      OR public.is_super_admin()
    )
  );

-- Composite index for public shop discovery (city + fulfillment + approval)
CREATE INDEX IF NOT EXISTS idx_shops_public_discovery
  ON public.shops (approval_status, is_active, city)
  WHERE deleted_at IS NULL;
