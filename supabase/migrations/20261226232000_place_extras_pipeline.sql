-- Offers category + public counts + owner-place extras + admin publications (2026-12-27)
-- Production already stores place extras (branches/offers/menu/opening-hours/
-- social/video) on app.places and passes them through yn_public_catalog; the
-- reviewed snapshot merge happens in yn_place_submit. Remaining gaps closed
-- here: an 'offers' pseudo-category in the public catalog (places with a
-- currently active offer), a yn_public_counts() aggregate for filter pills,
-- extras returned to the owner workspace (so the edit form reloads them), and
-- admin visibility in yn_owner_publications.

-- 1) Add the offers branch to yn_public_catalog in place (bodies in prod are
-- ahead of the checked-in migration files, so patch by exact anchor).
do $patch$
declare v_def text;
begin
 select pg_get_functiondef(p.oid) into v_def
 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'yn_public_catalog';
 v_def := replace(v_def,
   '(p_category = ''food'' and pl.published->>''category'' in (''restaurant'',''cafe''))',
   '(p_category = ''food'' and pl.published->>''category'' in (''restaurant'',''cafe'')) or (p_category = ''offers'' and exists(select 1 from jsonb_array_elements(coalesce(pl.published->''offers'',''[]''::jsonb)) oe where oe->>''starts_on'' <= (now() at time zone ''Africa/Cairo'')::date::text and oe->>''ends_on'' >= (now() at time zone ''Africa/Cairo'')::date::text))');
 if position('p_category = ''offers''' in v_def) = 0 then
   raise exception 'yn_public_catalog offers anchor not found';
 end if;
 execute v_def;
end $patch$;

-- 2) Public category counts for filter pills (totals, not page slices).
create or replace function public.yn_public_counts()
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare d text := (now() at time zone 'Africa/Cairo')::date::text;
begin
 return coalesce((
  select jsonb_build_object(
    'all', count(*),
    'food', count(*) filter (where pl.published->>'category' in ('restaurant','cafe')),
    'restaurant', count(*) filter (where pl.published->>'category' = 'restaurant'),
    'cafe', count(*) filter (where pl.published->>'category' = 'cafe'),
    'entertainment', count(*) filter (where pl.published->>'category' = 'entertainment'),
    'offers', count(*) filter (where exists(select 1 from jsonb_array_elements(coalesce(pl.published->'offers','[]'::jsonb)) oe where oe->>'starts_on' <= d and oe->>'ends_on' >= d))
  )
  from app.places pl
  where pl.published is not null and pl.deleted_at is null
 ), jsonb_build_object('all',0,'food',0,'restaurant',0,'cafe',0,'entertainment',0,'offers',0));
end $function$;

revoke all on function public.yn_public_counts() from public;
grant execute on function public.yn_public_counts() to anon, authenticated;

-- 3) Owner workspace reloads extras (previously dropped from the edit form).
create or replace function public.yn_owner_places()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']);
 is_admin boolean := exists(select 1 from app.accounts a where a.user_id = u and a.role = 'admin');
begin
 return coalesce((
  select jsonb_agg(jsonb_build_object(
    'id', pl.id, 'name', pl.name, 'category', pl.category, 'address', pl.address,
    'phone', pl.phone, 'hours', pl.hours, 'description', pl.description,
    'latitude', pl.latitude, 'longitude', pl.longitude,
    'branches', pl.branches, 'offers', pl.offers, 'menu_items', pl.menu_items,
    'opening_hours', pl.opening_hours, 'video_url', pl.video_url, 'facebook_url', pl.facebook_url,
    'instagram_url', pl.instagram_url, 'website_url', pl.website_url,
    'published', pl.published is not null
  ) order by pl.name)
  from app.places pl where (pl.owner_id = u or is_admin) and pl.deleted_at is null
 ), '[]'::jsonb);
end $function$;

-- 4) Admins see every published place in the publications list too.
create or replace function public.yn_owner_publications()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']);
 is_admin boolean := exists(select 1 from app.accounts a where a.user_id = u and a.role = 'admin');
begin
 return coalesce((
  select jsonb_agg(jsonb_build_object('id', pl.id, 'name', pl.name, 'visible', true) order by pl.name)
  from app.places pl
  where (pl.owner_id = u or is_admin) and pl.deleted_at is null and pl.published is not null
 ), '[]'::jsonb);
end $function$;
