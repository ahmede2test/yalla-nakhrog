-- Public aggregate ratings for published places.
-- The home/catalog/explore cards need "★ 4.7 · 3 تقييمات" for every place in
-- one round trip instead of one yn_place_reviews() call per card.
-- Only aggregates are exposed; author names/comments stay behind the
-- per-place yn_place_reviews() RPC that already re-checks publication.
create or replace function public.yn_place_ratings()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select coalesce(
    jsonb_object_agg(x.place_id::text, jsonb_build_object('average', x.avg, 'count', x.cnt)),
    '{}'::jsonb
  )
  from (
    select pl.id as place_id,
           round(avg(r.rating)::numeric, 1) as avg,
           count(*)::integer as cnt
    from app.places pl
    join app.place_reviews r on r.place_id = pl.id
    where pl.published is not null and pl.deleted_at is null
    group by pl.id
  ) x
$function$;

revoke all on function public.yn_place_ratings() from public;
grant execute on function public.yn_place_ratings() to anon, authenticated;
