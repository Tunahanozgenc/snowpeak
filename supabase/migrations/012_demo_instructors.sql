-- up
-- 012_demo_instructors.sql:
-- Seeds 3 realistic, 100% owner-editable demo instructors for SnowPeak Palandöken
-- linked to /images/instructors/instructor-{1,2,3}.jpg with full TR/EN/RU/AR bios.
-- Leaves personal phone/whatsapp NULL so links safely use the shop's own WhatsApp.

INSERT INTO public.shop_instructors (
  shop_id,
  full_name,
  slug,
  photo_url,
  discipline,
  certification,
  experience_years,
  languages,
  bio_tr,
  bio_en,
  bio_ru,
  bio_ar,
  hourly_rate_try,
  phone,
  whatsapp,
  instagram,
  is_active,
  sort_order
)
SELECT
  s.id,
  v.full_name,
  v.slug,
  v.photo_url,
  v.discipline,
  v.certification,
  v.experience_years,
  v.languages,
  v.bio_tr,
  v.bio_en,
  v.bio_ru,
  v.bio_ar,
  v.hourly_rate_try,
  NULL,
  NULL,
  NULL,
  true,
  v.sort_order
FROM public.shops s
CROSS JOIN (
  VALUES
    (
      'Emre Karahan',
      'emre-karahan',
      '/images/instructors/instructor-1.jpg',
      'ski',
      'TDF 3. Kademe Kayak Eğitmeni',
      11,
      ARRAY['TR', 'EN', 'RU']::text[],
      'Ejder 3200 dik hatlarında teknik carving, hız kontrolü ve paralel dönüş mekaniği üzerine birebir ileri seviye eğitim.',
      'Private technical carving, speed control, and parallel turn mechanics on steep Ejder 3200 alpine runs.',
      'Индивидуальное обучение техническому карвингу, контролю скорости и параллельным поворотам на крутых склонах Эдждер 3200.',
      'تدريب فردي احترافي على تقنيات التزلج المتعرج والتحكم بالسرعة على منحدرات إيجدر 3200.',
      2400.00,
      1
    ),
    (
      'Kerem Albayrak',
      'kerem-albayrak',
      '/images/instructors/instructor-2.jpg',
      'snowboard',
      'TDF 2. Kademe Snowboard & Freeride',
      8,
      ARRAY['TR', 'EN', 'RU']::text[],
      'Temel kenar değişiminden Palandöken toz kar hatlarında güvenli freeride ve switch iniş tekniklerine kadar adım adım koçluk.',
      'Step-by-step snowboard coaching from clean edge-to-edge transitions to safe Palandöken powder freeride lines.',
      'Пошаговый коучинг по сноуборду: от уверенной перекантовки до безопасного фрирайда по пухляку Паландёкена.',
      'تدريب متدرج على السنوبورد من أساسيات التوازن وتبديل الحواف حتى التزلج الحر في الثلوج العميقة.',
      2200.00,
      2
    ),
    (
      'Selin Demirci',
      'selin-demirci',
      '/images/instructors/instructor-3.jpg',
      'kids',
      'TDF 2. Kademe Çocuk & Başlangıç',
      7,
      ARRAY['TR', 'EN', 'RU']::text[],
      '4–12 yaş çocuklar ve ilk kez kayağa başlayan yetişkinler için sabırlı, güvenli ve oyun odaklı başlangıç eğitimi.',
      'Patient, safety-first beginner and kids (ages 4–12) ski progression designed to build instant slope confidence.',
      'Терпеливое и безопасное обучение для детей (4–12 лет) и взрослых новичков с первых шагов на склоне.',
      'تدريب صبور وآمن للأطفال (4–12 سنة) والمبتدئين لبناء الثقة من اللحظة الأولى على الثلج.',
      2000.00,
      3
    )
) AS v(
  full_name,
  slug,
  photo_url,
  discipline,
  certification,
  experience_years,
  languages,
  bio_tr,
  bio_en,
  bio_ru,
  bio_ar,
  hourly_rate_try,
  sort_order
)
WHERE s.slug = 'snowpeak-palandoken'
ON CONFLICT (shop_id, slug) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  photo_url = EXCLUDED.photo_url,
  discipline = EXCLUDED.discipline,
  certification = EXCLUDED.certification,
  experience_years = EXCLUDED.experience_years,
  languages = EXCLUDED.languages,
  bio_tr = EXCLUDED.bio_tr,
  bio_en = EXCLUDED.bio_en,
  bio_ru = EXCLUDED.bio_ru,
  bio_ar = EXCLUDED.bio_ar,
  hourly_rate_try = EXCLUDED.hourly_rate_try,
  is_active = true,
  sort_order = EXCLUDED.sort_order;

-- down:
-- DELETE FROM public.shop_instructors WHERE slug IN ('emre-karahan', 'kerem-albayrak', 'selin-demirci');
