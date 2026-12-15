-- =============================================================================
-- BuildMyRig: Ensure every active APPROVED shop carries all active, approved
-- Master Catalogue components in `shop_components` (`ON CONFLICT DO NOTHING`)
-- while allowing shop owners to independently adjust stock/availability later.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.seed_approved_shop_master_inventory()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (
    NEW.approval_status = 'APPROVED'
    AND NEW.is_active = TRUE
    AND NEW.deleted_at IS NULL
    AND (
      TG_OP = 'INSERT'
      OR OLD.approval_status IS DISTINCT FROM 'APPROVED'
      OR OLD.is_active IS DISTINCT FROM TRUE
      OR OLD.deleted_at IS NOT NULL
    )
  ) THEN
    INSERT INTO public.shop_components (
      shop_id,
      component_id,
      availability_status,
      stock_status,
      is_enabled,
      approval_status,
      stock_quantity,
      reserved_quantity,
      min_stock_threshold
    )
    SELECT
      NEW.id,
      c.id,
      'AVAILABLE'::shop_item_availability,
      'IN_STOCK'::shop_stock_status,
      TRUE,
      'APPROVED'::component_approval_status,
      10,
      0,
      2
    FROM public.components c
    WHERE c.approval_status = 'APPROVED'
      AND c.is_active = TRUE
      AND c.deleted_at IS NULL
    ON CONFLICT (shop_id, component_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_master_component_to_approved_shops()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (
    NEW.approval_status = 'APPROVED'
    AND NEW.is_active = TRUE
    AND NEW.deleted_at IS NULL
    AND (
      TG_OP = 'INSERT'
      OR OLD.approval_status IS DISTINCT FROM 'APPROVED'
      OR OLD.is_active IS DISTINCT FROM TRUE
      OR OLD.deleted_at IS NOT NULL
    )
  ) THEN
    INSERT INTO public.shop_components (
      shop_id,
      component_id,
      availability_status,
      stock_status,
      is_enabled,
      approval_status,
      stock_quantity,
      reserved_quantity,
      min_stock_threshold
    )
    SELECT
      s.id,
      NEW.id,
      'AVAILABLE'::shop_item_availability,
      'IN_STOCK'::shop_stock_status,
      TRUE,
      'APPROVED'::component_approval_status,
      10,
      0,
      2
    FROM public.shops s
    WHERE s.approval_status = 'APPROVED'
      AND s.is_active = TRUE
      AND s.deleted_at IS NULL
    ON CONFLICT (shop_id, component_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.seed_approved_shop_master_inventory() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_master_component_to_approved_shops() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_seed_approved_shop_master_inventory ON public.shops;
CREATE TRIGGER trg_seed_approved_shop_master_inventory
  AFTER INSERT OR UPDATE OF approval_status, is_active, deleted_at ON public.shops
  FOR EACH ROW
  EXECUTE FUNCTION public.seed_approved_shop_master_inventory();

DROP TRIGGER IF EXISTS trg_sync_master_component_to_approved_shops ON public.components;
CREATE TRIGGER trg_sync_master_component_to_approved_shops
  AFTER INSERT OR UPDATE OF approval_status, is_active, deleted_at ON public.components
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_master_component_to_approved_shops();

-- Backfill all existing active APPROVED shops with all active APPROVED master components
INSERT INTO public.shop_components (
  shop_id,
  component_id,
  availability_status,
  stock_status,
  is_enabled,
  approval_status,
  stock_quantity,
  reserved_quantity,
  min_stock_threshold
)
SELECT
  s.id,
  c.id,
  'AVAILABLE'::shop_item_availability,
  'IN_STOCK'::shop_stock_status,
  TRUE,
  'APPROVED'::component_approval_status,
  10,
  0,
  2
FROM public.shops s
CROSS JOIN public.components c
WHERE s.approval_status = 'APPROVED'
  AND s.is_active = TRUE
  AND s.deleted_at IS NULL
  AND c.approval_status = 'APPROVED'
  AND c.is_active = TRUE
  AND c.deleted_at IS NULL
ON CONFLICT (shop_id, component_id) DO NOTHING;
