-- Anonymous, pseudonymous storefront analytics. RLS has no client-facing policies.
create table public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  event_type text not null check (
    event_type in ('page_view', 'calculator_used', 'whatsapp_order_click', 'maps_directions_click')
  ),
  lang text not null check (lang in ('tr', 'en', 'ru', 'ar')),
  source text not null default 'direct' check (source in ('google_maps', 'instagram', 'direct')),
  meta jsonb not null default '{}'::jsonb,
  visitor_hash varchar(32) not null,
  created_at timestamptz not null default now()
);

create index analytics_events_shop_created_idx
  on public.analytics_events (shop_id, created_at desc);
create index analytics_events_shop_type_created_idx
  on public.analytics_events (shop_id, event_type, created_at desc);

alter table public.analytics_events enable row level security;
alter table public.analytics_events force row level security;
revoke all on table public.analytics_events from public, anon, authenticated;
grant select, insert on table public.analytics_events to service_role;

-- Rollback: drop table public.analytics_events;
