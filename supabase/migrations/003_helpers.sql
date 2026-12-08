-- up
-- 003_helpers.sql
-- Security-definer membership helper and default privilege hardening.

create or replace function public.is_shop_member(
  p_shop_id uuid,
  p_roles text[] default array['owner', 'staff']
)
returns boolean
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.shop_users su
    where su.shop_id = p_shop_id
      and su.user_id = (select auth.uid())
      and su.role = any(p_roles)
  );
$$;

revoke all on function public.is_shop_member(uuid, text[]) from public, anon;
grant execute on function public.is_shop_member(uuid, text[]) to authenticated;

revoke all on all sequences in schema public from public, anon;
alter default privileges in schema public revoke all on sequences from public;
alter default privileges in schema public revoke all on functions from public;

-- down:
-- revoke all on function public.is_shop_member(uuid, text[]) from authenticated;
-- drop function if exists public.is_shop_member(uuid, text[]);
