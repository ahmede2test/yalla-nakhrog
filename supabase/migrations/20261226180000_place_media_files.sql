-- Place media files: owner-uploaded menu file (PDF/image) and video file.
-- Files live in Supabase Storage buckets (public read, owner-only write by
-- user-id folder). Draft attachments are RPC-only (app_private table, RLS on,
-- no policies). A BEFORE INSERT trigger on app.submissions merges the current
-- draft media into the submission snapshot, so only reviewed+approved media
-- is ever served publicly (public.yn_place_media re-checks approval +
-- publication). Existing yn_* functions are untouched.

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
('place-menus','place-menus',true,10485760,array['application/pdf','image/jpeg','image/png','image/webp']),
('place-videos','place-videos',true,52428800,array['video/mp4','video/webm'])
on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists place_media_insert on storage.objects;
create policy place_media_insert on storage.objects for insert to authenticated
  with check(bucket_id in ('place-menus','place-videos') and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists place_media_update on storage.objects;
create policy place_media_update on storage.objects for update to authenticated
  using(bucket_id in ('place-menus','place-videos') and (storage.foldername(name))[1] = auth.uid()::text)
  with check(bucket_id in ('place-menus','place-videos') and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists place_media_delete on storage.objects;
create policy place_media_delete on storage.objects for delete to authenticated
  using(bucket_id in ('place-menus','place-videos') and (storage.foldername(name))[1] = auth.uid()::text);

create table if not exists app_private.place_media_files(
  place_id uuid not null,
  kind text not null check(kind in ('menu','video')),
  path text not null,
  name text not null,
  mime text not null,
  updated_at timestamptz not null default now(),
  primary key(place_id,kind)
);
alter table app_private.place_media_files enable row level security;

create or replace function public.yn_draft_media_attach(p_place uuid,p_kind text,p_path text,p_name text,p_mime text)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'unauthorized' using errcode='42501'; end if;
  if p_kind not in ('menu','video') then raise exception 'bad kind' using errcode='22023'; end if;
  if p_path is null or split_part(p_path,'/',1) <> v_uid::text or split_part(p_path,'/',2) <> p_kind then
    raise exception 'bad path' using errcode='22023';
  end if;
  if not exists(select 1 from app.places p where p.id=p_place and p.owner_id=v_uid) then
    raise exception 'not owner' using errcode='42501';
  end if;
  insert into app_private.place_media_files(place_id,kind,path,name,mime,updated_at)
  values(p_place,p_kind,p_path,left(p_name,120),p_mime,now())
  on conflict(place_id,kind) do update set path=excluded.path,name=excluded.name,mime=excluded.mime,updated_at=now();
  return jsonb_build_object('kind',p_kind,'path',p_path,'name',left(p_name,120),'mime',p_mime);
end $fn$;

create or replace function public.yn_draft_media_get(p_place uuid)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare v_uid uuid := auth.uid(); r jsonb;
begin
  if v_uid is null then raise exception 'unauthorized' using errcode='42501'; end if;
  if not exists(select 1 from app.places p where p.id=p_place and p.owner_id=v_uid) then
    raise exception 'not owner' using errcode='42501';
  end if;
  select coalesce(jsonb_object_agg(kind,jsonb_build_object('path',path,'name',name,'mime',mime)),'{}'::jsonb)
    into r from app_private.place_media_files where place_id=p_place;
  return r;
end $fn$;

create or replace function public.yn_draft_media_remove(p_place uuid,p_kind text)
returns text language plpgsql security definer set search_path='' as $fn$
declare v_uid uuid := auth.uid(); v_path text;
begin
  if v_uid is null then raise exception 'unauthorized' using errcode='42501'; end if;
  if p_kind not in ('menu','video') then raise exception 'bad kind' using errcode='22023'; end if;
  if not exists(select 1 from app.places p where p.id=p_place and p.owner_id=v_uid) then
    raise exception 'not owner' using errcode='42501';
  end if;
  delete from app_private.place_media_files where place_id=p_place and kind=p_kind returning path into v_path;
  return v_path;
end $fn$;

create or replace function public.yn_place_media(p_place uuid,p_kind text)
returns jsonb language sql security definer set search_path='' as $$
  select jsonb_build_object(
    'path',s.snapshot->>(p_kind||'_file_path'),
    'name',s.snapshot->>(p_kind||'_file_name'),
    'mime',s.snapshot->>(p_kind||'_file_mime'))
  from app.submissions s
  join app.places pl on pl.id=s.place_id
  where s.place_id=p_place and s.status='approved' and pl.published is not null and pl.deleted_at is null
    and coalesce(s.snapshot->>(p_kind||'_file_path'),'') <> ''
  order by s.created_at desc limit 1
$$;

create or replace function public.yn_submission_media(p_submission uuid,p_kind text)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare v_uid uuid := auth.uid(); r jsonb;
begin
  if v_uid is null then raise exception 'unauthorized' using errcode='42501'; end if;
  if p_kind not in ('menu','video') then raise exception 'bad kind' using errcode='22023'; end if;
  select jsonb_build_object(
    'path',s.snapshot->>(p_kind||'_file_path'),
    'name',s.snapshot->>(p_kind||'_file_name'),
    'mime',s.snapshot->>(p_kind||'_file_mime')) into r
  from app.submissions s
  join app.places pl on pl.id=s.place_id
  where s.id=p_submission and coalesce(s.snapshot->>(p_kind||'_file_path'),'') <> ''
    and (pl.owner_id=v_uid or exists(select 1 from app.accounts a where a.user_id=v_uid and a.role='admin'));
  return r;
end $fn$;

create or replace function app_private.yn_snapshot_media()
returns trigger language plpgsql security definer set search_path='' as $fn$
declare r record; snap jsonb := coalesce(NEW.snapshot,'{}'::jsonb);
begin
  for r in select kind,path,name,mime from app_private.place_media_files where place_id=NEW.place_id loop
    snap := snap || jsonb_build_object(r.kind||'_file_path',r.path,r.kind||'_file_name',r.name,r.kind||'_file_mime',r.mime);
  end loop;
  NEW.snapshot := snap;
  return NEW;
end $fn$;

drop trigger if exists trg_yn_snapshot_media on app.submissions;
create trigger trg_yn_snapshot_media before insert on app.submissions
  for each row execute function app_private.yn_snapshot_media();

grant execute on function public.yn_draft_media_attach(uuid,text,text,text,text) to authenticated;
grant execute on function public.yn_draft_media_get(uuid) to authenticated;
grant execute on function public.yn_draft_media_remove(uuid,text) to authenticated;
grant execute on function public.yn_place_media(uuid,text) to anon,authenticated;
grant execute on function public.yn_submission_media(uuid,text) to authenticated;
