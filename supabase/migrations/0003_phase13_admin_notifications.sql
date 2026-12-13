-- =============================================================================
-- BuildMyRig Phase 13: Super Admin Governance, Lifecycle History & Notifications
-- Aligns with Phase 04, Phase 05 & Phase 10 specifications
-- =============================================================================

-- Extend shops table with info-request, suspension, and reactivation audit timestamps
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS info_request_note TEXT,
  ADD COLUMN IF NOT EXISTS info_requested_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS suspended_by_admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reactivated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reactivated_by_admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Prevent duplicate active/pending shops for the same owner or conflicting WhatsApp contact
CREATE UNIQUE INDEX IF NOT EXISTS idx_shops_unique_active_owner
  ON public.shops (owner_user_id)
  WHERE deleted_at IS NULL AND approval_status <> 'REJECTED';

CREATE UNIQUE INDEX IF NOT EXISTS idx_shops_unique_active_whatsapp
  ON public.shops (whatsapp_number)
  WHERE deleted_at IS NULL AND approval_status <> 'REJECTED';

-- Strengthen guard_shop_approval_columns trigger so shop owners cannot tamper with any governance column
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
    OR NEW.info_request_note IS DISTINCT FROM OLD.info_request_note
    OR NEW.info_requested_at IS DISTINCT FROM OLD.info_requested_at
    OR NEW.suspension_reason IS DISTINCT FROM OLD.suspension_reason
    OR NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
    OR NEW.suspended_by_admin_id IS DISTINCT FROM OLD.suspended_by_admin_id
    OR NEW.reactivated_at IS DISTINCT FROM OLD.reactivated_at
    OR NEW.reactivated_by_admin_id IS DISTINCT FROM OLD.reactivated_by_admin_id
    OR NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id
  ) THEN
    IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
       AND NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Unauthorized modification of shop governance columns';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Notifications table (Phase 04 #18 + Task 9 honest delivery tracking)
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_role app_role,
  event_type VARCHAR(80) NOT NULL,
  title VARCHAR(180) NOT NULL,
  body TEXT NOT NULL,
  entity_type VARCHAR(80),
  entity_id TEXT,
  delivery_channel VARCHAR(30) NOT NULL DEFAULT 'IN_APP',
  email_sent BOOLEAN NOT NULL DEFAULT FALSE,
  delivery_note TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (user_id IS NOT NULL OR target_role IS NOT NULL)
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notifications_select_own_or_admin ON public.notifications;
CREATE POLICY notifications_select_own_or_admin ON public.notifications
  FOR SELECT
  USING (
    user_id = auth.uid()
    OR (target_role = 'SUPER_ADMIN' AND public.is_super_admin())
  );

DROP POLICY IF EXISTS notifications_update_read_own_or_admin ON public.notifications;
CREATE POLICY notifications_update_read_own_or_admin ON public.notifications
  FOR UPDATE
  USING (
    user_id = auth.uid()
    OR (target_role = 'SUPER_ADMIN' AND public.is_super_admin())
  )
  WITH CHECK (
    user_id = auth.uid()
    OR (target_role = 'SUPER_ADMIN' AND public.is_super_admin())
  );

-- Enforce strict append-only immutability on audit_logs
REVOKE UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;

-- Helpful indexes for Super Admin filtering & feeds
CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications (user_id, created_at DESC)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_admin_unread
  ON public.notifications (target_role, read_at, created_at DESC)
  WHERE target_role = 'SUPER_ADMIN';

CREATE INDEX IF NOT EXISTS idx_invitations_status_expires
  ON public.shop_invitations (status, expires_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity
  ON public.audit_logs (entity_type, entity_id, created_at DESC);
