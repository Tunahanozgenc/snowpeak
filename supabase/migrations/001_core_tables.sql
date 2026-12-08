-- up
-- 001_core_tables.sql
-- Multi-tenant SnowPeak core tables (all shop-scoped tables carry shop_id).

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  domain text unique,
  name text not null,
  logo_url text,
  theme_config jsonb not null default '{}'::jsonb,
  features jsonb not null default '{"arabic":false,"wizard":true,"coupons":false,"weather":false,"push":false,"show_prices":true}'::jsonb,
  whatsapp_number text,
  google_maps_url text,
  google_review_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.shop_users (
  shop_id uuid not null references public.shops(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  created_at timestamptz not null default now(),
  primary key (shop_id, user_id)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  category text not null check (category in ('rental', 'sale', 'addon')),
  title jsonb not null,
  description jsonb,
  price_daily numeric(10, 2) not null check (price_daily >= 0),
  is_available boolean not null default true,
  images text[] not null default '{}',
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  size_label text not null,
  stock_count integer not null default 0 check (stock_count >= 0),
  unique (product_id, size_label)
);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  title jsonb not null,
  discount_percent integer not null check (discount_percent between 0 and 100),
  is_members_only boolean not null default false,
  is_active boolean not null default false,
  valid_until timestamptz
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  full_name text not null,
  phone text not null,
  is_student boolean not null default false,
  marketing_consent boolean not null default false,
  kvkk_consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (shop_id, phone)
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  member_id uuid references public.members(id) on delete set null,
  code text not null,
  discount_percent integer not null check (discount_percent between 0 and 100),
  status text not null default 'active' check (status in ('active', 'used', 'expired')),
  valid_until timestamptz,
  created_at timestamptz not null default now(),
  unique (shop_id, code)
);

create table public.leads_rentals (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  member_id uuid references public.members(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  selected_items jsonb not null default '[]'::jsonb,
  days integer not null check (days between 1 and 60),
  estimated_total numeric(10, 2) not null check (estimated_total >= 0),
  measurements jsonb,
  ref_source text,
  status text not null default 'pending' check (status in ('pending', 'contacted', 'active', 'returned', 'cancelled')),
  contacted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  coupon_id uuid not null references public.coupons(id) on delete cascade,
  used_at timestamptz not null default now(),
  lead_id uuid references public.leads_rentals(id) on delete set null
);

create table public.ref_sources (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  ref_code text not null,
  kind text not null check (kind in ('hotel', 'instagram', 'other')),
  label text,
  created_at timestamptz not null default now(),
  unique (shop_id, ref_code)
);

create table public.ref_visits (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  ref_code text not null,
  created_at timestamptz not null default now()
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  member_id uuid references public.members(id) on delete set null,
  endpoint text unique not null,
  p256dh text not null,
  auth text not null,
  device_type text not null check (device_type in ('ios', 'android', 'desktop')),
  created_at timestamptz not null default now()
);

-- down:
-- drop table if exists public.push_subscriptions;
-- drop table if exists public.ref_visits;
-- drop table if exists public.ref_sources;
-- drop table if exists public.coupon_redemptions;
-- drop table if exists public.leads_rentals;
-- drop table if exists public.coupons;
-- drop table if exists public.members;
-- drop table if exists public.campaigns;
-- drop table if exists public.product_variants;
-- drop table if exists public.products;
-- drop table if exists public.shop_users;
-- drop table if exists public.shops;
