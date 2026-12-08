-- up
-- 008_pro_catalog_and_slopes.sql:
-- Expands SnowPeak Palandöken catalog to 14 realistic market-accurate products with full TR/EN/RU/AR localization,
-- authentic alpine size variants, RU campaign copy, and default live piste statuses in shops.theme_config.
-- 100% idempotent & safe to re-run.

-- 1. Enrich existing 3 demo products with full TR/EN/RU/AR titles, descriptions & editorial photos
UPDATE public.products
SET
  title = '{"tr":"Salomon S/Max 10 — Performans Carving Set","en":"Salomon S/Max 10 — Performance Carving Set","ru":"Salomon S/Max 10 — Карвинг-комплект","ar":"Salomon S/Max 10 — طقم تزلج أداء عالي"}'::jsonb,
  description = '{"tr":"Titanyum çekirdek kayak, Flex 90–105 ozonlu bot ve karbon baton.","en":"Titanium-core skis, Flex 90–105 ozone-dried boots, and carbon poles.","ru":"Лыжи с титаналом, ботинки Flex 90–105 после озоновой сушки и карбоновые палки.","ar":"زلاجات تيتانيوم مع أحذية معقمة بالأوزون وعصي كربون."}'::jsonb,
  price_daily = 1300.00,
  images = ARRAY['/images/editorial/gear-skis.jpg']
WHERE id = '22222222-2222-4222-8222-222222222201';

UPDATE public.products
SET
  title = '{"tr":"Burton Custom Camber — Snowboard Seti","en":"Burton Custom Camber — Snowboard Set","ru":"Burton Custom Camber — Сноуборд-комплект","ar":"Burton Custom Camber — طقم سنوبورد"}'::jsonb,
  description = '{"tr":"44 EU+ için Wide seçeneği, Boa çift kilit bot ve alpin bağlama.","en":"Wide deck option for EU 44+, dual-zone Boa boots, and bindings.","ru":"Доступен Wide для EU 44+, ботинки с двойной затяжкой Boa и крепления.","ar":"لوح مع خيار Wide لمقاس 44+ وأحذية Boa مزدوجة القفل."}'::jsonb,
  price_daily = 1350.00,
  images = ARRAY['/images/editorial/gear-snowboard.jpg']
WHERE id = '22222222-2222-4222-8222-222222222202';

UPDATE public.products
SET
  title = '{"tr":"Smith Vantage MIPS — Koruyucu Kask","en":"Smith Vantage MIPS — Alpine Helmet","ru":"Smith Vantage MIPS — Горнолыжный шлем","ar":"Smith Vantage MIPS — خوذة حماية"}'::jsonb,
  description = '{"tr":"Çok yönlü darbe korumalı, ayarlanabilir havalandırmalı kask.","en":"Multi-directional MIPS impact protection with adjustable climate vents.","ru":"Шлем с системой защиты мозга MIPS и регулируемой вентиляцией.","ar":"خوذة مزودة بتقنية MIPS للحماية مع تهوية قابلة للتعديل."}'::jsonb,
  price_daily = 220.00,
  images = ARRAY['/images/editorial/gear-helmet-goggles.jpg']
WHERE id = '22222222-2222-4222-8222-222222222203';

-- 2. Insert 11 additional Palandöken rental, addon & pro-shop sale items (total = 14 products)
INSERT INTO public.products (id, shop_id, category, title, description, price_daily, is_available, images, is_featured)
SELECT
  v.id::uuid,
  s.id,
  v.category,
  v.title,
  v.description,
  v.price_daily,
  true,
  v.images,
  v.is_featured
FROM public.shops s
CROSS JOIN (
  VALUES
    (
      '22222222-2222-4222-8222-222222222204',
      'rental',
      '{"tr":"Rossignol Experience 82 — Ekonomi Kayak Seti","en":"Rossignol Experience 82 — Economy Ski Set","ru":"Rossignol Experience 82 — Лыжи Эконом","ar":"Rossignol Experience 82 — طقم اقتصادي"}'::jsonb,
      '{"tr":"Başlangıç ve orta seviye pistler için dengeli Flex 60–80 set.","en":"Forgiving Flex 60–80 setup tuned for beginner and intermediate runs.","ru":"Управляемый комплект с жёсткостью Flex 60–80 для комфортного прогресса.","ar":"طقم متوازن للمبتدئين والمتوسطين مع مرونة 60–80."}'::jsonb,
      900.00,
      ARRAY['/images/editorial/gear-skis.jpg'],
      false
    ),
    (
      '22222222-2222-4222-8222-222222222205',
      'rental',
      '{"tr":"Head Supershape e-Speed — Pro VIP Kayak","en":"Head Supershape e-Speed — Pro VIP Ski","ru":"Head Supershape e-Speed — VIP лыжи","ar":"Head Supershape e-Speed — تزلج احترافي VIP"}'::jsonb,
      '{"tr":"Ejder 3.176m yarış geometrisi, Flex 110–130 bot ve günlük sıcak wax.","en":"Ejder 3,176m race geometry, Flex 110–130 boots, daily hot wax.","ru":"Геометрия Кубка мира, ботинки Flex 110–130 и ежедневный горячий парафин.","ar":"هندسة سباقات قمة إيجدر مع أحذية 110–130 وتشميع يومي."}'::jsonb,
      1750.00,
      ARRAY['/images/editorial/action-carving.jpg'],
      true
    ),
    (
      '22222222-2222-4222-8222-222222222206',
      'rental',
      '{"tr":"Atomic Bent 100 — Freeride Toz Kar Kayağı","en":"Atomic Bent 100 — Freeride Powder Ski","ru":"Atomic Bent 100 — Фрирайд лыжи","ar":"Atomic Bent 100 — تزلج حر للثلوج العميقة"}'::jsonb,
      '{"tr":"Palandöken derin toz kar hatları için 100mm bel genişliği.","en":"100mm waist built for Palandöken off-piste and fresh powder bowls.","ru":"Талия 100 мм для глубокого снега и внетрассового катания на Паландёкене.","ar":"عرض 100 ملم مصمم للثلوج العميقة خارج المسارات."}'::jsonb,
      1650.00,
      ARRAY['/images/editorial/story-powder.jpg'],
      false
    ),
    (
      '22222222-2222-4222-8222-222222222207',
      'rental',
      '{"tr":"Junior Pro — Çocuk Kayak & Kask Seti","en":"Junior Pro — Kids Ski & Helmet Set","ru":"Junior Pro — Детский комплект с шлемом","ar":"Junior Pro — طقم أطفال مع خوذة"}'::jsonb,
      '{"tr":"80–130 cm hafif çocuk kayağı, 26–37 EU bot ve XS kask dahil.","en":"Lightweight 80–130 cm skis, EU 26–37 boots, and XS helmet included.","ru":"Лёгкие лыжи 80–130 см, ботинки EU 26–37 и защитный шлем XS в комплекте.","ar":"زلاجات خفيفة 80–130 سم مع أحذية وخوذة للأطفال."}'::jsonb,
      650.00,
      ARRAY['/images/editorial/gear-boots.jpg'],
      false
    ),
    (
      '22222222-2222-4222-8222-222222222208',
      'rental',
      '{"tr":"Salomon S/Pro 110 — Termal Kayak Botu","en":"Salomon S/Pro 110 — Thermal Ski Boots","ru":"Salomon S/Pro 110 — Ботинки для лыж","ar":"Salomon S/Pro 110 — أحذية تزلج حرارية"}'::jsonb,
      '{"tr":"45°C ozon kurutmalı, Mondopoint hassas uyumlu termal iç bot.","en":"45°C ozone-sanitized custom thermal liner matched to your Mondopoint.","ru":"Термоформуемый внутренник с озоновой сушкой при 45°C и точным Mondopoint.","ar":"أحذية حرارية معقمة بالأوزون 45°C ومقاسات دقيقة."}'::jsonb,
      450.00,
      ARRAY['/images/editorial/gear-boots.jpg'],
      false
    ),
    (
      '22222222-2222-4222-8222-222222222209',
      'rental',
      '{"tr":"Burton Ruler Boa — Snowboard Botu","en":"Burton Ruler Boa — Snowboard Boots","ru":"Burton Ruler Boa — Ботинки для борда","ar":"Burton Ruler Boa — أحذية سنوبورد Boa"}'::jsonb,
      '{"tr":"Tek dokunuşla sıkılan çift Boa kilit sistemi ve sıcak yalıtım.","en":"Dual-zone Boa micro-adjust dial with cold-weather liner insulation.","ru":"Двойная система быстрой шнуровки Boa и усиленное утепление.","ar":"نظام إغلاق Boa مزدوج وعزل حراري فائق."}'::jsonb,
      480.00,
      ARRAY['/images/editorial/gear-snowboard.jpg'],
      false
    ),
    (
      '22222222-2222-4222-8222-222222222210',
      'addon',
      '{"tr":"Oakley Flight Deck — OTG Kar Gözlüğü","en":"Oakley Flight Deck — OTG Snow Goggles","ru":"Oakley Flight Deck — Маска для склона","ar":"Oakley Flight Deck — نظارة ثلج OTG"}'::jsonb,
      '{"tr":"Numaralı gözlük üstü uyumlu, S1/S2 sis ve S3 güneş lensi.","en":"Over-the-glasses compatible frame with S1/S2 fog and S3 sun optics.","ru":"Совместима с обычными очками, антифог-линзы S1/S2 и S3.","ar":"متوافقة فوق النظارات الطبية بعدسات مضادة للضباب."}'::jsonb,
      200.00,
      ARRAY['/images/editorial/gear-helmet-goggles.jpg'],
      false
    ),
    (
      '22222222-2222-4222-8222-222222222211',
      'rental',
      '{"tr":"20K Gore-Shell — Mont & Pantolon Takımı","en":"20K Gore-Shell — Jacket & Bib Set","ru":"20K Gore-Shell — Куртка и брюки","ar":"20K Gore-Shell — سترة وبنطال مقاوم للماء"}'::jsonb,
      '{"tr":"20.000mm su geçirmez membran, rüzgar kesici ve nefes alabilir doku.","en":"20,000mm waterproof alpine shell built for sub-zero ridge winds.","ru":"Мембрана 20 000 мм для защиты от ветра и мокрого снега.","ar":"غشاء مقاوم للماء 20,000 ملم مضاد لرياح القمة."}'::jsonb,
      550.00,
      ARRAY['/images/editorial/gear-outerwear.jpg'],
      false
    ),
    (
      '22222222-2222-4222-8222-222222222212',
      'addon',
      '{"tr":"İnfrared Sıcak Wax & Çelik Bakım Atölyesi","en":"Infrared Hot Wax & Edge Tuning Service","ru":"Сервис: горячий парафин и канты","ar":"خدمة الشمع الحراري وصقل الحواف"}'::jsonb,
      '{"tr":"Kendi ekipmanınız için 20 dakikada seramik 88° kenar ve grafen wax.","en":"20-minute ceramic 88° edge bevel and cold-temp graphene hot wax.","ru":"Заточка кантов 88° и нанесение холодного парафина за 20 минут.","ar":"صقل حواف 88° وتشميع حراري خلال 20 دقيقة."}'::jsonb,
      650.00,
      ARRAY['/images/editorial/lounge-atelier.jpg'],
      false
    ),
    (
      '22222222-2222-4222-8222-222222222213',
      'sale',
      '{"tr":"Reusch GTX Termal — Su Geçirmez Eldiven","en":"Reusch GTX Thermal — Waterproof Gloves","ru":"Reusch GTX — Тёплые горнолыжные перчатки","ar":"Reusch GTX — قفازات تزلج حرارية"}'::jsonb,
      '{"tr":"Satılık sıfır ürün: PrimaLoft yalıtımlı su geçirmez kış eldiveni.","en":"Brand-new pro-shop item: PrimaLoft insulated waterproof winter gloves.","ru":"Новый товар магазина: водонепроницаемые перчатки с утеплителем PrimaLoft.","ar":"منتج جديد للبيع: قفازات شتوية مقاومة للماء بعزل حراري."}'::jsonb,
      1450.00,
      ARRAY['/images/editorial/gear-outerwear.jpg'],
      false
    ),
    (
      '22222222-2222-4222-8222-222222222214',
      'sale',
      '{"tr":"Falke SK4 Merino — Teknik Kayak Çorabı","en":"Falke SK4 Merino — Technical Ski Socks","ru":"Falke SK4 Merino — Термоноски для лыж","ar":"Falke SK4 Merino — جوارب تزلج صوف ميرينو"}'::jsonb,
      '{"tr":"Satılık sıfır ürün: Merinos yünü ve kaval kemiği destekli ince örgü.","en":"Brand-new pro-shop item: Merino wool compression fit with shin padding.","ru":"Новый товар магазина: тонкие шерстяные носки с защитой голени.","ar":"منتج جديد للبيع: جوارب صوف ميرينو مبطنة."}'::jsonb,
      690.00,
      ARRAY['/images/editorial/lounge-atelier.jpg'],
      false
    )
) AS v(id, category, title, description, price_daily, images, is_featured)
WHERE s.slug = 'snowpeak-palandoken'
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  price_daily = EXCLUDED.price_daily,
  images = EXCLUDED.images,
  is_available = true;

-- 3. Realistic size variants for all new products
INSERT INTO public.product_variants (product_id, shop_id, size_label, stock_count)
SELECT v.product_id::uuid, s.id, v.size_label, v.stock_count
FROM public.shops s
CROSS JOIN (
  VALUES
    ('22222222-2222-4222-8222-222222222204', '150 cm', 7),
    ('22222222-2222-4222-8222-222222222204', '160 cm', 10),
    ('22222222-2222-4222-8222-222222222204', '170 cm', 8),
    ('22222222-2222-4222-8222-222222222205', '163 cm', 4),
    ('22222222-2222-4222-8222-222222222205', '170 cm', 5),
    ('22222222-2222-4222-8222-222222222205', '177 cm', 3),
    ('22222222-2222-4222-8222-222222222206', '172 cm', 4),
    ('22222222-2222-4222-8222-222222222206', '180 cm', 4),
    ('22222222-2222-4222-8222-222222222207', '100 cm', 6),
    ('22222222-2222-4222-8222-222222222207', '120 cm', 8),
    ('22222222-2222-4222-8222-222222222208', '40 EU / 25.5 MP', 6),
    ('22222222-2222-4222-8222-222222222208', '42 EU / 27.0 MP', 9),
    ('22222222-2222-4222-8222-222222222208', '44 EU / 28.5 MP', 5),
    ('22222222-2222-4222-8222-222222222209', '41 EU / 26.0 MP', 6),
    ('22222222-2222-4222-8222-222222222209', '43 EU / 28.0 MP', 7),
    ('22222222-2222-4222-8222-222222222210', 'Standard Fit', 14),
    ('22222222-2222-4222-8222-222222222211', 'M (48-50)', 8),
    ('22222222-2222-4222-8222-222222222211', 'L (52-54)', 8),
    ('22222222-2222-4222-8222-222222222212', '20 min Express', 20),
    ('22222222-2222-4222-8222-222222222213', 'M / L', 12),
    ('22222222-2222-4222-8222-222222222214', '39–42 EU', 18),
    ('22222222-2222-4222-8222-222222222214', '43–46 EU', 15)
) AS v(product_id, size_label, stock_count)
WHERE s.slug = 'snowpeak-palandoken'
ON CONFLICT (product_id, size_label) DO NOTHING;

-- 4. Update active student campaign to include complete RU translation
UPDATE public.campaigns
SET title = '{"tr":"Öğrencilere %20 İndirim","en":"20% Student Discount","ru":"Скидка 20% студентам","ar":"خصم 20% للطلاب"}'::jsonb
WHERE id = '33333333-3333-4333-8333-333333333301';

-- 5. Seed default pisteStatuses inside theme_config if not already present
UPDATE public.shops
SET theme_config = jsonb_set(
  COALESCE(theme_config, '{}'::jsonb),
  '{pisteStatuses}',
  COALESCE(
    theme_config->'pisteStatuses',
    '{"ejder-3200":"open","gondol":"open","vadi-pisti":"open","gece-kayagi":"night","baslangic-pisti":"open"}'::jsonb
  ),
  true
)
WHERE slug = 'snowpeak-palandoken';

-- down:
-- DELETE FROM public.products WHERE id IN (
--   '22222222-2222-4222-8222-222222222204','22222222-2222-4222-8222-222222222205',
--   '22222222-2222-4222-8222-222222222206','22222222-2222-4222-8222-222222222207',
--   '22222222-2222-4222-8222-222222222208','22222222-2222-4222-8222-222222222209',
--   '22222222-2222-4222-8222-222222222210','22222222-2222-4222-8222-222222222211',
--   '22222222-2222-4222-8222-222222222212','22222222-2222-4222-8222-222222222213',
--   '22222222-2222-4222-8222-222222222214'
-- );
