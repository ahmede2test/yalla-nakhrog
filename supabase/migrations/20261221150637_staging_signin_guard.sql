-- Isolated staging only: global cap, intentionally no user identifiers or IPs.
-- A reverse proxy must independently rate-limit and restrict access to staging.
begin;
create table app_private.staging_signin_guard (
 singleton boolean primary key default true check (singleton),
 window_start timestamptz not null,
 request_count integer not null check (request_count between 1 and 11)
);
alter table app_private.staging_signin_guard enable row level security;
alter table app_private.staging_signin_guard force row level security;
revoke all on app_private.staging_signin_guard from public, anon, authenticated;
create function app_private.consume_staging_signin_quota() returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare v_window timestamptz:=date_trunc('minute', clock_timestamp()); v_count integer;
begin
 insert into app_private.staging_signin_guard as guard(singleton, window_start, request_count)
 values(true,v_window,1)
 on conflict (singleton) do update set
 window_start=greatest(guard.window_start,excluded.window_start),
 request_count=case when guard.window_start>=excluded.window_start then least(guard.request_count+1,11) else 1 end
 returning request_count into v_count;
 return v_count<=10;
end $$;
revoke all on function app_private.consume_staging_signin_quota() from public, anon, authenticated;
commit;
