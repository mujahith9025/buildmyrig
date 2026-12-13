-- =============================================================================
-- BuildMyRig Phase 26: Enquiry Status Lifecycle, Quotation Tracking, Notes & Audit
-- Aligns with Phase 04 & Phases 23-25 (ZERO customer-facing pricing exposure)
-- =============================================================================

ALTER TABLE public.enquiries
  ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1 CHECK (version >= 1),
  ADD COLUMN IF NOT EXISTS quotation_shared_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS quotation_shared_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS quotation_ref VARCHAR(80),
  ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS confirmed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS completed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS cancellation_reason VARCHAR(255),
  ADD COLUMN IF NOT EXISTS reopened_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reopened_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reopen_reason VARCHAR(255);

-- Allow note authors OR Owner/Manager within the same approved shop to edit/delete private shop notes
DROP POLICY IF EXISTS enquiry_internal_notes_update_scoped ON public.enquiry_internal_notes;
CREATE POLICY enquiry_internal_notes_update_scoped ON public.enquiry_internal_notes
  FOR UPDATE
  TO authenticated
  USING (
    author_user_id = auth.uid()
    OR public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER']::shop_member_role[])
  )
  WITH CHECK (
    author_user_id = auth.uid()
    OR public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER']::shop_member_role[])
  );

DROP POLICY IF EXISTS enquiry_internal_notes_delete_scoped ON public.enquiry_internal_notes;
CREATE POLICY enquiry_internal_notes_delete_scoped ON public.enquiry_internal_notes
  FOR DELETE
  TO authenticated
  USING (
    author_user_id = auth.uid()
    OR public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER']::shop_member_role[])
  );

-- Atomic Transactional Status Transition RPC with Optimistic Version Locking
CREATE OR REPLACE FUNCTION public.transition_shop_enquiry_atomic(
  p_enquiry_id UUID,
  p_shop_id UUID,
  p_actor_user_id UUID,
  p_actor_role shop_member_role,
  p_from_status enquiry_status,
  p_to_status enquiry_status,
  p_expected_version INT,
  p_reason VARCHAR(255),
  p_quotation_ref VARCHAR(80)
)
RETURNS TABLE (new_version INT, updated_status enquiry_status)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cur_status enquiry_status;
  v_cur_version INT;
  v_next_version INT;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  IF p_actor_user_id IS NULL OR p_shop_id IS NULL OR p_enquiry_id IS NULL THEN
    RAISE EXCEPTION 'Enquiry, shop, and acting user identifiers are required.';
  END IF;

  SELECT e.status, e.version
  INTO v_cur_status, v_cur_version
  FROM public.enquiries e
  WHERE e.id = p_enquiry_id
    AND e.shop_id = p_shop_id
    AND e.deleted_at IS NULL
  FOR UPDATE;

  IF v_cur_status IS NULL THEN
    RAISE EXCEPTION 'Enquiry not found for the authorized shop.';
  END IF;

  IF p_expected_version IS NOT NULL AND v_cur_version <> p_expected_version THEN
    RAISE EXCEPTION 'CONFLICT_STALE_VERSION: Enquiry was updated concurrently by another user.';
  END IF;

  IF v_cur_status <> p_from_status THEN
    RAISE EXCEPTION 'CONFLICT_STATUS_CHANGED: Enquiry status changed before this request ran.';
  END IF;

  v_next_version := COALESCE(v_cur_version, 1) + 1;

  UPDATE public.enquiries
  SET
    status = p_to_status,
    version = v_next_version,
    last_shop_activity_at = v_now,
    quotation_shared_at = CASE WHEN p_to_status = 'QUOTATION_SHARED' THEN v_now ELSE quotation_shared_at END,
    quotation_shared_by = CASE WHEN p_to_status = 'QUOTATION_SHARED' THEN p_actor_user_id ELSE quotation_shared_by END,
    quotation_ref = CASE WHEN p_to_status = 'QUOTATION_SHARED' AND p_quotation_ref IS NOT NULL THEN p_quotation_ref ELSE quotation_ref END,
    confirmed_at = CASE WHEN p_to_status = 'CONFIRMED' THEN v_now ELSE confirmed_at END,
    confirmed_by = CASE WHEN p_to_status = 'CONFIRMED' THEN p_actor_user_id ELSE confirmed_by END,
    completed_at = CASE WHEN p_to_status = 'COMPLETED' THEN v_now ELSE completed_at END,
    completed_by = CASE WHEN p_to_status = 'COMPLETED' THEN p_actor_user_id ELSE completed_by END,
    cancelled_at = CASE WHEN p_to_status = 'CANCELLED' THEN v_now ELSE cancelled_at END,
    cancelled_by = CASE WHEN p_to_status = 'CANCELLED' THEN p_actor_user_id ELSE cancelled_by END,
    cancellation_reason = CASE WHEN p_to_status = 'CANCELLED' THEN p_reason ELSE cancellation_reason END,
    reopened_at = CASE WHEN p_from_status = 'CANCELLED' AND p_to_status = 'UNDER_DISCUSSION' THEN v_now ELSE reopened_at END,
    reopened_by = CASE WHEN p_from_status = 'CANCELLED' AND p_to_status = 'UNDER_DISCUSSION' THEN p_actor_user_id ELSE reopened_by END,
    reopen_reason = CASE WHEN p_from_status = 'CANCELLED' AND p_to_status = 'UNDER_DISCUSSION' THEN p_reason ELSE reopen_reason END
  WHERE id = p_enquiry_id AND shop_id = p_shop_id;

  INSERT INTO public.enquiry_status_history (
    enquiry_id,
    from_status,
    to_status,
    changed_by_user_id,
    change_reason
  ) VALUES (
    p_enquiry_id,
    p_from_status,
    p_to_status,
    p_actor_user_id,
    COALESCE(NULLIF(trim(p_reason), ''), format('Shop %s moved status to %s.', lower(p_actor_role::text), p_to_status::text))
  );

  INSERT INTO public.enquiry_activities (
    enquiry_id,
    activity_type,
    actor_user_id,
    actor_role,
    description,
    metadata
  ) VALUES (
    p_enquiry_id,
    CASE WHEN p_from_status = 'CANCELLED' THEN 'SHOP_ENQUIRY_REOPENED' ELSE 'SHOP_STATUS_UPDATED' END,
    p_actor_user_id,
    'SHOP_OWNER',
    CASE
      WHEN p_from_status = 'CANCELLED' THEN format('Enquiry reopened from Cancelled to %s: %s', p_to_status::text, COALESCE(p_reason, ''))
      ELSE format('Status transitioned from %s to %s.', p_from_status::text, p_to_status::text)
    END,
    jsonb_build_object('fromStatus', p_from_status, 'toStatus', p_to_status, 'memberRole', p_actor_role, 'version', v_next_version)
  );

  INSERT INTO public.audit_logs (
    actor_user_id,
    actor_role,
    action,
    entity_type,
    entity_id,
    after_state
  ) VALUES (
    p_actor_user_id,
    'SHOP_OWNER',
    CASE WHEN p_from_status = 'CANCELLED' THEN 'SHOP_ENQUIRY_REOPENED' ELSE 'SHOP_ENQUIRY_STATUS_UPDATED' END,
    'enquiries',
    p_enquiry_id,
    jsonb_build_object('shopId', p_shop_id, 'fromStatus', p_from_status, 'toStatus', p_to_status, 'version', v_next_version)
  );

  RETURN QUERY SELECT v_next_version, p_to_status;
END;
$$;
