-- Sitemap reads for the production runtime.
-- The /sitemap.xml route used to query Postgres directly through the pg pool,
-- which needs DATABASE_URL. Production runs on Supabase's REST API only, so the
-- route answered 503 and Google could never read the sitemap. These two RPCs
-- give the same data to the publishable key, published places only.
create or replace function public.yn_sitemap_count()
returns integer
language sql
stable
security definer
set search_path to ''
as $function$
  select count(*)::integer
  from app.places pl
  where pl.published is not null and pl.deleted_at is null
$function$;

create or replace function public.yn_sitemap_ids(p_offset integer)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select coalesce(jsonb_agg(x.id), '[]'::jsonb)
  from (
    select pl.id::text as id
    from app.places pl
    where pl.published is not null and pl.deleted_at is null
    order by pl.published desc, pl.id
    limit 50000 offset greatest(coalesce(p_offset, 0), 0)
  ) x
$function$;

revoke all on function public.yn_sitemap_count() from public;
revoke all on function public.yn_sitemap_ids(integer) from public;
grant execute on function public.yn_sitemap_count() to anon, authenticated;
grant execute on function public.yn_sitemap_ids(integer) to anon, authenticated;
