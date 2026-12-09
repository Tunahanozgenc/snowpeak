-- up
-- 014_inventory_custody_and_pro_ops.sql
-- Real-time Shelf Inventory, Rental Custody Allocations, Atomic Checkout/Return RPCs,
-- Walk-In Customer Vault, IBAN Deposit Box, KVKK Timestamp & 3-Tier White-Label Flags.
-- 100% idempotent & safe to re-run.

-- 1. Real Shelf Stock columns on public.product_variants
ALTER TABLE public.product_variants
  ADD COLUMN IF NOT EXISTS total_stock integer NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS available_stock integer NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS sku_code text,
  ADD COLUMN IF NOT EXISTS shelf_location text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_product_variants_total_stock') THEN
    ALTER TABLE public.product_variants
      ADD CONSTRAINT chk_product_variants_total_stock CHECK (total_stock >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_product_variants_available_stock') THEN
    ALTER TABLE public.product_variants
      ADD CONSTRAINT chk_product_variants_available_stock CHECK (available_stock >= 0 AND available_stock <= total_stock);
  END IF;
END $$;

-- Backfill existing variants cleanly
UPDATE public.product_variants pv
SET
  total_stock = GREATEST(pv.stock_count, pv.total_stock, 3),
  available_stock = LEAST(
    GREATEST(pv.stock_count, pv.total_stock, 3),
    GREATEST(pv.stock_count, 0)
  ),
  stock_count = LEAST(
    GREATEST(pv.stock_count, pv.total_stock, 3),
    GREATEST(pv.stock_count, 0)
  ),
  shelf_location = COALESCE(
    NULLIF(pv.shelf_location, ''),
    CASE
      WHEN pv.size_label ~* '^\d{2}$' THEN 'Bot Duvarı'
      WHEN pv.size_label ~* '^(XS|S|M|L|XL|XXL)' THEN 'Kask & Giyim Askısı'
      ELSE 'Raf A-1'
    END
  ),
  sku_code = COALESCE(
    NULLIF(pv.sku_code, ''),
    'SP-' || UPPER(SUBSTRING(REPLACE(pv.id::text, '-', '') FROM 1 FOR 6))
  );

-- 2. Rental Allocations table (tracks every exact item currently in customer custody)
CREATE TABLE IF NOT EXISTS public.rental_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads_rentals(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  serial_no text,
  status text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'checked_out', 'returned')),
  checked_out_at timestamptz,
  returned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rental_allocations_shop_status
  ON public.rental_allocations (shop_id, status);
CREATE INDEX IF NOT EXISTS idx_rental_allocations_shop_lead
  ON public.rental_allocations (shop_id, lead_id);
CREATE INDEX IF NOT EXISTS idx_rental_allocations_shop_variant
  ON public.rental_allocations (shop_id, variant_id);

ALTER TABLE public.rental_allocations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rental_allocations_member_select ON public.rental_allocations;
CREATE POLICY rental_allocations_member_select ON public.rental_allocations
  FOR SELECT TO authenticated
  USING (public.is_shop_member(shop_id, ARRAY['owner', 'staff']));

DROP POLICY IF EXISTS rental_allocations_member_insert ON public.rental_allocations;
CREATE POLICY rental_allocations_member_insert ON public.rental_allocations
  FOR INSERT TO authenticated
  WITH CHECK (public.is_shop_member(shop_id, ARRAY['owner', 'staff']));

DROP POLICY IF EXISTS rental_allocations_member_update ON public.rental_allocations;
CREATE POLICY rental_allocations_member_update ON public.rental_allocations
  FOR UPDATE TO authenticated
  USING (public.is_shop_member(shop_id, ARRAY['owner', 'staff']))
  WITH CHECK (public.is_shop_member(shop_id, ARRAY['owner', 'staff']));

DROP POLICY IF EXISTS rental_allocations_owner_delete ON public.rental_allocations;
CREATE POLICY rental_allocations_owner_delete ON public.rental_allocations
  FOR DELETE TO authenticated
  USING (public.is_shop_member(shop_id, ARRAY['owner']));

GRANT ALL ON public.rental_allocations TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rental_allocations TO authenticated;

-- 3. Atomic, Idempotent Checkout & Return RPC Functions
CREATE OR REPLACE FUNCTION public.checkout_lead_allocations(p_shop_id uuid, p_lead_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reserved_count integer := 0;
  v_shortage_label text;
  v_variant_id uuid;
  v_req_qty integer;
  v_avail integer;
  v_label text;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_shop_member(p_shop_id, ARRAY['owner', 'staff']) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT COUNT(*) INTO v_reserved_count
  FROM public.rental_allocations
  WHERE shop_id = p_shop_id
    AND lead_id = p_lead_id
    AND status = 'reserved';

  IF v_reserved_count = 0 THEN
    RETURN jsonb_build_object('checked_out', 0, 'already_checked_out', true);
  END IF;

  -- Lock all target variant rows deterministically to prevent race conditions/deadlocks
  FOR v_variant_id, v_req_qty IN
    SELECT ra.variant_id, SUM(ra.quantity)::integer AS req_qty
    FROM public.rental_allocations ra
    WHERE ra.shop_id = p_shop_id
      AND ra.lead_id = p_lead_id
      AND ra.status = 'reserved'
    GROUP BY ra.variant_id
    ORDER BY ra.variant_id
  LOOP
    SELECT pv.available_stock, pv.size_label
    INTO v_avail, v_label
    FROM public.product_variants pv
    WHERE pv.id = v_variant_id
      AND pv.shop_id = p_shop_id
    FOR UPDATE;

    IF v_avail IS NULL THEN
      RAISE EXCEPTION 'variant_not_found:%', v_variant_id USING ERRCODE = 'P0001';
    END IF;

    IF v_avail < v_req_qty THEN
      v_shortage_label := COALESCE(v_label, v_variant_id::text);
      RAISE EXCEPTION 'insufficient_stock:%', v_shortage_label USING ERRCODE = 'P0001';
    END IF;
  END LOOP;

  -- Deduct available_stock and sync stock_count
  UPDATE public.product_variants pv
  SET
    available_stock = pv.available_stock - agg.req_qty,
    stock_count = pv.available_stock - agg.req_qty
  FROM (
    SELECT variant_id, SUM(quantity)::integer AS req_qty
    FROM public.rental_allocations
    WHERE shop_id = p_shop_id
      AND lead_id = p_lead_id
      AND status = 'reserved'
    GROUP BY variant_id
  ) agg
  WHERE pv.id = agg.variant_id
    AND pv.shop_id = p_shop_id;

  -- Mark allocations checked_out
  UPDATE public.rental_allocations
  SET
    status = 'checked_out',
    checked_out_at = COALESCE(checked_out_at, now())
  WHERE shop_id = p_shop_id
    AND lead_id = p_lead_id
    AND status = 'reserved';

  -- Update lead status to active
  UPDATE public.leads_rentals
  SET
    status = 'active',
    updated_at = now()
  WHERE id = p_lead_id
    AND shop_id = p_shop_id;

  RETURN jsonb_build_object('checked_out', v_reserved_count, 'already_checked_out', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.return_lead_allocations(p_shop_id uuid, p_lead_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_checked_count integer := 0;
  v_variant_id uuid;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_shop_member(p_shop_id, ARRAY['owner', 'staff']) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT COUNT(*) INTO v_checked_count
  FROM public.rental_allocations
  WHERE shop_id = p_shop_id
    AND lead_id = p_lead_id
    AND status = 'checked_out';

  IF v_checked_count = 0 THEN
    RETURN jsonb_build_object('returned', 0, 'already_returned', true);
  END IF;

  FOR v_variant_id IN
    SELECT DISTINCT ra.variant_id
    FROM public.rental_allocations ra
    WHERE ra.shop_id = p_shop_id
      AND ra.lead_id = p_lead_id
      AND ra.status = 'checked_out'
    ORDER BY ra.variant_id
  LOOP
    PERFORM 1
    FROM public.product_variants pv
    WHERE pv.id = v_variant_id
      AND pv.shop_id = p_shop_id
    FOR UPDATE;
  END LOOP;

  UPDATE public.product_variants pv
  SET
    available_stock = LEAST(pv.total_stock, pv.available_stock + agg.ret_qty),
    stock_count = LEAST(pv.total_stock, pv.available_stock + agg.ret_qty)
  FROM (
    SELECT variant_id, SUM(quantity)::integer AS ret_qty
    FROM public.rental_allocations
    WHERE shop_id = p_shop_id
      AND lead_id = p_lead_id
      AND status = 'checked_out'
    GROUP BY variant_id
  ) agg
  WHERE pv.id = agg.variant_id
    AND pv.shop_id = p_shop_id;

  UPDATE public.rental_allocations
  SET
    status = 'returned',
    returned_at = COALESCE(returned_at, now())
  WHERE shop_id = p_shop_id
    AND lead_id = p_lead_id
    AND status = 'checked_out';

  UPDATE public.leads_rentals
  SET
    status = 'returned',
    updated_at = now()
  WHERE id = p_lead_id
    AND shop_id = p_shop_id;

  RETURN jsonb_build_object('returned', v_checked_count, 'already_returned', false);
END;
$$;

REVOKE ALL ON FUNCTION public.checkout_lead_allocations(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.return_lead_allocations(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.checkout_lead_allocations(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.return_lead_allocations(uuid, uuid) TO authenticated, service_role;

-- 4. Customer Vault, Payment & KVKK columns on public.leads_rentals
ALTER TABLE public.leads_rentals
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'web',
  ADD COLUMN IF NOT EXISTS expected_return_at timestamptz,
  ADD COLUMN IF NOT EXISTS paid_amount_try numeric(10, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS remaining_amount_try numeric(10, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS customer_notes text,
  ADD COLUMN IF NOT EXISTS kvkk_accepted_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_leads_rentals_source') THEN
    ALTER TABLE public.leads_rentals
      ADD CONSTRAINT chk_leads_rentals_source
      CHECK (source IN ('web', 'walk_in', 'whatsapp', 'instagram'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_leads_rentals_paid_amount') THEN
    ALTER TABLE public.leads_rentals
      ADD CONSTRAINT chk_leads_rentals_paid_amount CHECK (paid_amount_try >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_leads_rentals_remaining_amount') THEN
    ALTER TABLE public.leads_rentals
      ADD CONSTRAINT chk_leads_rentals_remaining_amount CHECK (remaining_amount_try >= 0);
  END IF;
END $$;

-- 5. IBAN Deposit Box & 3-Tier White-Label Plan on public.shops + public.shops_public
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS deposit_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deposit_iban text,
  ADD COLUMN IF NOT EXISTS deposit_account_holder text,
  ADD COLUMN IF NOT EXISTS deposit_bank_name text,
  ADD COLUMN IF NOT EXISTS deposit_note text,
  ADD COLUMN IF NOT EXISTS plan_tier text NOT NULL DEFAULT 'pro';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_shops_plan_tier') THEN
    ALTER TABLE public.shops
      ADD CONSTRAINT chk_shops_plan_tier CHECK (plan_tier IN ('starter', 'standard', 'pro'));
  END IF;
END $$;

UPDATE public.shops
SET
  plan_tier = 'pro',
  features = features || jsonb_build_object(
    'multiLanguage', true,
    'instructors', true,
    'liveShelfInventory', true,
    'qrScanner', true,
    'snowPhysics', true,
    'referrals', true,
    'hotelDelivery', true,
    'pisteBoard', true
  )
WHERE slug = 'snowpeak-palandoken';

CREATE OR REPLACE VIEW public.shops_public
WITH (security_invoker = false)
AS
SELECT
  id,
  slug,
  name,
  logo_url,
  theme_config,
  features,
  whatsapp_number,
  google_maps_url,
  google_review_url,
  manual_snow_depth_cm,
  peak_mode_enabled,
  peak_multiplier_percent,
  peak_mode_note,
  hotel_delivery_enabled,
  hotel_delivery_fee,
  damage_protection_fee,
  google_rating,
  google_review_count,
  deposit_enabled,
  deposit_iban,
  deposit_account_holder,
  deposit_bank_name,
  deposit_note,
  plan_tier
FROM public.shops;

GRANT SELECT ON public.shops_public TO anon, authenticated;

-- down:
-- DROP VIEW IF EXISTS public.shops_public;
-- DROP FUNCTION IF EXISTS public.return_lead_allocations(uuid, uuid);
-- DROP FUNCTION IF EXISTS public.checkout_lead_allocations(uuid, uuid);
-- DROP TABLE IF EXISTS public.rental_allocations;
