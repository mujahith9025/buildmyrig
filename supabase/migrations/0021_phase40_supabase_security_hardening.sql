-- =============================================================================
-- BuildMyRig Phase 40: Supabase PostgreSQL Security Advisor Hardening
-- Fixes security_definer_view, function_search_path_mutable, missing RLS policy,
-- and restricts SECURITY DEFINER mutating RPC execution from anon callers.
-- =============================================================================

-- 1. Convert customer-facing shop view from SECURITY DEFINER to SECURITY INVOKER
ALTER VIEW public.v_customer_shop_components
  SET (security_invoker = true);

-- 2. Lock explicit immutable search_path on utility & trigger functions
ALTER FUNCTION public.set_updated_at()
  SET search_path = public;

ALTER FUNCTION public.prevent_stock_movement_mutation()
  SET search_path = public;

-- 3. Add explicit read policy on role_permissions lookup table
DROP POLICY IF EXISTS role_permissions_authenticated_read ON public.role_permissions;
CREATE POLICY role_permissions_authenticated_read ON public.role_permissions
  FOR SELECT
  TO authenticated
  USING (TRUE);

-- 4. Prevent anonymous callers from invoking mutating RPCs or trigger handlers via /rest/v1/rpc/*
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_profile_privileged_columns() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_shop_approval_columns() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_component_approval_columns() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_shop_component_integrity() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_stock_ledger_tenant() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_shop_review_eligibility() FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.save_pc_build_atomic(
  UUID, UUID, UUID, VARCHAR, VARCHAR, VARCHAR, compatibility_status, JSONB, INT, INT, pc_build_status, VARCHAR, UUID, JSONB
) FROM PUBLIC, anon;

REVOKE EXECUTE ON FUNCTION public.create_enquiry_atomic(
  UUID, UUID, UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, JSONB, JSONB, JSONB, compatibility_status, INT, INT, JSONB
) FROM PUBLIC, anon;

REVOKE EXECUTE ON FUNCTION public.transition_shop_enquiry_atomic(
  UUID, UUID, UUID, shop_member_role, enquiry_status, enquiry_status, INT, VARCHAR, VARCHAR
) FROM PUBLIC, anon;

REVOKE EXECUTE ON FUNCTION public.adjust_shop_stock_atomic(
  UUID, UUID, UUID, TEXT, INT, INT, TEXT, TEXT, TEXT, shop_item_availability
) FROM PUBLIC, anon;
