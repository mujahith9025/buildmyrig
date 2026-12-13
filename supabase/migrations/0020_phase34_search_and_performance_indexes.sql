-- =============================================================================
-- BuildMyRig Phase 34: Advanced Global Search & Database Query Performance
-- Adds targeted trigram, composite, and partial indexes for observed hot paths
-- without weakening any RLS policy.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- 1. Public shop discovery & global shop search (name, city, state, description)
CREATE INDEX IF NOT EXISTS idx_shops_public_search_trgm
  ON public.shops
  USING gin (
    (name || ' ' || city || ' ' || state || ' ' || COALESCE(description, '')) gin_trgm_ops
  )
  WHERE approval_status = 'APPROVED' AND is_active = true AND deleted_at IS NULL;

-- 2. Active component category name & slug trigram search
CREATE INDEX IF NOT EXISTS idx_categories_search_trgm
  ON public.component_categories
  USING gin ((name || ' ' || slug) gin_trgm_ops)
  WHERE is_active = true;

-- 3. Customer saved builds search & sorted listing scoped by customer_id
CREATE INDEX IF NOT EXISTS idx_pc_builds_customer_updated
  ON public.pc_builds (customer_id, updated_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_pc_builds_name_trgm
  ON public.pc_builds
  USING gin (name gin_trgm_ops)
  WHERE deleted_at IS NULL;

-- 4. Covering partial index for approved & enabled shop component availability lookups
CREATE INDEX IF NOT EXISTS idx_shop_components_available_cover
  ON public.shop_components (shop_id, component_id)
  INCLUDE (availability_status, stock_status)
  WHERE is_enabled = true
    AND approval_status = 'APPROVED'
    AND availability_status IN ('AVAILABLE', 'LIMITED');

-- 5. Shop & Super Admin enquiry search (enquiry_no, build_name) and shop updated timeline
CREATE INDEX IF NOT EXISTS idx_enquiries_search_trgm
  ON public.enquiries
  USING gin ((enquiry_no || ' ' || build_name) gin_trgm_ops)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_enquiries_shop_updated
  ON public.enquiries (shop_id, updated_at DESC)
  WHERE deleted_at IS NULL;

-- 6. Shop follow-ups due date & note search performance
CREATE INDEX IF NOT EXISTS idx_followups_shop_due
  ON public.enquiry_follow_ups (shop_id, scheduled_for ASC);

-- 7. Authorized profile name & email lookup for Admin & Shop customer search
CREATE INDEX IF NOT EXISTS idx_profiles_name_email_trgm
  ON public.profiles
  USING gin ((COALESCE(full_name, '') || ' ' || email) gin_trgm_ops);

-- 8. Covering partial index for fast public published shop rating calculation
CREATE INDEX IF NOT EXISTS idx_shop_reviews_published_shop
  ON public.shop_reviews (shop_id, created_at DESC)
  INCLUDE (overall_rating)
  WHERE status = 'PUBLISHED';
