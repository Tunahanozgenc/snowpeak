-- up
-- 002_indexes.sql
-- B-tree indexes for tenant isolation (shop_id) and hot query paths.
-- Note: members(shop_id, phone), coupons(shop_id, code), ref_sources(shop_id, ref_code),
-- and shop_users(shop_id, user_id) are already backed by UNIQUE / PRIMARY KEY indexes.

create index idx_products_shop_id on public.products using btree (shop_id);
create index idx_product_variants_shop_id on public.product_variants using btree (shop_id);
create index idx_campaigns_shop_id on public.campaigns using btree (shop_id);
create index idx_coupon_redemptions_shop_id on public.coupon_redemptions using btree (shop_id);
create index idx_leads_rentals_shop_status_created on public.leads_rentals using btree (shop_id, status, created_at desc);
create index idx_ref_visits_shop_created on public.ref_visits using btree (shop_id, created_at);
create index idx_push_subscriptions_shop_id on public.push_subscriptions using btree (shop_id);
create index idx_coupons_shop_member on public.coupons using btree (shop_id, member_id);
create index idx_shop_users_user_id on public.shop_users using btree (user_id);

-- down:
-- drop index if exists public.idx_shop_users_user_id;
-- drop index if exists public.idx_coupons_shop_member;
-- drop index if exists public.idx_push_subscriptions_shop_id;
-- drop index if exists public.idx_ref_visits_shop_created;
-- drop index if exists public.idx_leads_rentals_shop_status_created;
-- drop index if exists public.idx_coupon_redemptions_shop_id;
-- drop index if exists public.idx_campaigns_shop_id;
-- drop index if exists public.idx_product_variants_shop_id;
-- drop index if exists public.idx_products_shop_id;
