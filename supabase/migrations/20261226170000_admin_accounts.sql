-- Admin-only roster of registered accounts: tells the site admin who has
-- signed up, with which role, and whether the account is still locked
-- behind a temporary password (must_change). Read-only.
--
-- Guard: app.fresh_account_id(array['admin']) — caller must be an unlocked
-- admin (and aal2 when a verified MFA factor exists), exactly like the
-- review RPCs. Email addresses come from auth.users inside the
-- SECURITY DEFINER body and are never exposed to anon/other roles.

begin;

create or replace function public.yn_admin_accounts()
returns table(user_id uuid, email text, role text, must_change boolean, created_at timestamptz, places_count bigint)
language plpgsql
security definer
set search_path to ''
as $function$
begin
  perform app.fresh_account_id(array['admin']);
  return query
  select a.user_id,
         u.email::text,
         a.role,
         a.must_change,
         u.created_at,
         (select count(*) from app.places p where p.owner_id = a.user_id and p.deleted_at is null) as places_count
  from app.accounts a
  join auth.users u on u.id = a.user_id
  order by u.created_at desc
  limit 200;
end;
$function$;

revoke all on function public.yn_admin_accounts() from public;
grant execute on function public.yn_admin_accounts() to authenticated;

commit;
