-- Staging only: fixed per-user ceiling for authenticated draft/review requests.
begin;
create table app_private.user_request_limits (
 user_id uuid primary key references auth.users(id) on delete cascade,
 window_start timestamptz not null,
 request_count integer not null check (request_count between 1 and 61)
);
alter table app_private.user_request_limits enable row level security;
alter table app_private.user_request_limits force row level security;
revoke all on app_private.user_request_limits from public, anon, authenticated;

create function app_private.consume_request_quota() returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare v_user uuid:=auth.uid(); v_window timestamptz:=date_trunc('minute', now()); v_count integer;
begin
 if v_user is null then return false; end if;
 insert into app_private.user_request_limits as limits(user_id,window_start,request_count)
 values(v_user,v_window,1)
 on conflict (user_id) do update set
  window_start=excluded.window_start,
  request_count=case when limits.window_start=excluded.window_start then least(limits.request_count+1,61) else 1 end
 returning request_count into v_count;
 return v_count<=60;
end $$;
revoke all on function app_private.consume_request_quota() from public, anon, authenticated;
grant execute on function app_private.consume_request_quota() to authenticated;
commit;
