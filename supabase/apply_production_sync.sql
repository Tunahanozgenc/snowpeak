-- apply_production_sync.sql
-- Consolidated, 100% idempotent, non-destructive catch-up script for production Supabase.
-- Safe to run on an existing database where 001..006 tables already exist.
-- Never drops or modifies existing shops or user data.

BEGIN;

-- 1. Missing B-tree indexes from 002_indexes.sql
CREATE INDEX IF NOT EXISTS idx_products_shop_id ON public.products USING btree (shop_id);
CREATE INDEX IF NOT EXISTS idx_product_variants_shop_id ON public.product_variants USING btree (shop_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_shop_id ON public.campaigns USING btree (shop_id);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_shop_id ON public.coupon_redemptions USING btree (shop_id);
CREATE INDEX IF NOT EXISTS idx_leads_rentals_shop_status_created ON public.leads_rentals USING btree (shop_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ref_visits_shop_created ON public.ref_visits USING btree (shop_id, created_at);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_shop_id ON public.push_subscriptions USING btree (shop_id);
CREATE INDEX IF NOT EXISTS idx_coupons_shop_member ON public.coupons USING btree (shop_id, member_id);
CREATE INDEX IF NOT EXISTS idx_shop_users_user_id ON public.shop_users USING btree (user_id);

-- 2. Security-definer membership helpers from 003_helpers.sql + 007
CREATE OR REPLACE FUNCTION public.is_shop_member(
  p_shop_id uuid,
  p_roles text[] DEFAULT ARRAY['owner', 'staff']
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.shop_users su
    WHERE su.shop_id = p_shop_id
      AND su.user_id = (SELECT auth.uid())
      AND su.role = ANY(p_roles)
  );
$$;

REVOKE ALL ON FUNCTION public.is_shop_member(uuid, text[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_shop_member(uuid, text[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_shop_owner(p_shop_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT public.is_shop_member(p_shop_id, ARRAY['owner']);
$$;

REVOKE ALL ON FUNCTION public.is_shop_owner(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_shop_owner(uuid) TO authenticated;

-- 3. Public storefront view + service_role grants from 004_rls.sql & 006_service_role_grants.sql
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
  google_maps_url
FROM public.shops;

REVOKE ALL ON public.shops_public FROM public, anon, authenticated;
GRANT SELECT ON public.shops_public TO anon, authenticated, service_role;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;

-- 4. Commercial CMS tables from 007_commercial_cms.sql
CREATE TABLE IF NOT EXISTS public.shop_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  slug text NOT NULL,
  title jsonb NOT NULL DEFAULT '{}'::jsonb,
  subtitle jsonb NOT NULL DEFAULT '{}'::jsonb,
  discipline text NOT NULL DEFAULT 'ski',
  price_1d numeric(10,2) NOT NULL DEFAULT 0,
  price_2d numeric(10,2) NOT NULL DEFAULT 0,
  price_3d numeric(10,2) NOT NULL DEFAULT 0,
  price_5d numeric(10,2) NOT NULL DEFAULT 0,
  price_7d numeric(10,2) NOT NULL DEFAULT 0,
  included_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  image_url text,
  is_featured boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_shop_packages_shop_sort
  ON public.shop_packages (shop_id, is_active, sort_order);

CREATE TABLE IF NOT EXISTS public.shop_price_matrix (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL UNIQUE REFERENCES public.shops(id) ON DELETE CASCADE,
  columns jsonb NOT NULL DEFAULT '[]'::jsonb,
  sections jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.shop_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_packages FORCE ROW LEVEL SECURITY;
ALTER TABLE public.shop_price_matrix ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_price_matrix FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "shop_packages_public_read" ON public.shop_packages;
CREATE POLICY "shop_packages_public_read"
  ON public.shop_packages FOR SELECT TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "shop_packages_member_read" ON public.shop_packages;
CREATE POLICY "shop_packages_member_read"
  ON public.shop_packages FOR SELECT TO authenticated
  USING (public.is_shop_member(shop_id));

DROP POLICY IF EXISTS "shop_packages_owner_write" ON public.shop_packages;
CREATE POLICY "shop_packages_owner_write"
  ON public.shop_packages FOR ALL TO authenticated
  USING (public.is_shop_member(shop_id, ARRAY['owner']))
  WITH CHECK (public.is_shop_member(shop_id, ARRAY['owner']));

DROP POLICY IF EXISTS "shop_price_matrix_public_read" ON public.shop_price_matrix;
CREATE POLICY "shop_price_matrix_public_read"
  ON public.shop_price_matrix FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "shop_price_matrix_owner_write" ON public.shop_price_matrix;
CREATE POLICY "shop_price_matrix_owner_write"
  ON public.shop_price_matrix FOR ALL TO authenticated
  USING (public.is_shop_member(shop_id, ARRAY['owner']))
  WITH CHECK (public.is_shop_member(shop_id, ARRAY['owner']));

GRANT SELECT ON public.shop_packages TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.shop_packages TO authenticated;
GRANT ALL ON public.shop_packages TO service_role;

GRANT SELECT ON public.shop_price_matrix TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.shop_price_matrix TO authenticated;
GRANT ALL ON public.shop_price_matrix TO service_role;

-- 5. Realistic Palandoken seed rows (non-destructive: ON CONFLICT DO NOTHING)
INSERT INTO public.shop_packages (
  shop_id, slug, title, subtitle, discipline,
  price_1d, price_2d, price_3d, price_5d, price_7d,
  included_items, image_url, is_featured, is_active, sort_order
)
SELECT
  s.id,
  v.slug,
  v.title,
  v.subtitle,
  v.discipline,
  v.price_1d,
  v.price_2d,
  v.price_3d,
  v.price_5d,
  v.price_7d,
  v.included_items,
  v.image_url,
  v.is_featured,
  true,
  v.sort_order
FROM public.shops s
CROSS JOIN (
  VALUES
    (
      'economy-kayak',
      '{"tr":"Rossignol Experience 82 — Ekonomi Kayak","en":"Rossignol Experience 82 — Economy Ski","ru":"Rossignol Experience 82 — Эконом лыжи","ar":"Rossignol Experience 82 — اقتصادي"}'::jsonb,
      '{"tr":"Başlangıç ve orta seviye pistler · Flex 60–80","en":"Beginner & intermediate groomers · Flex 60–80","ru":"Для начинающих и уверенных · Flex 60–80","ar":"للمبتدئين والمتوسطين · Flex 60–80"}'::jsonb,
      'ski', 900, 1700, 2450, 3800, 4950,
      '["Rossignol Experience 82 Kayak (145–180 cm)","Flex 60–80 Ozonlu Konfor Bot (EU/MP)","Alüminyum Baton Seti","Ücretsiz Beden Değişim Garantisi"]'::jsonb,
      '/images/editorial/gear-skis.jpg', false, 1
    ),
    (
      'performance-kayak',
      '{"tr":"Salomon S/Max 10 — Performans Carving","en":"Salomon S/Max 10 — Performance Carving","ru":"Salomon S/Max 10 — Перформанс","ar":"Salomon S/Max 10 — أداء عالي"}'::jsonb,
      '{"tr":"Titanyum çekirdek · Flex 90–105 · Hızlı pist","en":"Titanium core · Flex 90–105 · Fast carving","ru":"Титановый сердечник · Flex 90–105","ar":"قلب تيتانيوم · Flex 90–105"}'::jsonb,
      'ski', 1300, 2450, 3550, 5500, 7200,
      '["Salomon S/Max 10 Titanyum Kayak","Flex 90–105 Termal Bot (EU/MP)","Karbon Karışımlı Baton","Seramik Kenar & Sıcak Wax Hazırlığı"]'::jsonb,
      '/images/editorial/gear-skis.jpg', true, 2
    ),
    (
      'pro-vip-head',
      '{"tr":"Head Supershape e-Speed — Pro VIP Set","en":"Head Supershape e-Speed — Pro VIP","ru":"Head Supershape e-Speed — Pro VIP","ar":"Head Supershape e-Speed — Pro VIP"}'::jsonb,
      '{"tr":"Ejder 3.176m yarış geometrisi · Flex 110–130","en":"Ejder 3,176m race geometry · Flex 110–130","ru":"Геометрия Кубка мира · Flex 110–130","ar":"أداء احترافي · Flex 110–130"}'::jsonb,
      'vip', 1750, 3300, 4750, 7400, 9600,
      '["Head Supershape e-Speed / Atomic Redster Q7","Flex 110–130 Custom Fit Bot (EU/MP)","Smith Vantage MIPS Kask + S3 Gözlük","Öncelikli 2 Dk Teslim & Günlük Wax"]'::jsonb,
      '/images/editorial/gear-skis.jpg', false, 3
    ),
    (
      'burton-snowboard',
      '{"tr":"Burton Custom Camber — Freeride Snowboard","en":"Burton Custom Camber — Freeride Board","ru":"Burton Custom Camber — Сноуборд","ar":"Burton Custom Camber — سنوبورد"}'::jsonb,
      '{"tr":"44 EU+ için Wide seçeneği · Salomon Dialogue Boa","en":"Wide option for EU 44+ · Salomon Boa Boots","ru":"Wide для EU 44+ · Ботинки Boa","ar":"خيار Wide لمقاس 44+"}'::jsonb,
      'snowboard', 1350, 2550, 3650, 5700, 7400,
      '["Burton Custom Camber (138–165W cm)","Salomon Dialogue Boa Çift Kilit Bot","Step-In / Straps Alpin Bağlama","Sıcak Wax & Kenar Bakımı Dahil"]'::jsonb,
      '/images/editorial/gear-snowboard.jpg', false, 4
    ),
    (
      'cocuk-set',
      '{"tr":"Junior Pro — Çocuk Kayak & Kask Seti","en":"Junior Pro — Kids Ski & Helmet Set","ru":"Junior Pro — Детский комплект","ar":"Junior Pro — طقم أطفال"}'::jsonb,
      '{"tr":"80–130 cm kayak · XS (51–54 cm) kask dahil","en":"80–130 cm ski · XS (51–54 cm) helmet included","ru":"Лыжи 80–130 см · Шлем XS (51–54 см)","ar":"زلاجات 80–130 سم مع خوذة"}'::jsonb,
      'kids', 650, 1200, 1750, 2750, 3600,
      '["Çocuk Kayak veya Snowboard (80–130 cm)","26–37 EU / 16.5–23.5 MP Ozonlu Bot","XS (51–54 cm) Koruyucu Kask Dahil","Ücretsiz Gün İçi Boy Değişimi"]'::jsonb,
      '/images/editorial/gear-boots.jpg', false, 5
    )
) AS v(slug, title, subtitle, discipline, price_1d, price_2d, price_3d, price_5d, price_7d, included_items, image_url, is_featured, sort_order)
WHERE s.slug = 'snowpeak-palandoken'
ON CONFLICT (shop_id, slug) DO NOTHING;

INSERT INTO public.shop_price_matrix (shop_id, columns, sections)
SELECT
  s.id,
  '[
    {"id":"d1","label":"1 Gün","days":1},
    {"id":"d2","label":"2 Gün","days":2},
    {"id":"d3","label":"3 Gün","days":3},
    {"id":"d5","label":"5 Gün","days":5},
    {"id":"d7","label":"7 Gün","days":7}
  ]'::jsonb,
  '[
    {
      "id":"sets",
      "title":"Kayak & Snowboard Setleri",
      "rows":[
        {"id":"r1","title":"Rossignol Experience 82 — Ekonomi Kayak","spec":"145–180 cm · Flex 60–80","packageSlug":"economy-kayak","prices":{"d1":900,"d2":1700,"d3":2450,"d5":3800,"d7":4950}},
        {"id":"r2","title":"Salomon S/Max 10 — Performans Carving","spec":"Titanyum · Flex 90–105","packageSlug":"performance-kayak","featured":true,"prices":{"d1":1300,"d2":2450,"d3":3550,"d5":5500,"d7":7200}},
        {"id":"r3","title":"Head Supershape e-Speed — Pro VIP","spec":"Flex 110–130 · Kask & Gözlük Dahil","packageSlug":"pro-vip-head","prices":{"d1":1750,"d2":3300,"d3":4750,"d5":7400,"d7":9600}},
        {"id":"r4","title":"Burton Custom Camber — Snowboard","spec":"138–165W cm · Boa Bot","packageSlug":"burton-snowboard","prices":{"d1":1350,"d2":2550,"d3":3650,"d5":5700,"d7":7400}},
        {"id":"r5","title":"Junior Pro — Çocuk Komple Set","spec":"80–130 cm · Kask Dahil","packageSlug":"cocuk-set","prices":{"d1":650,"d2":1200,"d3":1750,"d5":2750,"d7":3600}}
      ]
    },
    {
      "id":"gear",
      "title":"Kıyafet & Koruma Ekipmanları",
      "rows":[
        {"id":"g1","title":"Smith Vantage MIPS Kask","spec":"XS (51–54) .. XL (61–63 cm)","prices":{"d1":220,"d2":420,"d3":600,"d5":950,"d7":1250}},
        {"id":"g2","title":"Oakley Flight Deck M / OTG Gözlük","spec":"S1/S2 Sis & S3 Güneş · Anti-Fog","prices":{"d1":200,"d2":380,"d3":550,"d5":850,"d7":1100}},
        {"id":"g3","title":"20K Su Geçirmez Mont & Pantolon","spec":"XS–XXL · Nefes Alabilir Membran","prices":{"d1":550,"d2":1050,"d3":1500,"d5":2350,"d7":3100}}
      ]
    },
    {
      "id":"workshop",
      "title":"Atölye Wax & Çelik Bakımı",
      "rows":[
        {"id":"w1","title":"İnfrared Sıcak Wax & Seramik Çelik Bileme","spec":"Tek seferlik atölye işlemi (20 dk)","prices":{"d1":650,"d2":650,"d3":650,"d5":650,"d7":650}},
        {"id":"w2","title":"P-Tex Taban Dolgu & Tam Yarış Bakımı","spec":"Derin çizik onarım + race wax","prices":{"d1":1100,"d2":1100,"d3":1100,"d5":1100,"d7":1100}}
      ]
    }
  ]'::jsonb
FROM public.shops s
WHERE s.slug = 'snowpeak-palandoken'
ON CONFLICT (shop_id) DO NOTHING;

COMMIT;
