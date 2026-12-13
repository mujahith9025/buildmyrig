-- =============================================================================
-- BuildMyRig Phase 22: Final PC Build Summary, Customer Requirements & Prepared Snapshot
-- Aligns with Phase 04 & Phases 19-21 (Zero commercial price/margin columns)
-- =============================================================================

ALTER TABLE public.pc_builds
  ADD COLUMN IF NOT EXISTS customer_requirements JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS prepared_snapshot JSONB,
  ADD COLUMN IF NOT EXISTS prepared_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_pc_builds_prepared_at
  ON public.pc_builds (customer_id, prepared_at DESC)
  WHERE prepared_at IS NOT NULL AND deleted_at IS NULL;

COMMENT ON COLUMN public.pc_builds.customer_requirements IS
  'Customer usage notes, target software/gaming expectations, purchase timeframe, and confirmed contact metadata (zero prices).';

COMMENT ON COLUMN public.pc_builds.prepared_snapshot IS
  'Server-validated immutable build configuration + compatibility + shop/customer snapshot prepared for Stage 5 enquiry submission.';
