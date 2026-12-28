-- Saved places belong to the visitor's account, not only to one browser.
-- The device copy stays as a mirror for signed-out use and instant render;
-- the account is the source of truth once a session exists.

create table if not exists app.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  place_id uuid not null references app.places(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);
create index if not exists favorites_place_idx on app.favorites (place_id);
create index if not exists favorites_user_idx on app.favorites (user_id, created_at desc);
alter table app.favorites enable row level security;
revoke all on app.favorites from anon, authenticated;

create or replace function public.yn_favorites_list() returns jsonb
language plpgsql security definer set search_path to '' as $fn$
declare u uuid := app.fresh_account_id(array['owner','admin']);
begin
 return coalesce((
  select jsonb_agg(f.place_id::text order by f.created_at desc, f.place_id)
  from app.favorites f
  join app.places pl on pl.id = f.place_id and pl.deleted_at is null and pl.published is not null
  where f.user_id = u
 ), '[]'::jsonb);
end $fn$;

-- One-time upload of the places this device already saved. Unknown or
-- unpublished ids are ignored rather than failing the whole merge.
create or replace function public.yn_favorites_merge(p_places uuid[]) returns jsonb
language plpgsql security definer set search_path to '' as $fn$
declare u uuid := app.fresh_account_id(array['owner','admin']);
begin
 if p_places is not null and array_length(p_places, 1) > 100 then
  raise exception 'Too many favorites' using errcode='22023';
 end if;
 if p_places is not null then
  insert into app.favorites (user_id, place_id)
  select u, src.id
  from unnest(p_places) as src(id)
  join app.places pl on pl.id = src.id and pl.deleted_at is null and pl.published is not null
  on conflict do nothing;
 end if;
 return public.yn_favorites_list();
end $fn$;

create or replace function public.yn_favorite_set(p_place uuid, p_on boolean) returns boolean
language plpgsql security definer set search_path to '' as $fn$
declare u uuid := app.fresh_account_id(array['owner','admin']);
begin
 if p_on then
  if not exists (select 1 from app.places pl where pl.id = p_place and pl.deleted_at is null and pl.published is not null) then
   raise exception 'Place unavailable' using errcode='P0001';
  end if;
  if (select count(*) from app.favorites f where f.user_id = u) >= 100 then
   raise exception 'Favorites limit reached' using errcode='22023';
  end if;
  insert into app.favorites (user_id, place_id) values (u, p_place) on conflict do nothing;
 else
  delete from app.favorites f where f.user_id = u and f.place_id = p_place;
 end if;
 return true;
end $fn$;

grant execute on function public.yn_favorites_list() to anon, authenticated, service_role;
grant execute on function public.yn_favorites_merge(uuid[]) to anon, authenticated, service_role;
grant execute on function public.yn_favorite_set(uuid, boolean) to anon, authenticated, service_role;
