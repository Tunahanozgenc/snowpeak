-- RLS Verification Tests (no pgTAP required; uses native PL/pgSQL assertions)
-- Run inside a transaction that always rolls back so zero test data persists.

begin;

-- 1. Anon role MUST NOT be able to read sensitive or private tables (error or 0 rows)
do $$
declare
  v_table text;
  v_count int;
  v_blocked_tables text[] := array[
    'members',
    'leads_rentals',
    'push_subscriptions',
    'coupons',
    'coupon_redemptions',
    'shop_users',
    'ref_visits',
    'shops'
  ];
begin
  perform set_config('role', 'anon', true);

  foreach v_table in array v_blocked_tables loop
    begin
      execute format('select count(*) from public.%I', v_table) into v_count;
      if v_count <> 0 then
        raise exception 'RLS FAIL: anon read % rows from public.%', v_count, v_table;
      end if;
    exception
      when insufficient_privilege then
        null; -- expected two-layer REVOKE rejection
    end;
  end loop;

  perform set_config('role', 'none', true);
end $$;

-- 2. Anon role CAN read shops_public, available products, and active campaigns
do $$
declare
  v_shops int;
  v_products int;
  v_campaigns int;
begin
  perform set_config('role', 'anon', true);

  select count(*) into v_shops from public.shops_public where slug = 'snowpeak-palandoken';
  if v_shops < 1 then
    raise exception 'RLS FAIL: anon could not read seeded shop from public.shops_public';
  end if;

  select count(*) into v_products from public.products where is_available = true;
  if v_products < 1 then
    raise exception 'RLS FAIL: anon could not read available products';
  end if;

  select count(*) into v_campaigns from public.campaigns where is_active = true;
  if v_campaigns < 1 then
    raise exception 'RLS FAIL: anon could not read active campaigns';
  end if;

  perform set_config('role', 'none', true);
end $$;

-- 3. Anon role MUST BE REJECTED when attempting INSERT into leads_rentals
do $$
declare
  v_inserted boolean := false;
begin
  perform set_config('role', 'anon', true);

  begin
    insert into public.leads_rentals (shop_id, customer_name, customer_phone, days, estimated_total)
    values ('11111111-1111-4111-8111-111111111111', 'Test', '05000000000', 1, 400.00);
    v_inserted := true;
  exception
    when insufficient_privilege or check_violation then
      v_inserted := false;
  end;

  perform set_config('role', 'none', true);

  if v_inserted then
    raise exception 'RLS FAIL: anon was allowed to INSERT into public.leads_rentals';
  end if;
end $$;

-- 4. Multi-tenant isolation: Shop A owner MUST NOT see Shop B leads_rentals
do $$
declare
  v_shop_a uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  v_shop_b uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
  v_owner_a uuid := 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3';
  v_count_a int;
  v_count_b int;
begin
  -- Setup two fake shops, one fake auth user, and one lead in each shop
  insert into public.shops (id, slug, name)
  values
    (v_shop_a, 'test-shop-a', 'Test Shop A'),
    (v_shop_b, 'test-shop-b', 'Test Shop B');

  insert into auth.users (id, aud, role, email)
  values (v_owner_a, 'authenticated', 'authenticated', 'owner-a@test.local');

  insert into public.shop_users (shop_id, user_id, role)
  values (v_shop_a, v_owner_a, 'owner');

  insert into public.leads_rentals (shop_id, customer_name, customer_phone, days, estimated_total)
  values
    (v_shop_a, 'Lead A', '05001111111', 2, 800.00),
    (v_shop_b, 'Lead B', '05002222222', 3, 1200.00);

  -- Impersonate authenticated Shop A owner
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner_a::text, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);

  select count(*) into v_count_a from public.leads_rentals where shop_id = v_shop_a;
  select count(*) into v_count_b from public.leads_rentals where shop_id = v_shop_b;

  perform set_config('role', 'none', true);

  if v_count_a <> 1 then
    raise exception 'RLS FAIL: Shop A owner expected 1 lead in Shop A, got %', v_count_a;
  end if;

  if v_count_b <> 0 then
    raise exception 'RLS FAIL: Shop A owner saw % leads from Shop B (tenant leak!)', v_count_b;
  end if;
end $$;

rollback;
