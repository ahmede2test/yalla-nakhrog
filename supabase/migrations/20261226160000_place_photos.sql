-- Place photos for the live journey.
-- Owner uploads (max 4, normalized server-side to <=1MB JPEG) are stored per
-- draft place, copied into an immutable submission snapshot on submit, and
-- copied again into the published set when an admin approves. Bytes only ever
-- leave through SECURITY DEFINER RPCs below; the tables themselves grant
-- nothing to anon/authenticated and live outside the exposed API schemas.
begin;

-- The live project only exposes app/public; the private schema itself is
-- created here (not on the PostgREST exposed-schemas list).
create schema if not exists app_private;

create table if not exists app_private.draft_images (
 id uuid primary key default gen_random_uuid(),
 place_id uuid not null references app.places(id) on delete cascade,
 owner_id uuid not null,
 image_data bytea not null check (octet_length(image_data) between 1 and 1048576),
 created_at timestamptz not null default now()
);
create index if not exists draft_images_owner_place
 on app_private.draft_images(owner_id, place_id, created_at, id);
alter table app_private.draft_images enable row level security;
revoke all on app_private.draft_images from public, anon, authenticated;

create table if not exists app_private.submission_images (
 id uuid primary key default gen_random_uuid(),
 submission_id uuid not null references app.submissions(id) on delete cascade,
 image_data bytea not null check (octet_length(image_data) between 1 and 1048576),
 position integer not null default 0,
 created_at timestamptz not null default now()
);
create index if not exists submission_images_submission
 on app_private.submission_images(submission_id, position, created_at, id);
alter table app_private.submission_images enable row level security;
revoke all on app_private.submission_images from public, anon, authenticated;

create table if not exists app_private.place_images (
 id uuid primary key default gen_random_uuid(),
 place_id uuid not null references app.places(id) on delete cascade,
 image_data bytea not null check (octet_length(image_data) between 1 and 1048576),
 position integer not null default 0,
 created_at timestamptz not null default now()
);
create index if not exists place_images_place
 on app_private.place_images(place_id, position, created_at, id);
alter table app_private.place_images enable row level security;
revoke all on app_private.place_images from public, anon, authenticated;

-- Serialize additions per place and enforce the 4-image cap under lock.
create or replace function app_private.limit_live_draft_images()
 returns trigger language plpgsql security definer set search_path to ''
as $function$
begin
 perform 1 from app.places p
  where p.id = new.place_id and p.owner_id = new.owner_id and p.deleted_at is null
  for update;
 if not found then raise exception 'Place unavailable' using errcode = '42501'; end if;
 if (select count(*) from app_private.draft_images i where i.place_id = new.place_id) >= 4 then
  raise exception 'Image limit' using errcode = '23514';
 end if;
 return new;
end $function$;
revoke all on function app_private.limit_live_draft_images() from public, anon, authenticated;
drop trigger if exists draft_image_limit_live on app_private.draft_images;
create trigger draft_image_limit_live
 before insert on app_private.draft_images
 for each row execute function app_private.limit_live_draft_images();

create or replace function public.yn_draft_image_add(p_place uuid, p_data bytea)
 returns uuid language plpgsql security definer set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']);
 v_id uuid;
begin
 if p_data is null or octet_length(p_data) < 1 or octet_length(p_data) > 1048576 then
  raise exception 'Invalid image' using errcode = '22023';
 end if;
 if not exists(select 1 from app.places p where p.id = p_place and p.owner_id = u and p.deleted_at is null) then
  raise exception 'Forbidden' using errcode = '42501';
 end if;
 insert into app_private.draft_images(place_id, owner_id, image_data)
  values(p_place, u, p_data) returning id into v_id;
 return v_id;
end $function$;

create or replace function public.yn_draft_image_list(p_place uuid)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']);
begin
 if not exists(select 1 from app.places p where p.id = p_place and p.owner_id = u and p.deleted_at is null) then
  raise exception 'Forbidden' using errcode = '42501';
 end if;
 return coalesce((
  select jsonb_agg(jsonb_build_object('id', i.id) order by i.created_at, i.id)
  from app_private.draft_images i where i.place_id = p_place and i.owner_id = u
 ), '[]'::jsonb);
end $function$;

create or replace function public.yn_draft_image_remove(p_place uuid, p_image uuid)
 returns boolean language plpgsql security definer set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']);
 v_count integer;
begin
 delete from app_private.draft_images i
  where i.id = p_image and i.place_id = p_place and i.owner_id = u;
 get diagnostics v_count = row_count;
 return v_count = 1;
end $function$;

create or replace function public.yn_draft_image_data(p_place uuid, p_image uuid)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']);
 img app_private.draft_images%rowtype;
begin
 select * into img from app_private.draft_images i
  where i.id = p_image and i.place_id = p_place and i.owner_id = u;
 if img.id is null then return null; end if;
 return jsonb_build_object('content_type', 'image/jpeg', 'data_b64', encode(img.image_data, 'base64'));
end $function$;

create or replace function public.yn_submission_image_data(p_submission uuid, p_position integer)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['admin']);
 img app_private.submission_images%rowtype;
begin
 select * into img from app_private.submission_images si
  where si.submission_id = p_submission
  order by si.position, si.created_at, si.id
  offset greatest(coalesce(p_position, 0), 0) limit 1;
 if img.id is null then return null; end if;
 return jsonb_build_object('content_type', 'image/jpeg', 'data_b64', encode(img.image_data, 'base64'));
end $function$;

create or replace function public.yn_place_image_data(p_place uuid, p_position integer)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare img app_private.place_images%rowtype;
begin
 if not exists(select 1 from app.places p where p.id = p_place and p.published is not null and p.deleted_at is null) then
  return null;
 end if;
 select * into img from app_private.place_images pi
  where pi.place_id = p_place
  order by pi.position, pi.created_at, pi.id
  offset greatest(coalesce(p_position, 0), 0) limit 1;
 if img.id is null then return null; end if;
 return jsonb_build_object('content_type', 'image/jpeg', 'data_b64', encode(img.image_data, 'base64'));
end $function$;

-- Submission now also snapshots the draft's photos (positions 0..3).
create or replace function public.yn_place_submit(p_id uuid)
 returns uuid language plpgsql security definer set search_path to ''
as $function$
declare
 u uuid := app.fresh_account_id(array['owner','admin']);
 pl app.places%rowtype;
 v_id uuid;
 snap jsonb;
begin
 select * into pl from app.places where id = p_id and owner_id = u and deleted_at is null for update;
 if pl.id is null then raise exception 'Forbidden' using errcode = '42501'; end if;
 if exists(select 1 from app.submissions s where s.place_id = p_id and s.status = 'pending') then
  raise exception 'Place already has a pending submission' using errcode = '23505';
 end if;
 snap := jsonb_build_object(
  'id', pl.id, 'name', pl.name, 'category', pl.category, 'address', pl.address,
  'phone', pl.phone, 'hours', pl.hours, 'description', pl.description,
  'latitude', pl.latitude, 'longitude', pl.longitude,
  'submitted_at', now());
 insert into app.submissions(place_id, snapshot, status, note)
  values(p_id, snap, 'pending', '') returning id into v_id;
 insert into app_private.submission_images(submission_id, image_data, position)
  select v_id, i.image_data, (row_number() over (order by i.created_at, i.id) - 1)::integer
  from app_private.draft_images i
  where i.place_id = p_id and i.owner_id = u;
 perform app.record_audit('place_submitted', v_id);
 return v_id;
end $function$;

-- Approval republishes the snapshot photos as the place's public set.
create or replace function public.yn_review_decide(p_submission uuid, p_decision text, p_note text)
 returns boolean language plpgsql security definer set search_path to ''
as $function$
declare
 u uuid := app.fresh_account_id(array['admin']);
 sub app.submissions%rowtype;
begin
 if p_decision not in ('approved','rejected')
    or length(coalesce(p_note,'')) > 500
    or (p_decision = 'rejected' and length(btrim(coalesce(p_note,''))) < 1) then
  raise exception 'Invalid decision' using errcode = '22023';
 end if;
 select * into sub from app.submissions where id = p_submission and status = 'pending' for update;
 if sub.id is null then raise exception 'Submission not pending' using errcode = 'P0001'; end if;
 update app.submissions set status = p_decision, note = coalesce(p_note,'')
  where id = p_submission;
 if p_decision = 'approved' then
  if not exists(select 1 from app.places where id = sub.place_id and deleted_at is null) then
   raise exception 'Place unavailable' using errcode = 'P0001';
  end if;
  update app.places set published = sub.snapshot where id = sub.place_id;
  delete from app_private.place_images where place_id = sub.place_id;
  insert into app_private.place_images(place_id, image_data, position)
   select sub.place_id, si.image_data, si.position
   from app_private.submission_images si
   where si.submission_id = p_submission
   order by si.position, si.created_at, si.id;
  perform app.record_audit('submission_approved_published', p_submission);
 else
  perform app.record_audit('submission_rejected', p_submission);
 end if;
 return true;
end $function$;

create or replace function public.yn_review_queue()
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['admin']);
begin
 return coalesce((
  select jsonb_agg(jsonb_build_object(
    'id', s.id, 'place_id', s.place_id,
    'name', s.snapshot->>'name', 'category', s.snapshot->>'category',
    'address', coalesce(s.snapshot->>'address',''),
    'phone', coalesce(s.snapshot->>'phone',''),
    'hours', coalesce(s.snapshot->>'hours',''),
    'description', coalesce(s.snapshot->>'description',''),
    'latitude', case when s.snapshot->>'latitude' ~ '^-?[0-9]+(\.[0-9]+)?$' then (s.snapshot->>'latitude')::double precision end,
    'longitude', case when s.snapshot->>'longitude' ~ '^-?[0-9]+(\.[0-9]+)?$' then (s.snapshot->>'longitude')::double precision end,
    'image_count', (select count(*)::integer from app_private.submission_images si where si.submission_id = s.id),
    'submitted_at', s.created_at
  ) order by s.created_at asc)
  from app.submissions s where s.status = 'pending' limit 100
 ), '[]'::jsonb);
end $function$;

create or replace function public.yn_owner_submissions()
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']);
begin
 return coalesce((
  select jsonb_agg(jsonb_build_object(
    'id', s.id, 'place_id', s.place_id, 'name', pl.name,
    'status', s.status, 'decision_note', s.note, 'submitted_at', s.created_at,
    'image_count', (select count(*)::integer from app_private.submission_images si where si.submission_id = s.id)
  ) order by s.created_at desc)
  from app.submissions s
  join app.places pl on pl.id = s.place_id
  where pl.owner_id = u
  limit 100
 ), '[]'::jsonb);
end $function$;

create or replace function public.yn_public_catalog(
 p_query text default '', p_category text default '',
 p_offset integer default 0, p_id uuid default null)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare q text := lower(coalesce(p_query,''));
begin
 return coalesce((
  select jsonb_agg(item order by item->>'submitted_at' desc nulls last, item->>'name')
  from (
   select jsonb_build_object(
     'id', pl.published->>'id', 'name', pl.published->>'name',
     'category', pl.published->>'category', 'address', coalesce(pl.published->>'address',''),
     'phone', coalesce(pl.published->>'phone',''), 'hours', coalesce(pl.published->>'hours',''),
     'description', coalesce(pl.published->>'description',''),
     'latitude', case when pl.published->>'latitude' ~ '^-?[0-9]+(\.[0-9]+)?$' then (pl.published->>'latitude')::double precision end,
     'longitude', case when pl.published->>'longitude' ~ '^-?[0-9]+(\.[0-9]+)?$' then (pl.published->>'longitude')::double precision end,
     'image_count', (select count(*)::integer from app_private.place_images pi where pi.place_id = pl.id),
     'submitted_at', coalesce(pl.published->>'submitted_at','')) as item
   from app.places pl
   where pl.published is not null and pl.deleted_at is null
     and (p_id is null or pl.id = p_id)
     and (coalesce(p_category,'') = '' or pl.published->>'category' = p_category
          or (p_category = 'food' and pl.published->>'category' in ('restaurant','cafe')))
     and (q = '' or position(q in lower(coalesce(pl.published->>'name',''))) > 0
          or position(q in lower(coalesce(pl.published->>'address',''))) > 0)
   order by pl.published->>'submitted_at' desc nulls last, pl.published->>'name'
   offset greatest(coalesce(p_offset,0),0)
   limit case when p_id is null then 21 else 1 end
  ) rows
 ), '[]'::jsonb);
end $function$;

revoke all on function public.yn_draft_image_add(uuid, bytea) from public;
revoke all on function public.yn_draft_image_list(uuid) from public;
revoke all on function public.yn_draft_image_remove(uuid, uuid) from public;
revoke all on function public.yn_draft_image_data(uuid, uuid) from public;
revoke all on function public.yn_submission_image_data(uuid, integer) from public;
revoke all on function public.yn_place_image_data(uuid, integer) from public;

grant execute on function public.yn_draft_image_add(uuid, bytea) to authenticated;
grant execute on function public.yn_draft_image_list(uuid) to authenticated;
grant execute on function public.yn_draft_image_remove(uuid, uuid) to authenticated;
grant execute on function public.yn_draft_image_data(uuid, uuid) to authenticated;
grant execute on function public.yn_submission_image_data(uuid, integer) to authenticated;
grant execute on function public.yn_place_image_data(uuid, integer) to anon, authenticated;
grant execute on function public.yn_place_submit(uuid) to authenticated;
grant execute on function public.yn_review_decide(uuid, text, text) to authenticated;
grant execute on function public.yn_review_queue() to authenticated;
grant execute on function public.yn_owner_submissions() to authenticated;

commit;
