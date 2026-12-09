-- up
-- 013_instructor_anon_demo.sql:
-- 1) Enriches existing SnowPeak Palandöken demo instructors with official Instagram handle
--    while keeping personal phone/whatsapp NULL (auto-inheriting shop main desk).
-- 2) Seeds a 4th active demo instructor (Burak Yılmaz) with photo_url = NULL
--    to demonstrate the luxury Anonymous Alpine Instructor Avatar fallback.

UPDATE public.shop_instructors si
SET instagram = COALESCE(NULLIF(si.instagram, ''), 'snowpeakpalandoken')
FROM public.shops s
WHERE si.shop_id = s.id
  AND s.slug = 'snowpeak-palandoken'
  AND si.slug IN ('emre-karahan', 'kerem-albayrak', 'selin-demirci');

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
  'Burak Yılmaz',
  'burak-yilmaz',
  NULL,
  'both',
  'TDF 2. Kademe Freeride & Kayak/Snowboard',
  9,
  ARRAY['TR', 'EN']::text[],
  'Palandöken yüksek irtifa toz kar hatlarında güvenli freeride teknikleri, kayak ve snowboard geçiş koçluğu.',
  'High-altitude Palandöken powder freeride techniques and dual ski/snowboard progression coaching.',
  'Фрирайд на высокогорных трассах Паландёкена и комбинированное обучение на лыжах и сноуборде.',
  'تدريب التزلج الحر على الثلوج العميقة وتطوير مهارات التزلج والسنوبورد في مرتفعات بالاندوكن.',
  2300.00,
  NULL,
  NULL,
  'snowpeakpalandoken',
  true,
  4
FROM public.shops s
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
  phone = EXCLUDED.phone,
  whatsapp = EXCLUDED.whatsapp,
  instagram = EXCLUDED.instagram,
  is_active = true,
  sort_order = EXCLUDED.sort_order;

-- down:
-- DELETE FROM public.shop_instructors WHERE slug = 'burak-yilmaz';
