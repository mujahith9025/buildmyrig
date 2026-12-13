-- =============================================================================
-- BuildMyRig Phase 33: Customer Reviews, Shop Responses & Super Admin Moderation
-- Enforces authentic completed-enquiry eligibility, strict privacy & RLS.
-- =============================================================================

DO $$ BEGIN
  CREATE TYPE review_moderation_status AS ENUM (
    'PENDING_MODERATION',
    'PUBLISHED',
    'REJECTED',
    'HIDDEN',
    'FLAGGED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. CUSTOMER SHOP REVIEWS (One authentic review per completed enquiry)
CREATE TABLE IF NOT EXISTS public.shop_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  enquiry_id UUID NOT NULL UNIQUE REFERENCES public.enquiries(id) ON DELETE CASCADE,
  overall_rating SMALLINT NOT NULL CHECK (overall_rating BETWEEN 1 AND 5),
  communication_rating SMALLINT CHECK (communication_rating IS NULL OR communication_rating BETWEEN 1 AND 5),
  availability_rating SMALLINT CHECK (availability_rating IS NULL OR availability_rating BETWEEN 1 AND 5),
  service_rating SMALLINT CHECK (service_rating IS NULL OR service_rating BETWEEN 1 AND 5),
  enquiry_handling_rating SMALLINT CHECK (enquiry_handling_rating IS NULL OR enquiry_handling_rating BETWEEN 1 AND 5),
  title VARCHAR(140),
  review_text TEXT NOT NULL CHECK (char_length(review_text) BETWEEN 10 AND 2000),
  status review_moderation_status NOT NULL DEFAULT 'PENDING_MODERATION',
  verified_interaction BOOLEAN NOT NULL DEFAULT TRUE,
  edit_count INT NOT NULL DEFAULT 0 CHECK (edit_count >= 0),
  last_edited_at TIMESTAMPTZ,
  moderation_reason TEXT,
  moderated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  moderated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_shop_reviews_updated_at ON public.shop_reviews;
CREATE TRIGGER trg_shop_reviews_updated_at
  BEFORE UPDATE ON public.shop_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Verify customer owns the completed enquiry and shop_id matches before insert
CREATE OR REPLACE FUNCTION public.guard_shop_review_eligibility()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  enq_customer UUID;
  enq_shop UUID;
  enq_status enquiry_status;
BEGIN
  SELECT customer_id, shop_id, status
  INTO enq_customer, enq_shop, enq_status
  FROM public.enquiries
  WHERE id = NEW.enquiry_id AND deleted_at IS NULL;

  IF enq_customer IS NULL OR enq_customer <> NEW.customer_id OR enq_shop <> NEW.shop_id THEN
    RAISE EXCEPTION 'Review enquiry ownership or shop association mismatch';
  END IF;

  IF enq_status <> 'COMPLETED' THEN
    RAISE EXCEPTION 'Reviews require a COMPLETED customer enquiry';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_shop_review_eligibility ON public.shop_reviews;
CREATE TRIGGER trg_guard_shop_review_eligibility
  BEFORE INSERT ON public.shop_reviews
  FOR EACH ROW EXECUTE FUNCTION public.guard_shop_review_eligibility();

-- 2. AUTHORIZED SHOP REVIEW RESPONSES (One response per review)
CREATE TABLE IF NOT EXISTS public.shop_review_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id UUID NOT NULL UNIQUE REFERENCES public.shop_reviews(id) ON DELETE CASCADE,
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  responder_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  response_text TEXT NOT NULL CHECK (char_length(response_text) BETWEEN 5 AND 1200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_shop_review_responses_updated_at ON public.shop_review_responses;
CREATE TRIGGER trg_shop_review_responses_updated_at
  BEFORE UPDATE ON public.shop_review_responses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. REVIEW ABUSE FLAGS & MODERATION RECONSIDERATION REPORTS
CREATE TABLE IF NOT EXISTS public.shop_review_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id UUID NOT NULL REFERENCES public.shop_reviews(id) ON DELETE CASCADE,
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  reporter_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reporter_role app_role NOT NULL,
  reason_category VARCHAR(48) NOT NULL,
  details TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'REVIEWED', 'DISMISSED')),
  resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_shop_reviews_shop_status_created
  ON public.shop_reviews (shop_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_shop_reviews_customer_created
  ON public.shop_reviews (customer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_shop_review_reports_status_created
  ON public.shop_review_reports (status, created_at DESC);

-- Strict Row Level Security
ALTER TABLE public.shop_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_review_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_review_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shop_reviews_public_published ON public.shop_reviews;
CREATE POLICY shop_reviews_public_published ON public.shop_reviews
  FOR SELECT
  USING (status = 'PUBLISHED');

DROP POLICY IF EXISTS shop_reviews_customer_own ON public.shop_reviews;
CREATE POLICY shop_reviews_customer_own ON public.shop_reviews
  FOR ALL
  TO authenticated
  USING (customer_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (customer_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS shop_reviews_shop_read_published ON public.shop_reviews;
CREATE POLICY shop_reviews_shop_read_published ON public.shop_reviews
  FOR SELECT
  TO authenticated
  USING (
    status = 'PUBLISHED'
    AND public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
  );

DROP POLICY IF EXISTS shop_review_responses_public_read ON public.shop_review_responses;
CREATE POLICY shop_review_responses_public_read ON public.shop_review_responses
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.shop_reviews r
      WHERE r.id = shop_review_responses.review_id AND r.status = 'PUBLISHED'
    )
    OR public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS shop_review_responses_shop_manage ON public.shop_review_responses;
CREATE POLICY shop_review_responses_shop_manage ON public.shop_review_responses
  FOR ALL
  TO authenticated
  USING (
    public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER']::shop_member_role[])
    OR public.is_super_admin()
  )
  WITH CHECK (
    public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER']::shop_member_role[])
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS shop_review_reports_manage ON public.shop_review_reports;
CREATE POLICY shop_review_reports_manage ON public.shop_review_reports
  FOR ALL
  TO authenticated
  USING (
    reporter_user_id = auth.uid()
    OR public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER']::shop_member_role[])
    OR public.is_super_admin()
  )
  WITH CHECK (
    reporter_user_id = auth.uid()
    OR public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER']::shop_member_role[])
  );
