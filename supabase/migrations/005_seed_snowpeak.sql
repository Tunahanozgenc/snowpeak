-- up
-- 005_seed_snowpeak.sql
-- Demo seed data for SnowPeak Palandöken.
-- NOT: Ürün fiyatları (400 TL, 650 TL, 300 TL) yalnızca DEMO amaçlıdır, gerçek dükkan fiyatı değildir.
-- Kişisel veri YOKTUR: members, leads_rentals, coupons, push_subscriptions, shop_users boş bırakılmıştır.

insert into public.shops (
  id,
  slug,
  domain,
  name,
  logo_url,
  theme_config,
  features,
  whatsapp_number,
  google_maps_url,
  google_review_url
)
values (
  '11111111-1111-4111-8111-111111111111',
  'snowpeak-palandoken',
  null,
  'SnowPeak Palandöken',
  null,
  '{"bg":"#0F1419","surface":"#1A222B","accent":"#7DD3FC","cta":"#F97316","text":"#E6EDF3","muted":"#8B98A5"}'::jsonb,
  '{"arabic":true,"wizard":true,"coupons":true,"weather":true,"push":true,"show_prices":true}'::jsonb,
  null,
  null,
  null
);

-- Demo ürünler (fiyatlar yalnızca demo içindir)
insert into public.products (id, shop_id, category, title, description, price_daily, is_available, is_featured)
values
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111111',
    'rental',
    '{"tr":"Kayak Seti","en":"Ski Set","ar":"طقم تزلج"}'::jsonb,
    '{"tr":"Kayak, bağlama, ayakkabı ve baton tam takım (demo ürün).","en":"Skis, bindings, boots, and poles full set (demo item).","ar":"زلاجات وأحذية وعصي تزلج كاملة (منتج تجريبي)."}'::jsonb,
    400.00,
    true,
    true
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4111-8111-111111111111',
    'rental',
    '{"tr":"Snowboard Seti","en":"Snowboard Set","ar":"طقم سنوبورد"}'::jsonb,
    '{"tr":"Snowboard tahtası, bağlama ve bot tam takım (demo ürün).","en":"Snowboard, bindings, and boots full set (demo item).","ar":"لوح تزلج مع روابط وأحذية كاملة (منتج تجريبي)."}'::jsonb,
    650.00,
    true,
    true
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    '11111111-1111-4111-8111-111111111111',
    'addon',
    '{"tr":"Kask","en":"Helmet","ar":"خوذة"}'::jsonb,
    '{"tr":"Sertifikalı koruyucu kayak ve snowboard kaskı (demo ürün).","en":"Certified protective ski and snowboard helmet (demo item).","ar":"خوذة حماية معتمدة للتزلج (منتج تجريبي)."}'::jsonb,
    300.00,
    true,
    false
  );

-- Demo beden varyantları
insert into public.product_variants (product_id, shop_id, size_label, stock_count)
values
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111111', '150 cm', 6),
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111111', '160 cm', 10),
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111111', '170 cm', 8),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111111', '145 cm', 5),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111111', '155 cm', 7),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111111', '165 cm', 4),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111111', 'S', 8),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111111', 'M', 12),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111111', 'L', 10);

-- Aktif öğrenci kampanyası (%20)
insert into public.campaigns (id, shop_id, title, discount_percent, is_members_only, is_active, valid_until)
values (
  '33333333-3333-4333-8333-333333333301',
  '11111111-1111-4111-8111-111111111111',
  '{"tr":"Öğrencilere %20 İndirim","en":"20% Student Discount","ar":"خصم 20% للطلاب"}'::jsonb,
  20,
  true,
  true,
  null
);

-- Kaynak tanımları (?ref=)
insert into public.ref_sources (shop_id, ref_code, kind, label)
values
  ('11111111-1111-4111-8111-111111111111', 'polat_otel', 'hotel', 'Polat Otel'),
  ('11111111-1111-4111-8111-111111111111', 'insta_bio', 'instagram', 'Instagram Bio');

-- down:
-- delete from public.shops where slug = 'snowpeak-palandoken';
