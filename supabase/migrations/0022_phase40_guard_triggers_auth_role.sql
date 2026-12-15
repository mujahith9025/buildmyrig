-- =============================================================================
-- BuildMyRig: Support both modern `request.jwt.claims` (sb_secret_ keys) and
-- legacy `request.jwt.claim.role` via Supabase's `auth.role()` helper inside
-- privileged column guard triggers.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.account_status IS DISTINCT FROM OLD.account_status) THEN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Unauthorized modification of role or account_status';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_shop_approval_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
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
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Unauthorized modification of shop governance columns';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_component_approval_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF (
    NEW.approval_status IS DISTINCT FROM OLD.approval_status
    OR NEW.is_active IS DISTINCT FROM OLD.is_active
    OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at
  ) THEN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Only Super Admin may approve, activate, or archive master components';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.guard_profile_privileged_columns() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_shop_approval_columns() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_component_approval_columns() FROM PUBLIC, anon, authenticated;
