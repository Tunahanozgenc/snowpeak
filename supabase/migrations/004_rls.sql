-- up
-- 004_rls.sql
-- Two-layer access control: explicit REVOKE/GRANT + FORCE ROW LEVEL SECURITY.
-- Note: service_role bypasses RLS by design and is used strictly inside server-side /api routes.

-- 1. Enable and force RLS on every table
alter table public.shops enable row level security;
alter table public.shops force row level security;

alter table public.shop_users enable row level security;
alter table public.shop_users force row level security;

alter table public.products enable row level security;
alter table public.products force row level security;

alter table public.product_variants enable row level security;
alter table public.product_variants force row level security;

alter table public.campaigns enable row level security;
alter table public.campaigns force row level security;

alter table public.members enable row level security;
alter table public.members force row level security;

alter table public.coupons enable row level security;
alter table public.coupons force row level security;

alter table public.coupon_redemptions enable row level security;
alter table public.coupon_redemptions force row level security;

alter table public.ref_sources enable row level security;
alter table public.ref_sources force row level security;

alter table public.ref_visits enable row level security;
alter table public.ref_visits force row level security;

alter table public.leads_rentals enable row level security;
alter table public.leads_rentals force row level security;

alter table public.push_subscriptions enable row level security;
alter table public.push_subscriptions force row level security;

-- 2. Revoke all default table privileges from anon and authenticated
revoke all on table public.shops from anon, authenticated;
revoke all on table public.shop_users from anon, authenticated;
revoke all on table public.products from anon, authenticated;
revoke all on table public.product_variants from anon, authenticated;
revoke all on table public.campaigns from anon, authenticated;
revoke all on table public.members from anon, authenticated;
revoke all on table public.coupons from anon, authenticated;
revoke all on table public.coupon_redemptions from anon, authenticated;
revoke all on table public.ref_sources from anon, authenticated;
revoke all on table public.ref_visits from anon, authenticated;
revoke all on table public.leads_rentals from anon, authenticated;
revoke all on table public.push_subscriptions from anon, authenticated;

-- 3. Public storefront view for shops (excludes google_review_url, domain, etc.)
create or replace view public.shops_public
with (security_invoker = false)
as
select
  id,
  slug,
  name,
  logo_url,
  theme_config,
  features,
  whatsapp_number,
  google_maps_url
from public.shops;

revoke all on public.shops_public from public, anon, authenticated;
grant select on public.shops_public to anon, authenticated;

-- 4. Table-level grants & RLS policies

-- shops: raw table closed to anon; authenticated members can read, owners can update
grant select, update on table public.shops to authenticated;

create policy shops_auth_select
  on public.shops
  for select
  to authenticated
  using (public.is_shop_member(id));

create policy shops_auth_update
  on public.shops
  for update
  to authenticated
  using (public.is_shop_member(id, array['owner']))
  with check (public.is_shop_member(id, array['owner']));

-- shop_users: authenticated can read own rows; writes via service_role only
grant select on table public.shop_users to authenticated;

create policy shop_users_auth_select
  on public.shop_users
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- products: anon reads available only; authenticated members read all & write
grant select on table public.products to anon;
grant select, insert, update, delete on table public.products to authenticated;

create policy products_anon_select
  on public.products
  for select
  to anon
  using (is_available = true);

create policy products_auth_select
  on public.products
  for select
  to authenticated
  using (is_available = true or public.is_shop_member(shop_id));

create policy products_auth_insert
  on public.products
  for insert
  to authenticated
  with check (public.is_shop_member(shop_id, array['owner', 'staff']));

create policy products_auth_update
  on public.products
  for update
  to authenticated
  using (public.is_shop_member(shop_id, array['owner', 'staff']))
  with check (public.is_shop_member(shop_id, array['owner', 'staff']));

create policy products_auth_delete
  on public.products
  for delete
  to authenticated
  using (public.is_shop_member(shop_id, array['owner', 'staff']));

-- product_variants: same logic via denormalized shop_id
grant select on table public.product_variants to anon;
grant select, insert, update, delete on table public.product_variants to authenticated;

create policy product_variants_anon_select
  on public.product_variants
  for select
  to anon
  using (
    exists (
      select 1
      from public.products p
      where p.id = product_variants.product_id
        and p.shop_id = product_variants.shop_id
        and p.is_available = true
    )
  );

create policy product_variants_auth_select
  on public.product_variants
  for select
  to authenticated
  using (
    public.is_shop_member(shop_id)
    or exists (
      select 1
      from public.products p
      where p.id = product_variants.product_id
        and p.shop_id = product_variants.shop_id
        and p.is_available = true
    )
  );

create policy product_variants_auth_insert
  on public.product_variants
  for insert
  to authenticated
  with check (public.is_shop_member(shop_id, array['owner', 'staff']));

create policy product_variants_auth_update
  on public.product_variants
  for update
  to authenticated
  using (public.is_shop_member(shop_id, array['owner', 'staff']))
  with check (public.is_shop_member(shop_id, array['owner', 'staff']));

create policy product_variants_auth_delete
  on public.product_variants
  for delete
  to authenticated
  using (public.is_shop_member(shop_id, array['owner', 'staff']));

-- campaigns: anon reads active only; authenticated members read all; owners write
grant select on table public.campaigns to anon;
grant select, insert, update, delete on table public.campaigns to authenticated;

create policy campaigns_anon_select
  on public.campaigns
  for select
  to anon
  using (is_active = true);

create policy campaigns_auth_select
  on public.campaigns
  for select
  to authenticated
  using (public.is_shop_member(shop_id));

create policy campaigns_auth_insert
  on public.campaigns
  for insert
  to authenticated
  with check (public.is_shop_member(shop_id, array['owner']));

create policy campaigns_auth_update
  on public.campaigns
  for update
  to authenticated
  using (public.is_shop_member(shop_id, array['owner']))
  with check (public.is_shop_member(shop_id, array['owner']));

create policy campaigns_auth_delete
  on public.campaigns
  for delete
  to authenticated
  using (public.is_shop_member(shop_id, array['owner']));

-- members: closed to anon; admin authenticated SELECT only; writes via service_role
grant select on table public.members to authenticated;

create policy members_auth_select
  on public.members
  for select
  to authenticated
  using (public.is_shop_member(shop_id));

-- coupons: closed to anon; admin authenticated SELECT only; writes via service_role
grant select on table public.coupons to authenticated;

create policy coupons_auth_select
  on public.coupons
  for select
  to authenticated
  using (public.is_shop_member(shop_id));

-- coupon_redemptions: closed to anon; admin authenticated SELECT only; writes via service_role
grant select on table public.coupon_redemptions to authenticated;

create policy coupon_redemptions_auth_select
  on public.coupon_redemptions
  for select
  to authenticated
  using (public.is_shop_member(shop_id));

-- ref_sources: closed to anon; authenticated members read; owners write
grant select, insert, update, delete on table public.ref_sources to authenticated;

create policy ref_sources_auth_select
  on public.ref_sources
  for select
  to authenticated
  using (public.is_shop_member(shop_id));

create policy ref_sources_auth_insert
  on public.ref_sources
  for insert
  to authenticated
  with check (public.is_shop_member(shop_id, array['owner']));

create policy ref_sources_auth_update
  on public.ref_sources
  for update
  to authenticated
  using (public.is_shop_member(shop_id, array['owner']))
  with check (public.is_shop_member(shop_id, array['owner']));

create policy ref_sources_auth_delete
  on public.ref_sources
  for delete
  to authenticated
  using (public.is_shop_member(shop_id, array['owner']));

-- ref_visits: closed to anon; admin authenticated SELECT only; writes via service_role
grant select on table public.ref_visits to authenticated;

create policy ref_visits_auth_select
  on public.ref_visits
  for select
  to authenticated
  using (public.is_shop_member(shop_id));

-- leads_rentals: closed to anon (no INSERT, no SELECT);
-- authenticated members SELECT; column-scoped UPDATE (status, contacted_at, updated_at) only; no DELETE
grant select on table public.leads_rentals to authenticated;
revoke update on table public.leads_rentals from authenticated;
grant update (status, contacted_at, updated_at) on table public.leads_rentals to authenticated;

create policy leads_rentals_auth_select
  on public.leads_rentals
  for select
  to authenticated
  using (public.is_shop_member(shop_id));

create policy leads_rentals_auth_update
  on public.leads_rentals
  for update
  to authenticated
  using (public.is_shop_member(shop_id, array['owner', 'staff']))
  with check (public.is_shop_member(shop_id, array['owner', 'staff']));

-- push_subscriptions: completely closed to anon and authenticated (service_role only)
-- (No grants, no policies)

-- down:
-- drop policy if exists leads_rentals_auth_update on public.leads_rentals;
-- drop policy if exists leads_rentals_auth_select on public.leads_rentals;
-- drop policy if exists ref_visits_auth_select on public.ref_visits;
-- drop policy if exists ref_sources_auth_delete on public.ref_sources;
-- drop policy if exists ref_sources_auth_update on public.ref_sources;
-- drop policy if exists ref_sources_auth_insert on public.ref_sources;
-- drop policy if exists ref_sources_auth_select on public.ref_sources;
-- drop policy if exists coupon_redemptions_auth_select on public.coupon_redemptions;
-- drop policy if exists coupons_auth_select on public.coupons;
-- drop policy if exists members_auth_select on public.members;
-- drop policy if exists campaigns_auth_delete on public.campaigns;
-- drop policy if exists campaigns_auth_update on public.campaigns;
-- drop policy if exists campaigns_auth_insert on public.campaigns;
-- drop policy if exists campaigns_auth_select on public.campaigns;
-- drop policy if exists campaigns_anon_select on public.campaigns;
-- drop policy if exists product_variants_auth_delete on public.product_variants;
-- drop policy if exists product_variants_auth_update on public.product_variants;
-- drop policy if exists product_variants_auth_insert on public.product_variants;
-- drop policy if exists product_variants_auth_select on public.product_variants;
-- drop policy if exists product_variants_anon_select on public.product_variants;
-- drop policy if exists products_auth_delete on public.products;
-- drop policy if exists products_auth_update on public.products;
-- drop policy if exists products_auth_insert on public.products;
-- drop policy if exists products_auth_select on public.products;
-- drop policy if exists products_anon_select on public.products;
-- drop policy if exists shop_users_auth_select on public.shop_users;
-- drop policy if exists shops_auth_update on public.shops;
-- drop policy if exists shops_auth_select on public.shops;
-- drop view if exists public.shops_public;
-- alter table public.push_subscriptions disable row level security;
-- alter table public.leads_rentals disable row level security;
-- alter table public.ref_visits disable row level security;
-- alter table public.ref_sources disable row level security;
-- alter table public.coupon_redemptions disable row level security;
-- alter table public.coupons disable row level security;
-- alter table public.members disable row level security;
-- alter table public.campaigns disable row level security;
-- alter table public.product_variants disable row level security;
-- alter table public.products disable row level security;
-- alter table public.shop_users disable row level security;
-- alter table public.shops disable row level security;
