# SnowPeak Palandöken — Multi-Tenant Ski Rental & Pro Shop Platform

White-label, multi-tenant alpine equipment rental & pro-shop platform built with **Astro 7 (SSR)**, **Cloudflare Workers**, **Preact Islands**, **Tailwind CSS v4** (logical RTL-safe utilities), and **Supabase** (Postgres + RLS + Storage + Auth).

## Architecture
- **Multi-Language & RTL:** Full localization in Turkish (`tr`), English (`en`), Russian (`ru`), and Arabic (`ar` with `dir="rtl"` and Western digits `0-9`).
- **Storefront Routes (`src/pages/[lang]/`):**
  - `/` — Editorial Swiss Alpine landing page, live Yr.no weather telemetry, interactive quick configurator, FAQ & Hygiene standard, Palandöken location & Instagram strip.
  - `/urunler` — Multipurpose Rental & Pro Shop catalog with live DB variant stock & WhatsApp quick inquiry.
  - `/paket` — 3-step package configurator with live ski/snowboard sizing telemetry, Turnstile protection, and KVKK consent.
  - `/fiyatlar` — Transparent 1–7 day rental pricing matrix + interactive Alpine Sizing Calculator.
  - `/kupon` — Interactive 3D Digital Alpine Ski Pass & instant coupon generator.
  - `/gizlilik` — Localized Privacy & KVKK notice.
- **Shop Owner Command Center (`/admin`):**
  - `noindex, nofollow` protected PWA dashboard for managing Leads (1-click WhatsApp reply), Products & Stock, Campaigns, Coupons, Push Notifications, and Storefront Map Pin + Media Settings (`/admin/ayarlar`).
- **Technical SEO & Security:**
  - Bidirectional `hreflang`, canonical URLs, OpenGraph/Twitter cards, `SportsActivityLocation` & `FAQPage` JSON-LD, `/sitemap.xml`, `/robots.txt`.
  - Strict RLS on all Supabase tables, server-side `/api/*` validation with Zod, Turnstile + rate-limiting, magic-byte upload validation, and HTTP security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, Origin CSRF check).

## Environment Variables
Create a local `.env` file (never commit real secrets):

```env
PUBLIC_SUPABASE_URL=https://your-project.supabase.co
PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
PUBLIC_TURNSTILE_SITE_KEY=your-turnstile-site-key
TURNSTILE_SECRET_KEY=your-turnstile-secret-key
LEAD_TOKEN_SECRET=your-random-hmac-secret
```

## Local Development & Verification
```bash
npm install
npm run dev
```

Run checks and unit tests:
```bash
npx astro check
npx tsc --noEmit
npm run build
node --test tests/unit/*.test.ts
```
