-- =============================================================================
-- BuildMyRig Phase 16: Shop-Specific Inventory, Availability & Commercial Privacy
-- Aligns with Phase 04 & Phase 14–15 specifications
-- =============================================================================

DO $$ BEGIN
  CREATE TYPE shop_item_availability AS ENUM (
    'AVAILABLE',
    'LIMITED',
    'OUT_OF_STOCK',
    'TEMPORARILY_UNAVAILABLE',
    'DISCONTINUED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE shop_stock_status AS ENUM (
    'IN_STOCK',
    'LOW_STOCK',
    'ON_ORDER',
    'OUT_OF_STOCK'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. SHOP COMPONENTS (Shop-scoped availability — ZERO price/margin columns)
CREATE TABLE IF NOT EXISTS public.shop_components (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  component_id UUID NOT NULL REFERENCES public.components(id) ON DELETE CASCADE,
  availability_status shop_item_availability NOT NULL DEFAULT 'AVAILABLE',
  stock_status shop_stock_status NOT NULL DEFAULT 'IN_STOCK',
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  approval_status component_approval_status NOT NULL DEFAULT 'APPROVED',
  shop_sku VARCHAR(120),
  lead_time_note VARCHAR(120),
  internal_notes VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (shop_id, component_id)
);

-- 2. SHOP COMPONENT COMMERCIALS (Strictly private to Shop Owner/Manager — ZERO Customer RLS)
CREATE TABLE IF NOT EXISTS public.shop_component_commercials (
  shop_component_id UUID PRIMARY KEY REFERENCES public.shop_components(id) ON DELETE CASCADE,
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  purchase_price_paise BIGINT CHECK (purchase_price_paise IS NULL OR purchase_price_paise >= 0),
  internal_selling_price_paise BIGINT CHECK (internal_selling_price_paise IS NULL OR internal_selling_price_paise >= 0),
  target_margin_bps INT CHECK (target_margin_bps IS NULL OR target_margin_bps >= -10000),
  supplier_note TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Automatic updated_at triggers
DROP TRIGGER IF EXISTS trg_shop_components_updated_at ON public.shop_components;
CREATE TRIGGER trg_shop_components_updated_at
  BEFORE UPDATE ON public.shop_components
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_shop_commercials_updated_at ON public.shop_component_commercials;
CREATE TRIGGER trg_shop_commercials_updated_at
  BEFORE UPDATE ON public.shop_component_commercials
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent switching shop_id or component_id across shops or linking unapproved master SKUs
CREATE OR REPLACE FUNCTION public.guard_shop_component_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  comp_approved BOOLEAN;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.shop_id IS DISTINCT FROM OLD.shop_id OR NEW.component_id IS DISTINCT FROM OLD.component_id THEN
      RAISE EXCEPTION 'Cannot reassign shop_id or component_id on existing inventory item';
    END IF;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.components c
    WHERE c.id = NEW.component_id
      AND c.approval_status = 'APPROVED'
      AND c.is_active = TRUE
      AND c.deleted_at IS NULL
  ) INTO comp_approved;

  IF NOT comp_approved THEN
    RAISE EXCEPTION 'Shop inventory can only link active, approved master catalogue components';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_shop_components ON public.shop_components;
CREATE TRIGGER trg_guard_shop_components
  BEFORE INSERT OR UPDATE ON public.shop_components
  FOR EACH ROW EXECUTE FUNCTION public.guard_shop_component_integrity();

-- =============================================================================
-- Performance Indexes
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_shop_components_shop_filter
  ON public.shop_components (shop_id, is_enabled, availability_status, stock_status);

CREATE INDEX IF NOT EXISTS idx_shop_components_component_avail
  ON public.shop_components (component_id, is_enabled, availability_status);

CREATE INDEX IF NOT EXISTS idx_shop_components_shop_updated
  ON public.shop_components (shop_id, updated_at DESC);

-- =============================================================================
-- Row Level Security Policies (Strict Multi-Vendor & Commercial Isolation)
-- =============================================================================

ALTER TABLE public.shop_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_component_commercials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shop_components_public_read ON public.shop_components;
CREATE POLICY shop_components_public_read ON public.shop_components
  FOR SELECT
  USING (
    is_enabled = TRUE
    AND approval_status = 'APPROVED'
    AND availability_status IN ('AVAILABLE', 'LIMITED')
    AND EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = shop_components.shop_id
        AND s.approval_status = 'APPROVED'
        AND s.is_active = TRUE
        AND s.deleted_at IS NULL
    )
    AND EXISTS (
      SELECT 1 FROM public.components c
      WHERE c.id = shop_components.component_id
        AND c.approval_status = 'APPROVED'
        AND c.is_active = TRUE
        AND c.deleted_at IS NULL
    )
  );

DROP POLICY IF EXISTS shop_components_tenant_manage ON public.shop_components;
CREATE POLICY shop_components_tenant_manage ON public.shop_components
  FOR ALL
  TO authenticated
  USING (
    public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
    OR public.is_super_admin()
  )
  WITH CHECK (
    public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
    OR public.is_super_admin()
  );

-- Commercial table strictly isolated to approved shop Owner & Manager ONLY (0 Customer/Anon policies)
DROP POLICY IF EXISTS shop_commercials_owner_manager_only ON public.shop_component_commercials;
CREATE POLICY shop_commercials_owner_manager_only ON public.shop_component_commercials
  FOR ALL
  TO authenticated
  USING (
    public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER']::shop_member_role[])
  )
  WITH CHECK (
    public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER']::shop_member_role[])
  );

-- Customer-safe public SQL projection (never exposes internal_notes, shop_sku, or commercials)
CREATE OR REPLACE VIEW public.v_customer_shop_components AS
SELECT
  sc.id,
  sc.shop_id,
  sc.component_id,
  sc.availability_status,
  sc.stock_status,
  sc.updated_at
FROM public.shop_components sc
JOIN public.shops s ON s.id = sc.shop_id
JOIN public.components c ON c.id = sc.component_id
WHERE sc.is_enabled = TRUE
  AND sc.approval_status = 'APPROVED'
  AND sc.availability_status IN ('AVAILABLE', 'LIMITED')
  AND s.approval_status = 'APPROVED'
  AND s.is_active = TRUE
  AND s.deleted_at IS NULL
  AND c.approval_status = 'APPROVED'
  AND c.is_active = TRUE
  AND c.deleted_at IS NULL;
