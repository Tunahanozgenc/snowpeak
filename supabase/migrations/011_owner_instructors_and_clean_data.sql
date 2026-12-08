-- up
-- 011_owner_instructors_and_clean_data.sql:
-- 1) Assigns real owner UID a8e56317-c1f0-4ec1-8ccf-49aec6649dc9 in public.shop_users.
-- 2) Creates 100% DB-driven public.shop_instructors table (ZERO fake/slop rows seeded).
-- 3) 100% idempotent & safe to re-run.

-- 1. Assign owner role for SnowPeak Palandöken
INSERT INTO public.shop_users (shop_id, user_id, role)
SELECT s.id, u.id, 'owner'
FROM public.shops s
CROSS JOIN auth.users u
WHERE s.slug = 'snowpeak-palandoken'
  AND u.id = 'a8e56317-c1f0-4ec1-8ccf-49aec6649dc9'::uuid
ON CONFLICT (shop_id, user_id) DO UPDATE SET role = 'owner';

-- 2. Create 100% DB-driven shop_instructors table
CREATE TABLE IF NOT EXISTS public.shop_instructors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  slug text NOT NULL,
  photo_url text,
  discipline text NOT NULL DEFAULT 'ski' CHECK (discipline IN ('ski', 'snowboard', 'both', 'kids')),
  certification text,
  experience_years integer NOT NULL DEFAULT 0 CHECK (experience_years >= 0 AND experience_years <= 60),
  languages text[] NOT NULL DEFAULT ARRAY['tr']::text[],
  bio_tr text,
  bio_en text,
  bio_ru text,
  bio_ar text,
  hourly_rate_try numeric(10,2) CHECK (hourly_rate_try IS NULL OR hourly_rate_try >= 0),
  phone text,
  whatsapp text,
  instagram text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_shop_instructors_shop_active_sort
  ON public.shop_instructors (shop_id, is_active, sort_order);

ALTER TABLE public.shop_instructors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_instructors FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "shop_instructors_public_read" ON public.shop_instructors;
CREATE POLICY "shop_instructors_public_read"
  ON public.shop_instructors FOR SELECT TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "shop_instructors_member_read" ON public.shop_instructors;
CREATE POLICY "shop_instructors_member_read"
  ON public.shop_instructors FOR SELECT TO authenticated
  USING (public.is_shop_member(shop_id));

DROP POLICY IF EXISTS "shop_instructors_owner_write" ON public.shop_instructors;
CREATE POLICY "shop_instructors_owner_write"
  ON public.shop_instructors FOR ALL TO authenticated
  USING (public.is_shop_member(shop_id, ARRAY['owner']))
  WITH CHECK (public.is_shop_member(shop_id, ARRAY['owner']));

GRANT SELECT ON public.shop_instructors TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.shop_instructors TO authenticated;
GRANT ALL ON public.shop_instructors TO service_role;

-- down:
-- DROP POLICY IF EXISTS "shop_instructors_owner_write" ON public.shop_instructors;
-- DROP POLICY IF EXISTS "shop_instructors_member_read" ON public.shop_instructors;
-- DROP POLICY IF EXISTS "shop_instructors_public_read" ON public.shop_instructors;
-- DROP TABLE IF EXISTS public.shop_instructors;
