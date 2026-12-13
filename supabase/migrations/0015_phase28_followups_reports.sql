-- =============================================================================
-- BuildMyRig Phase 28: Follow-Up Management, Communication Visibility & Reports
-- =============================================================================

ALTER TABLE public.enquiry_activities
  ADD COLUMN IF NOT EXISTS visibility_level VARCHAR(24) NOT NULL DEFAULT 'INTERNAL'
    CHECK (visibility_level IN ('CUSTOMER_VISIBLE', 'INTERNAL'));

-- Backfill visibility level on historical rows truthfully
UPDATE public.enquiry_activities
SET visibility_level = CASE
  WHEN activity_type IN (
    'SHOP_NOTE_ADDED',
    'SHOP_NOTE_EDITED',
    'SHOP_NOTE_DELETED',
    'SHOP_FOLLOW_UP_UPDATED',
    'SHOP_FOLLOW_UP_CREATED',
    'SHOP_FOLLOW_UP_COMPLETED',
    'SHOP_FOLLOW_UP_RESCHEDULED',
    'SHOP_FOLLOW_UP_CANCELLED',
    'SHOP_AVAILABILITY_REVALIDATED',
    'SHOP_COMMUNICATION_LOGGED'
  ) THEN 'INTERNAL'
  ELSE 'CUSTOMER_VISIBLE'
END;

CREATE TABLE IF NOT EXISTS public.enquiry_follow_ups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES public.enquiries(id) ON DELETE CASCADE,
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  assigned_to_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  follow_up_type VARCHAR(50) NOT NULL CHECK (
    follow_up_type IN (
      'CALL_CUSTOMER',
      'WHATSAPP_FOLLOW_UP',
      'CHECK_COMPONENT_AVAILABILITY',
      'DISCUSS_CONFIGURATION_CHANGES',
      'FOLLOW_UP_ON_QUOTATION',
      'CONFIRM_CUSTOMER_DECISION',
      'OTHER'
    )
  ),
  scheduled_for TIMESTAMPTZ NOT NULL,
  priority VARCHAR(16) NOT NULL DEFAULT 'NORMAL' CHECK (
    priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')
  ),
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (
    status IN ('PENDING', 'COMPLETED', 'CANCELLED')
  ),
  note TEXT,
  outcome_note TEXT,
  completed_at TIMESTAMPTZ,
  completed_by_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  cancelled_at TIMESTAMPTZ,
  cancellation_reason VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.enquiry_follow_ups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS enquiry_follow_ups_shop_select ON public.enquiry_follow_ups;
CREATE POLICY enquiry_follow_ups_shop_select ON public.enquiry_follow_ups
  FOR SELECT
  TO authenticated
  USING (
    public.is_approved_shop_member(shop_id)
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS enquiry_follow_ups_shop_insert ON public.enquiry_follow_ups;
CREATE POLICY enquiry_follow_ups_shop_insert ON public.enquiry_follow_ups
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
  );

DROP POLICY IF EXISTS enquiry_follow_ups_shop_update ON public.enquiry_follow_ups;
CREATE POLICY enquiry_follow_ups_shop_update ON public.enquiry_follow_ups
  FOR UPDATE
  TO authenticated
  USING (
    public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
  )
  WITH CHECK (
    public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
  );

CREATE INDEX IF NOT EXISTS idx_enquiry_follow_ups_shop_status_schedule
  ON public.enquiry_follow_ups (shop_id, status, scheduled_for ASC);

CREATE INDEX IF NOT EXISTS idx_enquiry_follow_ups_enquiry_created
  ON public.enquiry_follow_ups (enquiry_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_enquiry_follow_ups_assigned_status
  ON public.enquiry_follow_ups (assigned_to_user_id, status, scheduled_for ASC)
  WHERE assigned_to_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_enquiries_shop_created_status
  ON public.enquiries (shop_id, created_at DESC, status)
  WHERE deleted_at IS NULL;
