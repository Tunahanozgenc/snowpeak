# SnowPeak Palandöken: Proje Kuralları

## Ürün
White-label, multi-tenant kayak ekipmanı kiralama vitrini ve patron paneli. Tek kod tabanı. Her dükkan kendi domaini ve `shop_id` ile izole. Demo dükkanı: "SnowPeak Palandöken" (seed verisi).

## Teknoloji (bu listenin dışına çıkma, yeni bağımlılık eklemeden önce sor)
- Astro (SSR), Cloudflare adaptörü
- Preact: sadece etkileşimli adalar (sihirbaz, admin). Tam React kullanma
- Tailwind CSS: SADECE logical sınıflar (`ms-`, `me-`, `ps-`, `pe-`, `text-start`, `text-end`). YASAK: `ml-`, `mr-`, `pl-`, `pr-`, `text-left`, `text-right`
- Animasyon: saf CSS + en fazla ~1 KB vanilla JS. Motion / Framer Motion YOK
- Backend: Supabase (Postgres, Auth, Storage). Sunucu mantığı Astro API route'larında
- Hava durumu: Yr.no, sunucuda 30 dk cache, uygun User-Agent ile
- Font: kendi sunucumuzdan, subset'li (Latin + Arapça). Google Fonts YOK
- Dil: TypeScript (strict). Doğrulama: `zod`

## Güvenlik (pazarlık konusu değil)
1. Her tabloda RLS açık. RLS olmadan tablo oluşturulmaz.
2. Anonim rol YAZMA yetkisi almaz. Tüm yazmalar `/api` route'larından geçer.
3. `/api` route'ları Turnstile token'ını SUNUCUDA doğrular, `zod` ile girdiyi doğrular, rate limit uygular.
4. `service_role` anahtarı asla istemci koduna, `PUBLIC_` değişkenine veya bundle'a girmez.
5. `members`, `leads_rentals`, `push_subscriptions`, `coupons` anonim olarak OKUNAMAZ.
6. Her dükkan tablosunda `shop_id` var ve indekslenmiş. Her sorgu shop'a göre filtrelenir.
7. Feature flag'ler sunucuda zorlanır. Sadece butonu gizlemek yetmez.
8. Fiyat tutarı sunucuda yeniden hesaplanır, istemciye güvenilmez.
9. `/admin`: `noindex` meta, `X-Robots-Tag` header ve `robots.txt` engeli. Giriş olmadan veri dönmez.
10. Bilinmeyen hostname → 404.
11. `jsonb` içerikleri render edilirken temizlenir (XSS).
12. Log'a kişisel veri (ad, telefon, boy/kilo) yazılmaz.

## KVKK
- T.C. Kimlik No ASLA istenmez, saklanmaz.
- Formda yalnızca ad, telefon ve KVKK aydınlatma onayı. Pazarlama izni ayrı kutu.
- Dükkanlar arası veri birleştirilmez. Sadece anonim toplu istatistik.

## Dil ve RTL
- Arapça: `<html lang="ar" dir="rtl">`
- Ok ikonları RTL'de aynalanır
- Sayı ve tarih biçimi locale'e göre

## Tasarım
- Tema: Alpine Dark (koyu antrasit + buz mavisi vurgu + turuncu aksiyon)
- Renkler CSS değişkeni (`--color-*`). Shop `theme_config`'ten gelir, bileşende sabit renk yazılmaz
- Tasarım kaynağı: Stitch çıktıları. Stitch'ten gelen kod birebir kopyalanmaz, token'lara ve bileşenlere çevrilir

## Çalışma kuralları
- Her değişiklikten önce kısa plan yaz. Onay almadan dosya silme veya şema değişikliği yapma.
- Migration'lar sıralı (`001_`, `002_` ...) ve geri alınabilir olsun.
- Her fazın sonunda test çalıştır, sonucu raporla. Test yazılmadan faz kapanmaz.
- Hedef: testler yeşil, RLS testleri kırmızı değil, Lighthouse mobil 90+.
- Rakip sitelerinin metni, görseli veya kodu kullanılmaz.
- Gizli anahtar isteyen bir adım olursa değeri sohbete yazmadan `.env` dosyasına koymamı iste.

## Klasör yapısı
- `src/pages/[lang]/` — vitrin sayfaları
- `src/pages/api/` — sunucu route'ları (tek yazma kapısı)
- `src/pages/admin/` — patron paneli (noindex)
- `src/components/` — statik Astro bileşenleri
- `src/islands/` — Preact adaları (wizard, admin)
- `src/lib/` — `tenant.ts`, `supabase.ts`, `turnstile.ts`, `flags.ts`, `i18n.ts`
- `src/styles/` — `tokens.css`, `base.css`
- `supabase/migrations/` — sıralı SQL
- `supabase/seed/` — SnowPeak Palandöken seed
- `tests/` — `rls/`, `e2e/`, `unit/`
