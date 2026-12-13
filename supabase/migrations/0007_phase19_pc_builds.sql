-- =============================================================================
-- BuildMyRig Phase 19: Customer PC Builds, Saved Configuration Snapshots & RLS
-- Aligns with Phase 04 & Phase 17-18 architecture (ZERO commercial price columns)
-- =============================================================================

DO $$ BEGIN
  CREATE TYPE pc_build_status AS ENUM ('DRAFT', 'SAVED', 'SUBMITTED', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE compatibility_status AS ENUM ('COMPATIBLE', 'COMPATIBLE_WITH_WARNINGS', 'INCOMPATIBLE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. PC BUILDS (Customer configurations - ZERO price/margin columns)
CREATE TABLE IF NOT EXISTS public.pc_builds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  shop_id UUID REFERENCES public.shops(id) ON DELETE SET NULL,
  name VARCHAR(140) NOT NULL,
  purpose VARCHAR(64),
  purpose_notes VARCHAR(400),
  compatibility_status compatibility_status NOT NULL DEFAULT 'COMPATIBLE',
  compatibility_report JSONB NOT NULL DEFAULT '{"errors":[],"warnings":[],"missingCategories":[]}'::jsonb,
  estimated_load_watts INT NOT NULL DEFAULT 0 CHECK (estimated_load_watts >= 0),
  recommended_psu_watts INT NOT NULL DEFAULT 0 CHECK (recommended_psu_watts >= 0),
  build_status pc_build_status NOT NULL DEFAULT 'SAVED',
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. PC BUILD ITEMS (Preserves spec snapshots cleanly without prices)
CREATE TABLE IF NOT EXISTS public.pc_build_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  build_id UUID NOT NULL REFERENCES public.pc_builds(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.component_categories(id) ON DELETE RESTRICT,
  component_id UUID REFERENCES public.components(id) ON DELETE SET NULL,
  quantity INT NOT NULL DEFAULT 1 CHECK (quantity >= 1 AND quantity <= 24),
  component_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (build_id, component_id)
);

-- Automatic updated_at triggers
DROP TRIGGER IF EXISTS trg_pc_builds_updated_at ON public.pc_builds;
CREATE TRIGGER trg_pc_builds_updated_at
  BEFORE UPDATE ON public.pc_builds
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_pc_build_items_updated_at ON public.pc_build_items;
CREATE TRIGGER trg_pc_build_items_updated_at
  BEFORE UPDATE ON public.pc_build_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Indexes
CREATE INDEX IF NOT EXISTS idx_pc_builds_customer_updated
  ON public.pc_builds (customer_id, updated_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_pc_build_items_build_cat
  ON public.pc_build_items (build_id, category_id);

-- =============================================================================
-- Row Level Security Policies (Strict Customer Ownership)
-- =============================================================================

ALTER TABLE public.pc_builds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pc_build_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pc_builds_customer_own ON public.pc_builds;
CREATE POLICY pc_builds_customer_own ON public.pc_builds
  FOR ALL
  TO authenticated
  USING (customer_id = auth.uid() AND deleted_at IS NULL)
  WITH CHECK (customer_id = auth.uid());

DROP POLICY IF EXISTS pc_builds_admin_read ON public.pc_builds;
CREATE POLICY pc_builds_admin_read ON public.pc_builds
  FOR SELECT
  TO authenticated
  USING (public.is_super_admin());

DROP POLICY IF EXISTS pc_build_items_customer_own ON public.pc_build_items;
CREATE POLICY pc_build_items_customer_own ON public.pc_build_items
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.pc_builds b
      WHERE b.id = pc_build_items.build_id
        AND b.customer_id = auth.uid()
        AND b.deleted_at IS NULL
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.pc_builds b
      WHERE b.id = pc_build_items.build_id
        AND b.customer_id = auth.uid()
        AND b.deleted_at IS NULL
    )
  );
