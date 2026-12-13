-- =============================================================================
-- BuildMyRig Phase 15: Master PC Component Catalogue, 19 Categories & Images
-- ZERO price/cost/margin columns live on component_categories or components.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pg_trgm";

DO $$ BEGIN
  CREATE TYPE component_approval_status AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. Component Categories (19 Seeded Categories + Extensible Spec Schema)
CREATE TABLE IF NOT EXISTS public.component_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(64) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name VARCHAR(100) NOT NULL,
  description TEXT,
  image_path TEXT,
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

-- 2. Master Components (ZERO commercial pricing columns)
CREATE TABLE IF NOT EXISTS public.components (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.component_categories(id) ON DELETE RESTRICT,
  slug VARCHAR(180) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  sku_code VARCHAR(120) NOT NULL UNIQUE,
  brand VARCHAR(80) NOT NULL,
  model_name VARCHAR(200) NOT NULL,
  short_spec_summary VARCHAR(255),
  description TEXT,
  warranty_text VARCHAR(120),
  -- Typed, B-tree-indexed compatibility & power attributes
  socket VARCHAR(40),
  ddr_generation VARCHAR(16),
  form_factor VARCHAR(40),
  tdp_watts INT CHECK (tdp_watts IS NULL OR tdp_watts >= 0),
  peak_watts INT CHECK (peak_watts IS NULL OR peak_watts >= 0),
  wattage_rating INT CHECK (wattage_rating IS NULL OR wattage_rating > 0),
  has_igpu BOOLEAN,
  length_mm INT CHECK (length_mm IS NULL OR length_mm > 0),
  height_mm INT CHECK (height_mm IS NULL OR height_mm > 0),
  -- Category-specific validated JSONB specifications
  specs JSONB NOT NULL DEFAULT '{}'::jsonb,
  approval_status component_approval_status NOT NULL DEFAULT 'APPROVED',
  rejection_reason TEXT,
  submitted_by_shop_id UUID REFERENCES public.shops(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Component Gallery Images
CREATE TABLE IF NOT EXISTS public.component_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  component_id UUID NOT NULL REFERENCES public.components(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  alt_text VARCHAR(200),
  display_order INT NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  width INT,
  height INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Automatic updated_at triggers
DROP TRIGGER IF EXISTS trg_categories_updated_at ON public.component_categories;
CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.component_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_components_updated_at ON public.components;
CREATE TRIGGER trg_components_updated_at
  BEFORE UPDATE ON public.components
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent shop owners from self-publishing proposed components
CREATE OR REPLACE FUNCTION public.guard_component_approval_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (
    NEW.approval_status IS DISTINCT FROM OLD.approval_status
    OR NEW.is_active IS DISTINCT FROM OLD.is_active
    OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at
  ) THEN
    IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
       AND NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Only Super Admin may approve, activate, or archive master components';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_components ON public.components;
CREATE TRIGGER trg_guard_components
  BEFORE UPDATE ON public.components
  FOR EACH ROW EXECUTE FUNCTION public.guard_component_approval_columns();

-- =============================================================================
-- Indexes for Paginated Search, Filtering & Compatibility Lookups
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_categories_order_active
  ON public.component_categories (is_active, display_order ASC);

CREATE INDEX IF NOT EXISTS idx_components_catalogue_filter
  ON public.components (category_id, approval_status, is_active, brand)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_components_compat_attrs
  ON public.components (socket, ddr_generation, form_factor)
  WHERE deleted_at IS NULL AND approval_status = 'APPROVED' AND is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_components_search_trgm
  ON public.components USING gin ((brand || ' ' || model_name || ' ' || sku_code) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_components_specs_gin
  ON public.components USING gin (specs jsonb_path_ops);

CREATE INDEX IF NOT EXISTS idx_component_images_comp_order
  ON public.component_images (component_id, is_primary DESC, display_order ASC);

-- =============================================================================
-- Row Level Security Policies
-- =============================================================================

ALTER TABLE public.component_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.components ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.component_images ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS categories_public_read ON public.component_categories;
CREATE POLICY categories_public_read ON public.component_categories
  FOR SELECT
  USING (is_active = TRUE OR public.is_super_admin());

DROP POLICY IF EXISTS categories_admin_write ON public.component_categories;
CREATE POLICY categories_admin_write ON public.component_categories
  FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS components_public_or_admin_read ON public.components;
CREATE POLICY components_public_or_admin_read ON public.components
  FOR SELECT
  USING (
    (approval_status = 'APPROVED' AND is_active = TRUE AND deleted_at IS NULL)
    OR (
      submitted_by_shop_id IS NOT NULL
      AND public.is_approved_shop_member(submitted_by_shop_id)
    )
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS components_shop_propose_pending ON public.components;
CREATE POLICY components_shop_propose_pending ON public.components
  FOR INSERT
  WITH CHECK (
    approval_status = 'PENDING_APPROVAL'
    AND is_active = FALSE
    AND submitted_by_shop_id IS NOT NULL
    AND public.is_approved_shop_member(submitted_by_shop_id)
  );

DROP POLICY IF EXISTS components_admin_all ON public.components;
CREATE POLICY components_admin_all ON public.components
  FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS component_images_public_read ON public.component_images;
CREATE POLICY component_images_public_read ON public.component_images
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.components c
      WHERE c.id = component_images.component_id
        AND (
          (c.approval_status = 'APPROVED' AND c.is_active = TRUE AND c.deleted_at IS NULL)
          OR public.is_super_admin()
        )
    )
  );

DROP POLICY IF EXISTS component_images_admin_all ON public.component_images;
CREATE POLICY component_images_admin_all ON public.component_images
  FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- =============================================================================
-- Storage Bucket for Component & Category Images
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'component-images',
  'component-images',
  TRUE,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
  SET public = TRUE,
      file_size_limit = 2097152,
      allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS component_images_bucket_public_read ON storage.objects;
CREATE POLICY component_images_bucket_public_read ON storage.objects
  FOR SELECT
  USING (bucket_id = 'component-images');

DROP POLICY IF EXISTS component_images_bucket_admin_write ON storage.objects;
CREATE POLICY component_images_bucket_admin_write ON storage.objects
  FOR ALL
  TO authenticated
  USING (bucket_id = 'component-images' AND public.is_super_admin())
  WITH CHECK (bucket_id = 'component-images' AND public.is_super_admin());

-- =============================================================================
-- Seed All 19 Approved Categories (Idempotent)
-- =============================================================================

INSERT INTO public.component_categories (slug, name, description, icon_key, display_order, is_required_in_build, allow_multiple, max_quantity)
VALUES
  ('processor', 'Processor', 'Desktop CPUs (AMD Ryzen & Intel Core series)', 'cpu', 1, TRUE, FALSE, 1),
  ('motherboard', 'Motherboard', 'Socket-matched ATX, Micro-ATX, and Mini-ITX motherboards', 'circuit-board', 2, TRUE, FALSE, 1),
  ('ram', 'RAM', 'DDR4 and DDR5 desktop memory kits', 'memory-stick', 3, TRUE, TRUE, 4),
  ('gpu', 'Graphics Card', 'Dedicated PCIe GPUs for gaming, rendering, and AI workloads', 'monitor', 4, FALSE, TRUE, 2),
  ('ssd', 'SSD', 'NVMe M.2 and 2.5-inch SATA solid state drives', 'hard-drive', 5, TRUE, TRUE, 4),
  ('hdd', 'HDD', '3.5-inch and 2.5-inch high-capacity hard disk drives', 'database', 6, FALSE, TRUE, 4),
  ('psu', 'Power Supply', 'Modular and non-modular ATX / SFX power supplies', 'zap', 7, TRUE, FALSE, 1),
  ('cabinet', 'Cabinet', 'Mid-tower, full-tower, and compact PC cases', 'box', 8, TRUE, FALSE, 1),
  ('cpu-cooler', 'CPU Cooler', 'Air tower coolers and AIO liquid coolers', 'fan', 9, FALSE, FALSE, 1),
  ('case-fans', 'Case Fans', 'PWM and ARGB chassis cooling fans', 'wind', 10, FALSE, TRUE, 12),
  ('monitor', 'Monitor', 'Gaming, creator, and office displays', 'tv', 11, FALSE, TRUE, 3),
  ('keyboard', 'Keyboard', 'Mechanical, magnetic, and wireless keyboards', 'keyboard', 12, FALSE, FALSE, 1),
  ('mouse', 'Mouse', 'Precision gaming and productivity mice', 'mouse', 13, FALSE, FALSE, 1),
  ('headset', 'Headset', 'Wired and wireless PC gaming headsets', 'headphones', 14, FALSE, FALSE, 1),
  ('wifi-adapter', 'Wi-Fi Adapter', 'PCIe and USB Wi-Fi 6/6E/7 wireless adapters', 'wifi', 15, FALSE, FALSE, 1),
  ('bluetooth-adapter', 'Bluetooth Adapter', 'Dedicated USB and expansion Bluetooth dongles', 'bluetooth', 16, FALSE, FALSE, 1),
  ('ups', 'UPS', 'Line-interactive and pure sine wave backup power units', 'battery-charging', 17, FALSE, FALSE, 1),
  ('os', 'Operating System', 'Windows and Linux desktop operating system licenses', 'disc', 18, FALSE, FALSE, 1),
  ('accessories', 'Accessories', 'Cables, thermal paste, capture cards, and mounts', 'wrench', 19, FALSE, TRUE, 10)
ON CONFLICT (slug) DO NOTHING;
