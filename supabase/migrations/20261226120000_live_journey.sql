-- Live owner/review journey on production schema `app` (accounts/places/submissions/audit).
-- All public.yn_* functions are SECURITY DEFINER with an empty search_path and
-- re-check the caller's account, role, must_change flag and fresh session.

create unique index if not exists submissions_one_pending_idx
  on app.submissions(place_id) where status = 'pending';

-- Self-signup users (no metadata flag) start unlocked; manually invited
-- accounts carry raw_user_meta_data.must_change='true' and stay locked until
-- they change the temporary password and sign in again.
create or replace function app.on_user()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
 if tg_op='INSERT' then
  insert into app.accounts(user_id, must_change)
  values(new.id, coalesce(new.raw_user_meta_data->>'must_change','') = 'true');
 elsif new.encrypted_password is distinct from old.encrypted_password then
  update app.accounts set must_change=true, pw_version=pw_version+1, pw_changed_at=clock_timestamp() where user_id=new.id;
  delete from auth.sessions where user_id=new.id;
 end if;
 return new;
end $function$;

create or replace function app.fresh_account_id(p_roles text[])
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
 u uuid := auth.uid();
 sid uuid;
begin
 if u is null then raise exception 'Forbidden' using errcode='42501'; end if;
 if auth.jwt()->>'session_id' ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
  sid := (auth.jwt()->>'session_id')::uuid;
 end if;
 perform 1 from app.accounts a
  join auth.sessions s on s.user_id = a.user_id
  where a.user_id = u and not a.must_change and a.role = any(p_roles)
    and sid is not null and s.id = sid and s.created_at >= a.pw_changed_at;
 if not found then raise exception 'Forbidden' using errcode='42501'; end if;
 return u;
end $function$;

create or replace function app.record_audit(p_action text, p_target uuid)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
 insert into app.audit(actor, action, target) values(auth.uid(), p_action, p_target);
end $function$;

create or replace function public.yn_account_state()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare u uuid := auth.uid(); r text; mc boolean;
begin
 if u is null then raise exception 'Forbidden' using errcode='42501'; end if;
 select a.role, a.must_change into r, mc from app.accounts a where a.user_id = u;
 if r is null then raise exception 'Forbidden' using errcode='42501'; end if;
 return jsonb_build_object('role', r, 'must_change', mc);
end $function$;

-- Unlocks a must_change account only for the session that was created after
-- the password change (the trigger sets pw_changed_at and deletes sessions).
create or replace function public.yn_complete_password_change()
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
 u uuid := auth.uid();
 changed_at timestamptz;
 mc boolean;
 sid uuid;
begin
 if u is null then raise exception 'Forbidden' using errcode='42501'; end if;
 select a.pw_changed_at, a.must_change into changed_at, mc
  from app.accounts a where a.user_id = u for update;
 if changed_at is null then raise exception 'Forbidden' using errcode='42501'; end if;
 if not mc then return true; end if;
 if auth.jwt()->>'session_id' ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
  sid := (auth.jwt()->>'session_id')::uuid;
 end if;
 perform 1 from auth.sessions s
  where s.id = sid and s.user_id = u and s.created_at >= changed_at;
 if not found then raise exception 'Forbidden' using errcode='42501'; end if;
 update app.accounts set must_change = false where user_id = u;
 perform app.record_audit('password_change_completed', u);
 return true;
end $function$;

create or replace function public.yn_owner_places()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']);
begin
 return coalesce((
  select jsonb_agg(jsonb_build_object(
    'id', pl.id, 'name', pl.name, 'category', pl.category, 'address', pl.address,
    'phone', pl.phone, 'hours', pl.hours, 'description', pl.description,
    'published', pl.published is not null
  ) order by pl.name)
  from app.places pl where pl.owner_id = u and pl.deleted_at is null
 ), '[]'::jsonb);
end $function$;

create or replace function public.yn_place_save(
 p_id uuid, p_name text, p_category text, p_address text,
 p_phone text, p_hours text, p_description text)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
 u uuid := app.fresh_account_id(array['owner','admin']);
 v_id uuid;
begin
 if length(btrim(p_name)) < 1 or length(btrim(p_name)) > 120
    or p_category not in ('restaurant','cafe','entertainment')
    or length(p_address) > 500 or length(p_phone) > 30
    or length(p_hours) > 500 or length(p_description) > 3000 then
  raise exception 'Invalid place data' using errcode='22023';
 end if;
 if p_id is null then
  insert into app.places(owner_id, name, category, address, phone, hours, description)
  values(u, btrim(p_name), p_category, p_address, p_phone, p_hours, p_description)
  returning id into v_id;
  perform app.record_audit('place_created', v_id);
  return v_id;
 end if;
 if exists(select 1 from app.submissions s where s.place_id = p_id and s.status = 'pending') then
  raise exception 'Place has a pending submission' using errcode='P0001';
 end if;
 update app.places set name = btrim(p_name), category = p_category, address = p_address,
        phone = p_phone, hours = p_hours, description = p_description
  where id = p_id and owner_id = u and deleted_at is null;
 if not found then raise exception 'Forbidden' using errcode='42501'; end if;
 perform app.record_audit('place_updated', p_id);
 return p_id;
end $function$;

create or replace function public.yn_place_delete(p_id uuid)
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']);
begin
 if exists(select 1 from app.submissions s where s.place_id = p_id and s.status = 'pending') then
  raise exception 'Place has a pending submission' using errcode='P0001';
 end if;
 update app.places set deleted_at = now(), published = null
  where id = p_id and owner_id = u and deleted_at is null;
 if not found then raise exception 'Forbidden' using errcode='42501'; end if;
 perform app.record_audit('place_deleted', p_id);
 return true;
end $function$;

create or replace function public.yn_owner_submissions()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']);
begin
 return coalesce((
  select jsonb_agg(jsonb_build_object(
    'id', s.id, 'place_id', s.place_id, 'name', pl.name,
    'status', s.status, 'decision_note', s.note, 'submitted_at', s.created_at
  ) order by s.created_at desc)
  from app.submissions s
  join app.places pl on pl.id = s.place_id
  where pl.owner_id = u
  limit 100
 ), '[]'::jsonb);
end $function$;

create or replace function public.yn_place_submit(p_id uuid)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
 u uuid := app.fresh_account_id(array['owner','admin']);
 pl app.places%rowtype;
 v_id uuid;
 snap jsonb;
begin
 select * into pl from app.places where id = p_id and owner_id = u and deleted_at is null for update;
 if pl.id is null then raise exception 'Forbidden' using errcode='42501'; end if;
 if exists(select 1 from app.submissions s where s.place_id = p_id and s.status = 'pending') then
  raise exception 'Place already has a pending submission' using errcode='23505';
 end if;
 snap := jsonb_build_object(
  'id', pl.id, 'name', pl.name, 'category', pl.category, 'address', pl.address,
  'phone', pl.phone, 'hours', pl.hours, 'description', pl.description,
  'submitted_at', now());
 insert into app.submissions(place_id, snapshot, status, note)
 values(p_id, snap, 'pending', '') returning id into v_id;
 perform app.record_audit('place_submitted', v_id);
 return v_id;
end $function$;

create or replace function public.yn_review_queue()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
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
    'submitted_at', s.created_at
  ) order by s.created_at asc)
  from app.submissions s where s.status = 'pending' limit 100
 ), '[]'::jsonb);
end $function$;

create or replace function public.yn_review_decide(p_submission uuid, p_decision text, p_note text)
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
 u uuid := app.fresh_account_id(array['admin']);
 sub app.submissions%rowtype;
begin
 if p_decision not in ('approved','rejected')
    or length(coalesce(p_note,'')) > 500
    or (p_decision = 'rejected' and length(btrim(coalesce(p_note,''))) < 1) then
  raise exception 'Invalid decision' using errcode='22023';
 end if;
 select * into sub from app.submissions where id = p_submission and status = 'pending' for update;
 if sub.id is null then raise exception 'Submission not pending' using errcode='P0001'; end if;
 update app.submissions set status = p_decision, note = coalesce(p_note,'')
  where id = p_submission;
 if p_decision = 'approved' then
  if not exists(select 1 from app.places where id = sub.place_id and deleted_at is null) then
   raise exception 'Place unavailable' using errcode='P0001';
  end if;
  update app.places set published = sub.snapshot where id = sub.place_id;
  perform app.record_audit('submission_approved_published', p_submission);
 else
  perform app.record_audit('submission_rejected', p_submission);
 end if;
 return true;
end $function$;

create or replace function public.yn_owner_publications()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']);
begin
 return coalesce((
  select jsonb_agg(jsonb_build_object('id', pl.id, 'name', pl.name, 'visible', true) order by pl.name)
  from app.places pl
  where pl.owner_id = u and pl.deleted_at is null and pl.published is not null
 ), '[]'::jsonb);
end $function$;

create or replace function public.yn_owner_unpublish(p_id uuid)
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']);
begin
 if exists(select 1 from app.submissions s where s.place_id = p_id and s.status = 'pending') then
  raise exception 'Place has a pending submission' using errcode='P0001';
 end if;
 update app.places set published = null
  where id = p_id and owner_id = u and deleted_at is null and published is not null;
 if not found then raise exception 'Forbidden' using errcode='42501'; end if;
 perform app.record_audit('place_unpublished', p_id);
 return true;
end $function$;

create or replace function public.yn_public_catalog(
 p_query text default '', p_category text default '',
 p_offset integer default 0, p_id uuid default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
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

revoke all on function public.yn_account_state() from public;
revoke all on function public.yn_complete_password_change() from public;
revoke all on function public.yn_owner_places() from public;
revoke all on function public.yn_place_save(uuid,text,text,text,text,text,text) from public;
revoke all on function public.yn_place_delete(uuid) from public;
revoke all on function public.yn_owner_submissions() from public;
revoke all on function public.yn_place_submit(uuid) from public;
revoke all on function public.yn_review_queue() from public;
revoke all on function public.yn_review_decide(uuid,text,text) from public;
revoke all on function public.yn_owner_publications() from public;
revoke all on function public.yn_owner_unpublish(uuid) from public;
revoke all on function public.yn_public_catalog(text,text,integer,uuid) from public;

grant execute on function public.yn_account_state() to authenticated;
grant execute on function public.yn_complete_password_change() to authenticated;
grant execute on function public.yn_owner_places() to authenticated;
grant execute on function public.yn_place_save(uuid,text,text,text,text,text,text) to authenticated;
grant execute on function public.yn_place_delete(uuid) to authenticated;
grant execute on function public.yn_owner_submissions() to authenticated;
grant execute on function public.yn_place_submit(uuid) to authenticated;
grant execute on function public.yn_review_queue() to authenticated;
grant execute on function public.yn_review_decide(uuid,text,text) to authenticated;
grant execute on function public.yn_owner_publications() to authenticated;
grant execute on function public.yn_owner_unpublish(uuid) to authenticated;
grant execute on function public.yn_public_catalog(text,text,integer,uuid) to anon, authenticated;
