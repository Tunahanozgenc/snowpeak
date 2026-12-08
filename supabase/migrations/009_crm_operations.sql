-- up
-- 009_crm_operations.sql
-- Sprint 2 CRM Operations, Tariff Controls, Hotel Delivery, Damage Protection,
-- Offline Reservation Codes, Referral Tracker Guards & Public View Expansion.
-- 100% idempotent & safe to re-run.

-- 1. Operational, tariff, and Google trust columns on public.shops
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS manual_snow_depth_cm integer,
  ADD COLUMN IF NOT EXISTS peak_mode_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS peak_multiplier_percent integer NOT NULL DEFAULT 15,
  ADD COLUMN IF NOT EXISTS peak_mode_note text,
  ADD COLUMN IF NOT EXISTS hotel_delivery_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS hotel_delivery_fee numeric(10, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS damage_protection_fee numeric(10, 2) NOT NULL DEFAULT 150,
  ADD COLUMN IF NOT EXISTS google_rating numeric(2, 1) NOT NULL DEFAULT 4.9,
  ADD COLUMN IF NOT EXISTS google_review_count integer NOT NULL DEFAULT 128;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_shops_manual_snow_depth') THEN
    ALTER TABLE public.shops
      ADD CONSTRAINT chk_shops_manual_snow_depth
      CHECK (manual_snow_depth_cm IS NULL OR (manual_snow_depth_cm >= 0 AND manual_snow_depth_cm <= 1000));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_shops_peak_multiplier') THEN
    ALTER TABLE public.shops
      ADD CONSTRAINT chk_shops_peak_multiplier
      CHECK (peak_multiplier_percent >= 0 AND peak_multiplier_percent <= 100);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_shops_hotel_delivery_fee') THEN
    ALTER TABLE public.shops
      ADD CONSTRAINT chk_shops_hotel_delivery_fee
      CHECK (hotel_delivery_fee >= 0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_shops_damage_protection_fee') THEN
    ALTER TABLE public.shops
      ADD CONSTRAINT chk_shops_damage_protection_fee
      CHECK (damage_protection_fee >= 0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_shops_google_rating') THEN
    ALTER TABLE public.shops
      ADD CONSTRAINT chk_shops_google_rating
      CHECK (google_rating >= 1.0 AND google_rating <= 5.0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_shops_google_review_count') THEN
    ALTER TABLE public.shops
      ADD CONSTRAINT chk_shops_google_review_count
      CHECK (google_review_count >= 0);
  END IF;
END $$;

-- Update public.shops_public view (security_invoker = false) to expose non-PII public fields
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
  google_review_count
FROM public.shops;

REVOKE ALL ON public.shops_public FROM public, anon, authenticated;
GRANT SELECT ON public.shops_public TO anon, authenticated, service_role;

-- 2. CRM & Booking columns on public.leads_rentals
ALTER TABLE public.leads_rentals
  ADD COLUMN IF NOT EXISTS equipment_serial_no text,
  ADD COLUMN IF NOT EXISTS deposit_note text,
  ADD COLUMN IF NOT EXISTS hotel_delivery jsonb,
  ADD COLUMN IF NOT EXISTS damage_protection boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS rider_count integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS reservation_code text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_leads_rentals_rider_count') THEN
    ALTER TABLE public.leads_rentals
      ADD CONSTRAINT chk_leads_rentals_rider_count
      CHECK (rider_count >= 1 AND rider_count <= 20);
  END IF;
END $$;

UPDATE public.leads_rentals
SET reservation_code = 'SP-' || upper(substr(replace(id::text, '-', ''), 1, 6))
WHERE reservation_code IS NULL;

CREATE INDEX IF NOT EXISTS idx_leads_rentals_shop_res_code
  ON public.leads_rentals (shop_id, reservation_code);

CREATE INDEX IF NOT EXISTS idx_leads_rentals_shop_ref_source
  ON public.leads_rentals (shop_id, ref_source)
  WHERE ref_source IS NOT NULL;

REVOKE UPDATE ON TABLE public.leads_rentals FROM authenticated;
GRANT UPDATE (status, contacted_at, updated_at, equipment_serial_no, deposit_note)
  ON TABLE public.leads_rentals TO authenticated;

DROP POLICY IF EXISTS leads_rentals_auth_select ON public.leads_rentals;
CREATE POLICY leads_rentals_auth_select
  ON public.leads_rentals
  FOR SELECT
  TO authenticated
  USING (public.is_shop_member(shop_id));

DROP POLICY IF EXISTS leads_rentals_auth_update ON public.leads_rentals;
CREATE POLICY leads_rentals_auth_update
  ON public.leads_rentals
  FOR UPDATE
  TO authenticated
  USING (public.is_shop_member(shop_id, ARRAY['owner', 'staff']))
  WITH CHECK (public.is_shop_member(shop_id, ARRAY['owner', 'staff']));

-- 3. Idempotent guards, indexes & RLS policies for public.ref_sources & public.ref_visits
CREATE TABLE IF NOT EXISTS public.ref_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  ref_code text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('hotel', 'instagram', 'other')),
  label text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, ref_code)
);

CREATE TABLE IF NOT EXISTS public.ref_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  ref_code text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ref_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ref_sources FORCE ROW LEVEL SECURITY;
ALTER TABLE public.ref_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ref_visits FORCE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_ref_sources_shop_id
  ON public.ref_sources (shop_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ref_visits_shop_code
  ON public.ref_visits (shop_id, ref_code, created_at DESC);

REVOKE ALL ON TABLE public.ref_sources FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ref_sources TO authenticated;

DROP POLICY IF EXISTS ref_sources_auth_select ON public.ref_sources;
CREATE POLICY ref_sources_auth_select
  ON public.ref_sources
  FOR SELECT
  TO authenticated
  USING (public.is_shop_member(shop_id));

DROP POLICY IF EXISTS ref_sources_auth_insert ON public.ref_sources;
CREATE POLICY ref_sources_auth_insert
  ON public.ref_sources
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_shop_member(shop_id, ARRAY['owner']));

DROP POLICY IF EXISTS ref_sources_auth_update ON public.ref_sources;
CREATE POLICY ref_sources_auth_update
  ON public.ref_sources
  FOR UPDATE
  TO authenticated
  USING (public.is_shop_member(shop_id, ARRAY['owner']))
  WITH CHECK (public.is_shop_member(shop_id, ARRAY['owner']));

DROP POLICY IF EXISTS ref_sources_auth_delete ON public.ref_sources;
CREATE POLICY ref_sources_auth_delete
  ON public.ref_sources
  FOR DELETE
  TO authenticated
  USING (public.is_shop_member(shop_id, ARRAY['owner']));

REVOKE ALL ON TABLE public.ref_visits FROM anon, authenticated;
GRANT SELECT ON TABLE public.ref_visits TO authenticated;

DROP POLICY IF EXISTS ref_visits_auth_select ON public.ref_visits;
CREATE POLICY ref_visits_auth_select
  ON public.ref_visits
  FOR SELECT
  TO authenticated
  USING (public.is_shop_member(shop_id));

GRANT ALL ON TABLE public.ref_sources, public.ref_visits, public.leads_rentals, public.shops TO service_role;

-- 4. Seed updates for SnowPeak Palandöken demo shop
UPDATE public.shops
SET
  google_review_url = COALESCE(
    google_review_url,
    'https://www.google.com/maps/search/?api=1&query=SnowPeak+Palandoken+Erzurum'
  ),
  theme_config = jsonb_set(
    COALESCE(theme_config, '{}'::jsonb),
    '{pisteStatuses}',
    '{"kardelen":"open","murat-dedeman":"open"}'::jsonb || COALESCE(theme_config->'pisteStatuses', '{"ejder-3200":"open","gondol":"open","vadi-pisti":"open","gece-kayagi":"night","baslangic-pisti":"open"}'::jsonb),
    true
  )
WHERE id = '11111111-1111-4111-8111-111111111111';

-- down:
-- REVOKE UPDATE ON TABLE public.leads_rentals FROM authenticated;
-- GRANT UPDATE (status, contacted_at, updated_at) ON TABLE public.leads_rentals TO authenticated;
-- DROP INDEX IF EXISTS public.idx_ref_visits_shop_code;
-- DROP INDEX IF EXISTS public.idx_ref_sources_shop_id;
-- DROP INDEX IF EXISTS public.idx_leads_rentals_shop_ref_source;
-- DROP INDEX IF EXISTS public.idx_leads_rentals_shop_res_code;
-- ALTER TABLE public.leads_rentals DROP CONSTRAINT IF EXISTS chk_leads_rentals_rider_count;
-- ALTER TABLE public.leads_rentals
--   DROP COLUMN IF EXISTS reservation_code,
--   DROP COLUMN IF EXISTS rider_count,
--   DROP COLUMN IF EXISTS damage_protection,
--   DROP COLUMN IF EXISTS hotel_delivery,
--   DROP COLUMN IF EXISTS deposit_note,
--   DROP COLUMN IF EXISTS equipment_serial_no;
-- ALTER TABLE public.shops DROP CONSTRAINT IF EXISTS chk_shops_google_review_count;
-- ALTER TABLE public.shops DROP CONSTRAINT IF EXISTS chk_shops_google_rating;
-- ALTER TABLE public.shops DROP CONSTRAINT IF EXISTS chk_shops_damage_protection_fee;
-- ALTER TABLE public.shops DROP CONSTRAINT IF EXISTS chk_shops_hotel_delivery_fee;
-- ALTER TABLE public.shops DROP CONSTRAINT IF EXISTS chk_shops_peak_multiplier;
-- ALTER TABLE public.shops DROP CONSTRAINT IF EXISTS chk_shops_manual_snow_depth;
-- ALTER TABLE public.shops
--   DROP COLUMN IF EXISTS google_review_count,
--   DROP COLUMN IF EXISTS google_rating,
--   DROP COLUMN IF EXISTS damage_protection_fee,
--   DROP COLUMN IF EXISTS hotel_delivery_fee,
--   DROP COLUMN IF EXISTS hotel_delivery_enabled,
--   DROP COLUMN IF EXISTS peak_mode_note,
--   DROP COLUMN IF EXISTS peak_multiplier_percent,
--   DROP COLUMN IF EXISTS peak_mode_enabled,
--   DROP COLUMN IF EXISTS manual_snow_depth_cm;
