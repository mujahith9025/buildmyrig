-- =============================================================================
-- BuildMyRig Phase 31: Saved Comparisons & Customer Recommendation Decisions
-- Purely additive customer tables with strict owner-only RLS and ZERO pricing.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.saved_comparisons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  comparison_type VARCHAR(24) NOT NULL CHECK (comparison_type IN ('COMPONENTS', 'BUILDS')),
  title VARCHAR(140) NOT NULL,
  category_slug VARCHAR(64),
  item_ids UUID[] NOT NULL CHECK (array_length(item_ids, 1) BETWEEN 2 AND 4),
  shop_slug VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_saved_comparisons_updated_at ON public.saved_comparisons;
CREATE TRIGGER trg_saved_comparisons_updated_at
  BEFORE UPDATE ON public.saved_comparisons
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.recommendation_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  build_id UUID REFERENCES public.pc_builds(id) ON DELETE CASCADE,
  recommendation_key VARCHAR(160) NOT NULL,
  rule_code VARCHAR(80) NOT NULL,
  suggested_component_id UUID REFERENCES public.components(id) ON DELETE SET NULL,
  decision VARCHAR(20) NOT NULL CHECK (decision IN ('ACCEPTED', 'REJECTED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (customer_id, recommendation_key)
);

DROP TRIGGER IF EXISTS trg_recommendation_decisions_updated_at ON public.recommendation_decisions;
CREATE TRIGGER trg_recommendation_decisions_updated_at
  BEFORE UPDATE ON public.recommendation_decisions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_saved_comparisons_customer_created
  ON public.saved_comparisons (customer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_recommendation_decisions_customer_build
  ON public.recommendation_decisions (customer_id, build_id);

ALTER TABLE public.saved_comparisons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendation_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS saved_comparisons_owner_manage ON public.saved_comparisons;
CREATE POLICY saved_comparisons_owner_manage ON public.saved_comparisons
  FOR ALL
  TO authenticated
  USING (customer_id = auth.uid())
  WITH CHECK (customer_id = auth.uid());

DROP POLICY IF EXISTS recommendation_decisions_owner_manage ON public.recommendation_decisions;
CREATE POLICY recommendation_decisions_owner_manage ON public.recommendation_decisions
  FOR ALL
  TO authenticated
  USING (customer_id = auth.uid())
  WITH CHECK (customer_id = auth.uid());
