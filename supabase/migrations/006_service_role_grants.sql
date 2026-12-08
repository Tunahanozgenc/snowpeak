-- up
-- 006_service_role_grants.sql
-- Restore table/sequence SQL grants for service_role so server-side /api/* routes can write.
-- anon and authenticated remain strictly governed by 004_rls.sql.

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant select on public.shops_public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

-- down:
-- revoke all on all tables in schema public from service_role;
-- revoke all on all sequences in schema public from service_role;
