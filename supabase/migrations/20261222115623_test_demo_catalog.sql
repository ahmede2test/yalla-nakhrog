-- TEST PROJECT ONLY: illustrative data only. Never apply this to production.
begin;
create table yn_test.demo_places (
 id integer primary key check (id between 1 and 30),
 is_test boolean not null default true check (is_test),
 details jsonb not null check (jsonb_typeof(details)='object' and details->>'id'=id::text)
);
alter table yn_test.demo_places enable row level security;
alter table yn_test.demo_places force row level security;
revoke all on yn_test.demo_places from public,anon,authenticated;
-- Returns demo records only, not owner submissions, private photos or real listings.
create function app_catalog.test_demo_places() returns table(details jsonb)
language sql stable security definer set search_path=pg_catalog as $$
 select p.details from yn_test.demo_places p where p.is_test order by p.id
$$;
revoke all on function app_catalog.test_demo_places() from public,anon,authenticated;
grant execute on function app_catalog.test_demo_places() to anon,authenticated;
-- Existing guards run first; any error rolls back the entire command.
alter function yn_test.remove_all() rename to remove_all_without_demo;
revoke all on function yn_test.remove_all_without_demo() from public,anon,authenticated;
create function yn_test.remove_all() returns void language plpgsql security invoker set search_path=pg_catalog as $$ begin
 perform yn_test.remove_all_without_demo();
 delete from yn_test.demo_places where is_test=true;
end $$;
revoke all on function yn_test.remove_all() from public,anon,authenticated;
commit;
