# SnowPeak Palandöken

Multi-tenant alpine ski rental & pro-shop platform built with **Astro 7 (SSR)**, **Cloudflare Workers**, **Three.js WebGL**, **Preact Islands**, **Tailwind CSS v4** (logical RTL-safe utilities), and **Supabase**.

**Live Demo:** [snowpeak.ozgenctunahan.workers.dev/tr/](https://snowpeak.ozgenctunahan.workers.dev/tr/)

---

## Key Highlights

- **Interactive Three.js 3D Alpine Stage (`AlpineThreeStage.tsx`):** Procedural Palandöken mountain ridge wireframe with a glowing `3,176m` summit beacon, 420 drifting 3D powder snow particles, mouse parallax, `3D Terrain / Snowfall` mode switcher, and real-time sync with the **Day Summit / Night Skiing** toggle.
- **4-Language Localization & RTL:** Full Turkish (`tr`), English (`en`), Russian (`ru`), and Arabic (`ar` with `dir="rtl"` and logical CSS utilities).
- **Alpine Fitting Studio & Piste Matcher:** Height/weight/skill equipment sizing calculator, interactive X-Ray equipment hotspots, live Yr.no mountain weather telemetry, and airport-style piste & lift status board.
- **Storefront Routes (`src/pages/[lang]/`):**
  - `/` — Editorial alpine landing page with 3D WebGL stage, scrollytelling descent beats, and live weather
  - `/urunler` — Rental & pro-shop catalog with variant stock visibility
  - `/paket` — 3-step package configurator with sizing telemetry and Turnstile protection
  - `/fiyatlar` — 1–7 day rental pricing matrix & sizing guide
  - `/kupon` — Interactive 3D Digital Alpine Pass & coupon view
  - `/egitmenler` — Certified instructor directory
- **Shop Owner Command Center (`/admin`):** `noindex, nofollow` PWA dashboard for leads, inventory, campaigns, coupons, push notifications, and storefront settings.
- **Security & SEO:** Supabase RLS policies, Zod-validated `/api/*` endpoints, Turnstile bot protection, magic-byte upload checks, Origin CSRF guards, bidirectional `hreflang`, and `SportsActivityLocation` / `FAQPage` JSON-LD.

## Tech Stack

- **Framework:** Astro 7 (SSR on Cloudflare Workers)
- **3D Graphics:** Three.js (client-only Preact island, `prefers-reduced-motion` compliant)
- **UI & Islands:** Preact 11 + Tailwind CSS v4
- **Backend & Data:** Supabase (PostgreSQL, RLS, Storage, Auth)
- **Validation:** Zod 4 + TypeScript

## Local Setup

```bash
npm install
cp .env.example .env
# Populate Supabase & Turnstile keys locally (never commit .env)
npm run dev
```

### Build & Type Check

```bash
npx astro check
npm run build
```

## Security Note

All secrets live in `.env` (gitignored) or Cloudflare Workers environment secrets. The repository only contains `.env.example`.
