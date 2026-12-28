-- Admin place management (2026-12-27)
-- Site admins may list every place in the owner workspace and may soft-delete
-- or unpublish any place. Owner accounts keep seeing and managing only their
-- own places. Bodies copied from 20261226120000_live_journey.sql with only the
-- owner scope widened for admins; pending-submission guard and audit kept.

create or replace function public.yn_owner_places() returns jsonb language plpgsql security definer set search_path to '' as $function$ declare u uuid := app.fresh_account_id(array['owner','admin']);
 is_admin boolean := exists(select 1 from app.accounts a where a.user_id = u and a.role = 'admin'); begin return coalesce((select jsonb_agg(jsonb_build_object('id', pl.id, 'name', pl.name, 'category', pl.category, 'address', pl.address, 'phone', pl.phone, 'hours', pl.hours, 'description', pl.description, 'latitude', pl.latitude, 'longitude', pl.longitude, 'published', pl.published is not null) order by pl.name) from app.places pl where (pl.owner_id = u or is_admin) and pl.deleted_at is null), '[]'::jsonb); end $function$;

create or replace function public.yn_place_delete(p_id uuid)
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']);
 is_admin boolean := exists(select 1 from app.accounts a where a.user_id = u and a.role = 'admin');
begin
 if exists(select 1 from app.submissions s where s.place_id = p_id and s.status = 'pending') then
  raise exception 'Place has a pending submission' using errcode='P0001';
 end if;
 update app.places set deleted_at = now(), published = null
  where id = p_id and (owner_id = u or is_admin) and deleted_at is null;
 if not found then raise exception 'Forbidden' using errcode='42501'; end if;
 perform app.record_audit('place_deleted', p_id);
 return true;
end $function$;

create or replace function public.yn_owner_unpublish(p_id uuid)
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']);
 is_admin boolean := exists(select 1 from app.accounts a where a.user_id = u and a.role = 'admin');
begin
 if exists(select 1 from app.submissions s where s.place_id = p_id and s.status = 'pending') then
  raise exception 'Place has a pending submission' using errcode='P0001';
 end if;
 update app.places set published = null
  where id = p_id and (owner_id = u or is_admin) and deleted_at is null and published is not null;
 if not found then raise exception 'Forbidden' using errcode='42501'; end if;
 perform app.record_audit('place_unpublished', p_id);
 return true;
end $function$;

revoke all on function public.yn_owner_places() from public;
revoke all on function public.yn_place_delete(uuid) from public;
revoke all on function public.yn_owner_unpublish(uuid) from public;
grant execute on function public.yn_owner_places() to authenticated;
grant execute on function public.yn_place_delete(uuid) to authenticated;
grant execute on function public.yn_owner_unpublish(uuid) to authenticated;
