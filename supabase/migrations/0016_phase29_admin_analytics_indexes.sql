-- =============================================================================
-- BuildMyRig Phase 29: Super Admin Platform Analytics & Audit Performance Indexes
-- Zero duplicate tables; indexes existing operational tables safely.
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_profiles_role_status_created
  ON public.profiles (role, account_status, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_shops_approval_active_created
  ON public.shops (approval_status, is_active, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_pc_builds_created
  ON public.pc_builds (created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_components_active_approval_created
  ON public.components (is_active, approval_status, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_shop_components_updated_status
  ON public.shop_components (updated_at DESC, availability_status);

CREATE INDEX IF NOT EXISTS idx_enquiries_created_status_shop
  ON public.enquiries (created_at DESC, status, shop_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_role_action
  ON public.audit_logs (created_at DESC, actor_role, action);
