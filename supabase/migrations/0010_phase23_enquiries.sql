-- =============================================================================
-- BuildMyRig Phase 23: Enquiry Creation, Atomic Snapshots, History & RLS
-- Aligns with Phase 04 & Phases 19-22 (ZERO commercial price/margin columns)
-- =============================================================================

DO $$ BEGIN
  CREATE TYPE enquiry_status AS ENUM (
    'NEW',
    'WHATSAPP_INITIATED',
    'CONTACTED',
    'UNDER_DISCUSSION',
    'QUOTATION_SHARED',
    'CONFIRMED',
    'COMPLETED',
    'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. ENQUIRIES (Customer-safe persisted submission + frozen configuration snapshot)
CREATE TABLE IF NOT EXISTS public.enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_no VARCHAR(32) NOT NULL UNIQUE,
  idempotency_key VARCHAR(128),
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE RESTRICT,
  build_id UUID REFERENCES public.pc_builds(id) ON DELETE SET NULL,
  build_name VARCHAR(140) NOT NULL,
  build_hash VARCHAR(64) NOT NULL,
  status enquiry_status NOT NULL DEFAULT 'NEW',
  customer_contact_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  customer_requirements JSONB NOT NULL DEFAULT '{}'::jsonb,
  configuration_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  compatibility_status compatibility_status NOT NULL DEFAULT 'COMPATIBLE',
  estimated_load_watts INT NOT NULL DEFAULT 0 CHECK (estimated_load_watts >= 0),
  recommended_psu_watts INT NOT NULL DEFAULT 0 CHECK (recommended_psu_watts >= 0),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  whatsapp_url_generated_at TIMESTAMPTZ,
  whatsapp_opened_at TIMESTAMPTZ,
  whatsapp_open_count INT NOT NULL DEFAULT 0 CHECK (whatsapp_open_count >= 0),
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. ENQUIRY ITEMS (Immutable normalized component snapshot lines - zero price columns)
CREATE TABLE IF NOT EXISTS public.enquiry_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES public.enquiries(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.component_categories(id) ON DELETE SET NULL,
  category_slug VARCHAR(64) NOT NULL,
  category_name VARCHAR(100) NOT NULL,
  component_id UUID REFERENCES public.components(id) ON DELETE SET NULL,
  sku_code VARCHAR(120) NOT NULL,
  brand VARCHAR(80) NOT NULL,
  model_name VARCHAR(200) NOT NULL,
  quantity INT NOT NULL DEFAULT 1 CHECK (quantity >= 1 AND quantity <= 24),
  availability_at_submit VARCHAR(40) NOT NULL,
  specs_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  primary_image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. ENQUIRY STATUS HISTORY (Append-only pipeline transitions)
CREATE TABLE IF NOT EXISTS public.enquiry_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES public.enquiries(id) ON DELETE CASCADE,
  from_status enquiry_status,
  to_status enquiry_status NOT NULL,
  changed_by_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  change_reason VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. ENQUIRY ACTIVITIES (Immutable customer/shop timeline audit)
CREATE TABLE IF NOT EXISTS public.enquiry_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES public.enquiries(id) ON DELETE CASCADE,
  activity_type VARCHAR(64) NOT NULL,
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role app_role,
  description TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Updated_at trigger on enquiries
DROP TRIGGER IF EXISTS trg_enquiries_updated_at ON public.enquiries;
CREATE TRIGGER trg_enquiries_updated_at
  BEFORE UPDATE ON public.enquiries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Indexes & Idempotency Constraints
CREATE UNIQUE INDEX IF NOT EXISTS idx_enquiries_customer_idempotency
  ON public.enquiries (customer_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_enquiries_customer_created
  ON public.enquiries (customer_id, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_enquiries_shop_status_created
  ON public.enquiries (shop_id, status, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_enquiry_items_enquiry_id
  ON public.enquiry_items (enquiry_id);

CREATE INDEX IF NOT EXISTS idx_enquiry_status_history_enquiry_id
  ON public.enquiry_status_history (enquiry_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_enquiry_activities_enquiry_id
  ON public.enquiry_activities (enquiry_id, created_at ASC);

-- =============================================================================
-- Strict Row Level Security Policies (Customer & Shop Tenant Isolation)
-- =============================================================================

ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiry_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiry_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiry_activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS enquiries_select_scoped ON public.enquiries;
CREATE POLICY enquiries_select_scoped ON public.enquiries
  FOR SELECT
  TO authenticated
  USING (
    deleted_at IS NULL
    AND (
      customer_id = auth.uid()
      OR public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
      OR public.is_super_admin()
    )
  );

DROP POLICY IF EXISTS enquiry_items_select_scoped ON public.enquiry_items;
CREATE POLICY enquiry_items_select_scoped ON public.enquiry_items
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.enquiries e
      WHERE e.id = enquiry_items.enquiry_id
        AND e.deleted_at IS NULL
        AND (
          e.customer_id = auth.uid()
          OR public.has_shop_member_role(e.shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
          OR public.is_super_admin()
        )
    )
  );

DROP POLICY IF EXISTS enquiry_status_history_select_scoped ON public.enquiry_status_history;
CREATE POLICY enquiry_status_history_select_scoped ON public.enquiry_status_history
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.enquiries e
      WHERE e.id = enquiry_status_history.enquiry_id
        AND e.deleted_at IS NULL
        AND (
          e.customer_id = auth.uid()
          OR public.has_shop_member_role(e.shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
          OR public.is_super_admin()
        )
    )
  );

DROP POLICY IF EXISTS enquiry_activities_select_scoped ON public.enquiry_activities;
CREATE POLICY enquiry_activities_select_scoped ON public.enquiry_activities
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.enquiries e
      WHERE e.id = enquiry_activities.enquiry_id
        AND e.deleted_at IS NULL
        AND (
          e.customer_id = auth.uid()
          OR public.has_shop_member_role(e.shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
          OR public.is_super_admin()
        )
    )
  );

-- =============================================================================
-- Atomic Transactional Enquiry Creation RPC
-- =============================================================================

CREATE OR REPLACE FUNCTION public.create_enquiry_atomic(
  p_customer_id UUID,
  p_shop_id UUID,
  p_build_id UUID,
  p_enquiry_no VARCHAR(32),
  p_idempotency_key VARCHAR(128),
  p_build_name VARCHAR(140),
  p_build_hash VARCHAR(64),
  p_customer_contact_snapshot JSONB,
  p_customer_requirements JSONB,
  p_configuration_snapshot JSONB,
  p_compatibility_status compatibility_status,
  p_estimated_load_watts INT,
  p_recommended_psu_watts INT,
  p_items JSONB
)
RETURNS TABLE (enquiry_id UUID, enquiry_no VARCHAR(32), idempotent_replay BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_id UUID;
  v_existing_no VARCHAR(32);
  v_enquiry_id UUID;
  v_item JSONB;
BEGIN
  IF p_customer_id IS NULL THEN
    RAISE EXCEPTION 'Authenticated customer_id is required.';
  END IF;

  -- 1. Check customer role & active status
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_customer_id AND role = 'CUSTOMER' AND account_status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'Active customer profile is required to submit enquiries.';
  END IF;

  -- 2. Verify idempotency key inside transaction to avoid race duplicates
  IF p_idempotency_key IS NOT NULL THEN
    SELECT e.id, e.enquiry_no
    INTO v_existing_id, v_existing_no
    FROM public.enquiries e
    WHERE e.customer_id = p_customer_id
      AND e.idempotency_key = p_idempotency_key
      AND e.deleted_at IS NULL
    LIMIT 1;

    IF v_existing_id IS NOT NULL THEN
      RETURN QUERY SELECT v_existing_id, v_existing_no, TRUE;
      RETURN;
    END IF;
  END IF;

  -- 3. Verify build ownership inside transaction
  IF NOT EXISTS (
    SELECT 1 FROM public.pc_builds
    WHERE id = p_build_id AND customer_id = p_customer_id AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Saved build not found or owned by another customer.';
  END IF;

  -- 4. Verify approved active shop inside transaction
  IF NOT EXISTS (
    SELECT 1 FROM public.shops
    WHERE id = p_shop_id AND approval_status = 'APPROVED' AND is_active = TRUE AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Selected shop is not approved or active.';
  END IF;

  -- 5. Insert enquiry with initial status 'NEW'
  INSERT INTO public.enquiries (
    enquiry_no,
    idempotency_key,
    customer_id,
    shop_id,
    build_id,
    build_name,
    build_hash,
    status,
    customer_contact_snapshot,
    customer_requirements,
    configuration_snapshot,
    compatibility_status,
    estimated_load_watts,
    recommended_psu_watts
  ) VALUES (
    p_enquiry_no,
    p_idempotency_key,
    p_customer_id,
    p_shop_id,
    p_build_id,
    p_build_name,
    p_build_hash,
    'NEW',
    COALESCE(p_customer_contact_snapshot, '{}'::jsonb),
    COALESCE(p_customer_requirements, '{}'::jsonb),
    COALESCE(p_configuration_snapshot, '{}'::jsonb),
    p_compatibility_status,
    GREATEST(COALESCE(p_estimated_load_watts, 0), 0),
    GREATEST(COALESCE(p_recommended_psu_watts, 0), 0)
  )
  RETURNING id INTO v_enquiry_id;

  -- 6. Insert normalized immutable component snapshot items
  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb))
  LOOP
    INSERT INTO public.enquiry_items (
      enquiry_id,
      category_id,
      category_slug,
      category_name,
      component_id,
      sku_code,
      brand,
      model_name,
      quantity,
      availability_at_submit,
      specs_snapshot,
      primary_image_url
    ) VALUES (
      v_enquiry_id,
      NULLIF(v_item->>'category_id', '')::UUID,
      v_item->>'category_slug',
      v_item->>'category_name',
      NULLIF(v_item->>'component_id', '')::UUID,
      v_item->>'sku_code',
      v_item->>'brand',
      v_item->>'model_name',
      COALESCE((v_item->>'quantity')::INT, 1),
      COALESCE(v_item->>'availability_at_submit', 'AVAILABLE'),
      COALESCE(v_item->'specs_snapshot', '{}'::jsonb),
      v_item->>'primary_image_url'
    );
  END LOOP;

  -- 7. Initial status history record
  INSERT INTO public.enquiry_status_history (
    enquiry_id,
    from_status,
    to_status,
    changed_by_user_id,
    change_reason
  ) VALUES (
    v_enquiry_id,
    NULL,
    'NEW',
    p_customer_id,
    'Customer submitted validated PC build enquiry.'
  );

  -- 8. Initial activity record
  INSERT INTO public.enquiry_activities (
    enquiry_id,
    activity_type,
    actor_user_id,
    actor_role,
    description,
    metadata
  ) VALUES (
    v_enquiry_id,
    'ENQUIRY_CREATED',
    p_customer_id,
    'CUSTOMER',
    'Enquiry created with validated configuration snapshot.',
    jsonb_build_object('enquiryNo', p_enquiry_no, 'buildId', p_build_id, 'shopId', p_shop_id)
  );

  -- 9. Mark build submitted while preserving customer requirements & snapshots
  UPDATE public.pc_builds
  SET build_status = 'SUBMITTED'
  WHERE id = p_build_id AND customer_id = p_customer_id AND deleted_at IS NULL;

  -- 10. Audit log record
  INSERT INTO public.audit_logs (
    actor_user_id,
    actor_role,
    action,
    entity_type,
    entity_id,
    after_state
  ) VALUES (
    p_customer_id,
    'CUSTOMER',
    'ENQUIRY_CREATED',
    'enquiries',
    v_enquiry_id,
    jsonb_build_object('enquiryNo', p_enquiry_no, 'shopId', p_shop_id, 'buildId', p_build_id, 'status', 'NEW')
  );

  RETURN QUERY SELECT v_enquiry_id, p_enquiry_no, FALSE;
END;
$$;
