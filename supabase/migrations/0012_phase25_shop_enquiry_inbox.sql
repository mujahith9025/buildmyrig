-- =============================================================================
-- BuildMyRig Phase 25: Shop Owner Dashboard, Enquiry Inbox, Internal Notes & RLS
-- Aligns with Phase 04 & Phases 23-24 (Strict Shop-Tenant Data Isolation)
-- =============================================================================

ALTER TABLE public.enquiries
  ADD COLUMN IF NOT EXISTS next_follow_up_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_shop_activity_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_enquiries_shop_follow_up
  ON public.enquiries (shop_id, next_follow_up_at)
  WHERE next_follow_up_at IS NOT NULL AND deleted_at IS NULL;

-- Strictly Shop-Owner / Authorized Shop Staff Private Notes Table (ZERO Customer RLS)
CREATE TABLE IF NOT EXISTS public.enquiry_internal_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES public.enquiries(id) ON DELETE CASCADE,
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  author_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  author_role shop_member_role NOT NULL DEFAULT 'OWNER',
  note_text TEXT NOT NULL CHECK (char_length(trim(note_text)) >= 2),
  internal_quote_ref VARCHAR(80),
  next_follow_up_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_enquiry_internal_notes_updated_at ON public.enquiry_internal_notes;
CREATE TRIGGER trg_enquiry_internal_notes_updated_at
  BEFORE UPDATE ON public.enquiry_internal_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_enquiry_internal_notes_shop_enquiry
  ON public.enquiry_internal_notes (shop_id, enquiry_id, created_at DESC);

-- =============================================================================
-- RLS Policies (Enforces Shop Isolation + Zero Customer Note Leakage)
-- =============================================================================

ALTER TABLE public.enquiry_internal_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS enquiry_internal_notes_shop_only ON public.enquiry_internal_notes;
CREATE POLICY enquiry_internal_notes_shop_only ON public.enquiry_internal_notes
  FOR ALL
  TO authenticated
  USING (
    public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
    OR public.is_super_admin()
  )
  WITH CHECK (
    public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
  );

DROP POLICY IF EXISTS enquiries_shop_member_update ON public.enquiries;
CREATE POLICY enquiries_shop_member_update ON public.enquiries
  FOR UPDATE
  TO authenticated
  USING (
    deleted_at IS NULL
    AND public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
  )
  WITH CHECK (
    deleted_at IS NULL
    AND public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
  );

DROP POLICY IF EXISTS enquiry_status_history_shop_insert ON public.enquiry_status_history;
CREATE POLICY enquiry_status_history_shop_insert ON public.enquiry_status_history
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.enquiries e
      WHERE e.id = enquiry_status_history.enquiry_id
        AND e.deleted_at IS NULL
        AND public.has_shop_member_role(e.shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
    )
  );

DROP POLICY IF EXISTS enquiry_activities_shop_insert ON public.enquiry_activities;
CREATE POLICY enquiry_activities_shop_insert ON public.enquiry_activities
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.enquiries e
      WHERE e.id = enquiry_activities.enquiry_id
        AND e.deleted_at IS NULL
        AND public.has_shop_member_role(e.shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
    )
  );
