# SnowPeak Palandöken — Mimari Dokümantasyonu

> Referanslar: `AGENTS.md`, `.antigravity/skills/archify/archify/SKILL.md`, `design/tokens.json`.

## 1. Sistem Genel Bakışı

SnowPeak Palandöken; kayak ekipmanı kiralama işletmeleri için **tek kod tabanlı, multi-tenant, white-label** bir web vitrini ve mobil PWA patron panelidir. Tüm dükkanlar `shop_id` ve kendi domainleri üzerinden izole edilir.

```mermaid
flowchart LR
  IG["Instagram Bio / Otel QR (?ref=polat_otel)"] --> EDGE["Cloudflare Workers + Astro SSR"]
  EDGE -->|"Host -> Tenant"| TENANT["tenant.ts (Bilinmeyen Host -> 404)"]
  TENANT --> SF["Vitrin (/tr, /en, /ar RTL)"]
  SF -->|"Cookie: ref_source"| WIZ["3 Adımlı Paket Sihirbazı (Preact)"]
  WIZ -->|"Turnstile + Zod + Rate Limit"| API["/api/* (Tek Yazma Kapısı)"]
  API -->|"service_role (Sunucu İçi)"| DB[("Supabase Postgres\n12 Tablo + FORCE RLS")]
  API -->|"Hazır Mesaj"| WA["WhatsApp (wa.me)"]
  DB -->|"Auth + is_shop_member()"| ADMIN["Patron Paneli PWA (/admin, noindex)"]
```

## 2. Veritabanı ve Güvenlik Sınırları (RLS)

Tüm tablolar `public` şemasında `ENABLE ROW LEVEL SECURITY` ve `FORCE ROW LEVEL SECURITY` ile korunur; `REVOKE ALL` + hedefli `GRANT` ile iki katmanlı erişim denetimi uygulanır.

| Katman / Nesne | Anon | Authenticated | Service Role |
| --- | --- | --- | --- |
| `shops_public` (VIEW) | `SELECT` (8 güvenli kolon) | `SELECT` (8 güvenli kolon) | Bypass |
| `shops` | Yok | `SELECT` (`is_shop_member`), `UPDATE` (`owner`) | Bypass |
| `shop_users` | Yok | `SELECT` (`user_id = auth.uid()`) | Yönetir |
| `products`, `product_variants` | `SELECT` (`is_available = true`) | `SELECT` + `owner`/`staff` yazma | Bypass |
| `campaigns` | `SELECT` (`is_active = true`) | `SELECT` + `owner` yazma | Bypass |
| `members`, `coupons`, `coupon_redemptions`, `ref_visits` | Yok | `SELECT` (`is_shop_member`) | Yazar (`/api/*`) |
| `ref_sources` | Yok | `SELECT` + `owner` yazma | Bypass |
| `leads_rentals` | Yok (INSERT dahil kapalı) | `SELECT` (`is_shop_member`), `UPDATE (status, contacted_at, updated_at)` | Yazar (`/api/leads`) |
| `push_subscriptions` | Yok | Yok | Yazar/Okur (`/api/*`) |

### KVKK ve Gizlilik Kuralları
- **T.C. Kimlik No** hiçbir formda veya tabloda istenmez ve saklanmaz.
- Üyelik/talep formlarında yalnızca ad, telefon, KVKK aydınlatma onayı ve ayrı pazarlama izni kutusu bulunur.
- Loglara kişisel veri (ad, telefon, boy/kilo/ayak numarası) yazılmaz.
- Fiyat tutarı istemciden alınmaz; `/api/leads` içinde sunucuda yeniden hesaplanır.

## 3. Tasarım Sistemi ve RTL Mimarisi
- **Tema:** Alpine Dark (`#0F1419` zemin, `#1A222B` kart yüzeyi, `#7DD3FC` buz mavisi vurgu, `#F97316` turuncu CTA üzerinde `#0F1419` metin).
- **Token Kaynağı:** [design/tokens.json](file:///c:/Users/ozgen/snowpeak/design/tokens.json) → `src/styles/tokens.css` CSS değişkenleri (`--color-*`) ve dükkan bazlı `theme_config`.
- **RTL & Tailwind Kuralı:** Arapça sürüm `<html lang="ar" dir="rtl">` ile çalışır. Yalnızca logical Tailwind sınıfları (`ms-`, `me-`, `ps-`, `pe-`, `text-start`, `text-end`) kullanılır; fiziksel yön sınıfları [tests/unit/logical-classes.test.ts](file:///c:/Users/ozgen/snowpeak/tests/unit/logical-classes.test.ts) ile yasaklanmıştır.
