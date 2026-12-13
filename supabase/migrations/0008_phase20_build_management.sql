-- =============================================================================
-- BuildMyRig Phase 20: Save, Edit, Duplicate, Versioning & Transactional Builds
-- Aligns with Phase 04 & Phase 19 (Zero commercial pricing columns)
-- =============================================================================

ALTER TABLE public.pc_builds
  ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1 CHECK (version >= 1),
  ADD COLUMN IF NOT EXISTS workflow_status VARCHAR(40) NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN IF NOT EXISTS duplicated_from_build_id UUID REFERENCES public.pc_builds(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_pc_builds_duplicated_from
  ON public.pc_builds (duplicated_from_build_id)
  WHERE duplicated_from_build_id IS NOT NULL;

-- Atomic transaction helper for saving/editing a customer PC build + line items
CREATE OR REPLACE FUNCTION public.save_pc_build_atomic(
  p_customer_id UUID,
  p_build_id UUID,
  p_shop_id UUID,
  p_name VARCHAR(140),
  p_purpose VARCHAR(64),
  p_purpose_notes VARCHAR(400),
  p_compatibility_status compatibility_status,
  p_compatibility_report JSONB,
  p_estimated_load_watts INT,
  p_recommended_psu_watts INT,
  p_build_status pc_build_status,
  p_workflow_status VARCHAR(40),
  p_duplicated_from_build_id UUID,
  p_items JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_build_id UUID;
  v_item JSONB;
BEGIN
  IF p_customer_id IS NULL THEN
    RAISE EXCEPTION 'Authenticated customer_id is required.';
  END IF;

  IF p_build_id IS NOT NULL THEN
    UPDATE public.pc_builds
    SET
      shop_id = p_shop_id,
      name = p_name,
      purpose = p_purpose,
      purpose_notes = p_purpose_notes,
      compatibility_status = p_compatibility_status,
      compatibility_report = p_compatibility_report,
      estimated_load_watts = p_estimated_load_watts,
      recommended_psu_watts = p_recommended_psu_watts,
      build_status = p_build_status,
      workflow_status = p_workflow_status,
      version = COALESCE(version, 1) + 1
    WHERE id = p_build_id
      AND customer_id = p_customer_id
      AND deleted_at IS NULL
    RETURNING id INTO v_build_id;

    IF v_build_id IS NULL THEN
      RAISE EXCEPTION 'Target build not found or owned by another customer.';
    END IF;

    DELETE FROM public.pc_build_items WHERE build_id = v_build_id;
  ELSE
    INSERT INTO public.pc_builds (
      customer_id,
      shop_id,
      name,
      purpose,
      purpose_notes,
      compatibility_status,
      compatibility_report,
      estimated_load_watts,
      recommended_psu_watts,
      build_status,
      workflow_status,
      duplicated_from_build_id,
      version
    ) VALUES (
      p_customer_id,
      p_shop_id,
      p_name,
      p_purpose,
      p_purpose_notes,
      p_compatibility_status,
      p_compatibility_report,
      p_estimated_load_watts,
      p_recommended_psu_watts,
      p_build_status,
      p_workflow_status,
      p_duplicated_from_build_id,
      1
    )
    RETURNING id INTO v_build_id;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb))
  LOOP
    INSERT INTO public.pc_build_items (
      build_id,
      category_id,
      component_id,
      quantity,
      component_snapshot
    ) VALUES (
      v_build_id,
      (v_item->>'category_id')::UUID,
      (v_item->>'component_id')::UUID,
      COALESCE((v_item->>'quantity')::INT, 1),
      COALESCE(v_item->'component_snapshot', '{}'::jsonb)
    );
  END LOOP;

  RETURN v_build_id;
END;
$$;
