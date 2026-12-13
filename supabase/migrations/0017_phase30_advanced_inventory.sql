-- =============================================================================
-- BuildMyRig Phase 30: Advanced Inventory, Stock Quantities, Movements & Reservations
-- Extends shop_components cleanly without duplicating master catalogue or tenant records.
-- =============================================================================

DO $$ BEGIN
  CREATE TYPE stock_movement_type AS ENUM (
    'INITIAL_STOCK',
    'STOCK_RECEIVED',
    'STOCK_ISSUED',
    'STOCK_ADJUSTMENT',
    'STOCK_CORRECTION',
    'STOCK_RESERVATION',
    'RESERVATION_RELEASE'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE stock_reservation_status AS ENUM (
    'ACTIVE',
    'RELEASED',
    'EXPIRED',
    'CANCELLED',
    'CONSUMED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. Extend shop_components with exact stock accounting & optimistic version locking
ALTER TABLE public.shop_components
  ADD COLUMN IF NOT EXISTS stock_quantity INT NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  ADD COLUMN IF NOT EXISTS reserved_quantity INT NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  ADD COLUMN IF NOT EXISTS min_stock_threshold INT NOT NULL DEFAULT 2 CHECK (min_stock_threshold >= 0),
  ADD COLUMN IF NOT EXISTS max_stock_threshold INT,
  ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1 CHECK (version >= 1),
  ADD COLUMN IF NOT EXISTS last_stock_update_at TIMESTAMPTZ;

DO $$ BEGIN
  ALTER TABLE public.shop_components
    ADD CONSTRAINT chk_shop_components_reserved_lte_stock
    CHECK (reserved_quantity <= stock_quantity);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.shop_components
    ADD CONSTRAINT chk_shop_components_max_gte_min
    CHECK (max_stock_threshold IS NULL OR max_stock_threshold >= min_stock_threshold);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.shop_components
  ADD COLUMN IF NOT EXISTS available_quantity INT
  GENERATED ALWAYS AS (GREATEST(stock_quantity - reserved_quantity, 0)) STORED;

-- Backfill sensible positive stock for pre-Phase-30 seeded AVAILABLE/LIMITED rows
UPDATE public.shop_components
SET
  stock_quantity = CASE
    WHEN availability_status = 'AVAILABLE' AND stock_quantity = 0 THEN 5
    WHEN availability_status = 'LIMITED' AND stock_quantity = 0 THEN 2
    ELSE stock_quantity
  END,
  last_stock_update_at = COALESCE(last_stock_update_at, updated_at)
WHERE stock_quantity = 0
  AND availability_status IN ('AVAILABLE', 'LIMITED');

-- 2. Immutable append-only Stock Movement Ledger
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  inventory_id UUID NOT NULL REFERENCES public.shop_components(id) ON DELETE CASCADE,
  component_id UUID NOT NULL REFERENCES public.components(id) ON DELETE CASCADE,
  movement_type stock_movement_type NOT NULL,
  quantity INT NOT NULL CHECK (quantity > 0),
  previous_stock INT NOT NULL CHECK (previous_stock >= 0),
  new_stock INT NOT NULL CHECK (new_stock >= 0),
  previous_reserved INT NOT NULL DEFAULT 0 CHECK (previous_reserved >= 0),
  new_reserved INT NOT NULL DEFAULT 0 CHECK (new_reserved >= 0),
  reason TEXT NOT NULL,
  reference_type VARCHAR(60),
  reference_id TEXT,
  performed_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enforce strict immutability of historical stock movements
CREATE OR REPLACE FUNCTION public.prevent_stock_movement_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Historical stock movements are append-only and cannot be modified or deleted. Record a STOCK_CORRECTION instead.';
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_stock_movement_mutation ON public.stock_movements;
CREATE TRIGGER trg_prevent_stock_movement_mutation
  BEFORE UPDATE OR DELETE ON public.stock_movements
  FOR EACH ROW EXECUTE FUNCTION public.prevent_stock_movement_mutation();

REVOKE UPDATE, DELETE ON public.stock_movements FROM authenticated, anon;

-- 3. Shop Stock Reservations (explicit shop-authorized hold; NEVER auto-created on enquiry)
CREATE TABLE IF NOT EXISTS public.stock_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  inventory_id UUID NOT NULL REFERENCES public.shop_components(id) ON DELETE CASCADE,
  component_id UUID NOT NULL REFERENCES public.components(id) ON DELETE CASCADE,
  enquiry_id UUID REFERENCES public.enquiries(id) ON DELETE SET NULL,
  build_reference TEXT,
  reserved_quantity INT NOT NULL CHECK (reserved_quantity > 0),
  status stock_reservation_status NOT NULL DEFAULT 'ACTIVE',
  reason TEXT NOT NULL,
  expires_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  released_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  released_at TIMESTAMPTZ,
  release_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_stock_reservations_updated_at ON public.stock_reservations;
CREATE TRIGGER trg_stock_reservations_updated_at
  BEFORE UPDATE ON public.stock_reservations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Guard cross-shop tampering on reservations and movements
CREATE OR REPLACE FUNCTION public.guard_stock_ledger_tenant()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  inv_shop UUID;
  inv_comp UUID;
BEGIN
  SELECT shop_id, component_id INTO inv_shop, inv_comp
  FROM public.shop_components
  WHERE id = NEW.inventory_id;

  IF inv_shop IS NULL OR inv_shop <> NEW.shop_id OR inv_comp <> NEW.component_id THEN
    RAISE EXCEPTION 'Stock movement/reservation tenant mismatch for inventory item %', NEW.inventory_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_stock_movements_tenant ON public.stock_movements;
CREATE TRIGGER trg_guard_stock_movements_tenant
  BEFORE INSERT ON public.stock_movements
  FOR EACH ROW EXECUTE FUNCTION public.guard_stock_ledger_tenant();

DROP TRIGGER IF EXISTS trg_guard_stock_reservations_tenant ON public.stock_reservations;
CREATE TRIGGER trg_guard_stock_reservations_tenant
  BEFORE INSERT OR UPDATE ON public.stock_reservations
  FOR EACH ROW EXECUTE FUNCTION public.guard_stock_ledger_tenant();

-- 4. Indexes for scalable shop reporting, filters & Super Admin aggregate metrics
CREATE INDEX IF NOT EXISTS idx_shop_components_stock_levels
  ON public.shop_components (shop_id, available_quantity, min_stock_threshold);

CREATE INDEX IF NOT EXISTS idx_stock_movements_shop_created
  ON public.stock_movements (shop_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_stock_movements_inventory_created
  ON public.stock_movements (inventory_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_stock_reservations_shop_status_expiry
  ON public.stock_reservations (shop_id, status, expires_at);

CREATE INDEX IF NOT EXISTS idx_stock_reservations_enquiry
  ON public.stock_reservations (enquiry_id)
  WHERE enquiry_id IS NOT NULL;

-- 5. RLS Policies (Strict Multi-Vendor Isolation, ZERO Customer Access)
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_reservations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS stock_movements_tenant_read ON public.stock_movements;
CREATE POLICY stock_movements_tenant_read ON public.stock_movements
  FOR SELECT
  TO authenticated
  USING (
    public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS stock_movements_tenant_insert ON public.stock_movements;
CREATE POLICY stock_movements_tenant_insert ON public.stock_movements
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
  );

DROP POLICY IF EXISTS stock_reservations_tenant_manage ON public.stock_reservations;
CREATE POLICY stock_reservations_tenant_manage ON public.stock_reservations
  FOR ALL
  TO authenticated
  USING (
    public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
    OR public.is_super_admin()
  )
  WITH CHECK (
    public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[])
  );

-- 6. Transactional Row-Locked Stock Adjustment RPC
CREATE OR REPLACE FUNCTION public.adjust_shop_stock_atomic(
  p_inventory_id UUID,
  p_shop_id UUID,
  p_actor_user_id UUID,
  p_operation TEXT,
  p_quantity INT,
  p_expected_version INT DEFAULT NULL,
  p_reason TEXT DEFAULT 'Manual stock adjustment',
  p_reference_type TEXT DEFAULT 'MANUAL',
  p_reference_id TEXT DEFAULT NULL,
  p_next_availability shop_item_availability DEFAULT NULL
)
RETURNS TABLE (
  inventory_id UUID,
  new_stock INT,
  reserved_quantity INT,
  available_quantity INT,
  new_version INT,
  availability_status shop_item_availability,
  stock_status shop_stock_status,
  movement_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  rec public.shop_components%ROWTYPE;
  v_prev_stock INT;
  v_new_stock INT;
  v_available INT;
  v_mov_type stock_movement_type;
  v_mov_qty INT;
  v_avail_status shop_item_availability;
  v_stock_status shop_stock_status;
  v_is_enabled BOOLEAN;
  v_mov_id UUID;
BEGIN
  SELECT * INTO rec
  FROM public.shop_components sc
  WHERE sc.id = p_inventory_id AND sc.shop_id = p_shop_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVENTORY_NOT_FOUND';
  END IF;

  IF p_expected_version IS NOT NULL AND rec.version <> p_expected_version THEN
    RAISE EXCEPTION 'VERSION_CONFLICT';
  END IF;

  v_prev_stock := rec.stock_quantity;

  IF p_operation = 'INCREASE' THEN
    IF p_quantity <= 0 THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
    v_new_stock := v_prev_stock + p_quantity;
    v_mov_type := 'STOCK_RECEIVED';
    v_mov_qty := p_quantity;
  ELSIF p_operation = 'REDUCE' THEN
    IF p_quantity <= 0 THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
    v_new_stock := v_prev_stock - p_quantity;
    IF v_new_stock < rec.reserved_quantity THEN
      RAISE EXCEPTION 'STOCK_BELOW_RESERVED';
    END IF;
    v_mov_type := 'STOCK_ISSUED';
    v_mov_qty := p_quantity;
  ELSIF p_operation = 'CORRECT' THEN
    IF p_quantity < 0 THEN RAISE EXCEPTION 'NEGATIVE_STOCK'; END IF;
    IF p_quantity < rec.reserved_quantity THEN
      RAISE EXCEPTION 'STOCK_BELOW_RESERVED';
    END IF;
    v_new_stock := p_quantity;
    v_mov_type := 'STOCK_CORRECTION';
    v_mov_qty := GREATEST(ABS(v_new_stock - v_prev_stock), 1);
  ELSIF p_operation = 'SET_OUT_OF_STOCK' THEN
    IF rec.reserved_quantity > 0 THEN
      RAISE EXCEPTION 'STOCK_BELOW_RESERVED';
    END IF;
    v_new_stock := 0;
    v_mov_type := 'STOCK_ADJUSTMENT';
    v_mov_qty := GREATEST(v_prev_stock, 1);
  ELSE
    RAISE EXCEPTION 'INVALID_OPERATION';
  END IF;

  v_available := v_new_stock - rec.reserved_quantity;

  -- Automated availability derivation respecting explicit discontinued/temporary hold rules
  IF p_next_availability = 'DISCONTINUED' THEN
    v_avail_status := 'DISCONTINUED';
    v_stock_status := 'OUT_OF_STOCK';
    v_is_enabled := FALSE;
  ELSIF p_next_availability = 'TEMPORARILY_UNAVAILABLE' THEN
    v_avail_status := 'TEMPORARILY_UNAVAILABLE';
    v_stock_status := CASE WHEN v_available = 0 THEN 'OUT_OF_STOCK' WHEN v_available <= rec.min_stock_threshold THEN 'LOW_STOCK' ELSE 'IN_STOCK' END;
    v_is_enabled := rec.is_enabled;
  ELSIF v_available = 0 THEN
    v_avail_status := 'OUT_OF_STOCK';
    v_stock_status := 'OUT_OF_STOCK';
    v_is_enabled := rec.is_enabled;
  ELSIF v_available <= rec.min_stock_threshold THEN
    v_avail_status := COALESCE(NULLIF(p_next_availability, 'OUT_OF_STOCK'), 'LIMITED');
    IF v_avail_status = 'AVAILABLE' AND v_available <= rec.min_stock_threshold THEN
      v_avail_status := 'LIMITED';
    END IF;
    v_stock_status := 'LOW_STOCK';
    v_is_enabled := TRUE;
  ELSE
    v_avail_status := COALESCE(p_next_availability, 'AVAILABLE');
    IF v_avail_status = 'OUT_OF_STOCK' THEN
      v_avail_status := 'AVAILABLE';
    END IF;
    v_stock_status := 'IN_STOCK';
    v_is_enabled := TRUE;
  END IF;

  UPDATE public.shop_components
  SET
    stock_quantity = v_new_stock,
    availability_status = v_avail_status,
    stock_status = v_stock_status,
    is_enabled = v_is_enabled,
    version = rec.version + 1,
    last_stock_update_at = NOW()
  WHERE id = rec.id;

  IF v_new_stock <> v_prev_stock OR p_operation = 'CORRECT' THEN
    INSERT INTO public.stock_movements (
      shop_id, inventory_id, component_id, movement_type,
      quantity, previous_stock, new_stock,
      previous_reserved, new_reserved,
      reason, reference_type, reference_id, performed_by
    ) VALUES (
      p_shop_id, rec.id, rec.component_id, v_mov_type,
      v_mov_qty, v_prev_stock, v_new_stock,
      rec.reserved_quantity, rec.reserved_quantity,
      p_reason, p_reference_type, p_reference_id, p_actor_user_id
    )
    RETURNING id INTO v_mov_id;
  END IF;

  RETURN QUERY SELECT
    rec.id,
    v_new_stock,
    rec.reserved_quantity,
    v_available,
    rec.version + 1,
    v_avail_status,
    v_stock_status,
    v_mov_id;
END;
$$;
