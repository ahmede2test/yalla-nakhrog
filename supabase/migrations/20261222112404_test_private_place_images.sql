-- Isolated testing only. Private images are never a public catalog source.
begin;
create table app_private.draft_images (
 id uuid primary key default gen_random_uuid(),
 draft_id uuid not null references app_private.place_drafts(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete restrict,
 image_data bytea not null check (octet_length(image_data) between 1 and 1048576),
 created_at timestamptz not null default now()
);
create index draft_images_owner_draft on app_private.draft_images(owner_id,draft_id);
alter table app_private.draft_images enable row level security;
alter table app_private.draft_images force row level security;
revoke all on app_private.draft_images from public,anon,authenticated;
grant select, delete on app_private.draft_images to authenticated;
grant insert(draft_id,owner_id,image_data) on app_private.draft_images to authenticated;
create policy draft_image_read on app_private.draft_images for select to authenticated using(owner_id=(select auth.uid()));
create policy draft_image_delete on app_private.draft_images for delete to authenticated using(owner_id=(select auth.uid()));
create policy draft_image_insert on app_private.draft_images for insert to authenticated with check(owner_id=(select auth.uid()) and exists(select 1 from app_private.place_drafts d where d.id=draft_id and d.owner_id=(select auth.uid())));
-- Lock the parent to serialize additions with other additions and submission snapshots.
create function app_private.limit_draft_images() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
begin
 perform 1 from app_private.place_drafts d where d.id=new.draft_id and d.owner_id=auth.uid() for update;
 if not found then raise exception 'Draft unavailable' using errcode='42501'; end if;
 if (select count(*) from app_private.draft_images i where i.draft_id=new.draft_id)>=4 then raise exception 'Image limit' using errcode='23514'; end if;
 return new;
end $$;
revoke all on function app_private.limit_draft_images() from public,anon,authenticated;
create trigger draft_image_limit before insert on app_private.draft_images for each row execute function app_private.limit_draft_images();
create table app_private.submission_images (
 id uuid primary key default gen_random_uuid(),
 submission_id uuid not null references app_private.place_submissions(id) on delete restrict,
 image_data bytea not null check (octet_length(image_data) between 1 and 1048576),
 created_at timestamptz not null default now()
);
create index submission_images_submission on app_private.submission_images(submission_id);
alter table app_private.submission_images enable row level security;
alter table app_private.submission_images force row level security;
revoke all on app_private.submission_images from public,anon,authenticated;
grant select on app_private.submission_images to authenticated;
create policy submission_image_read on app_private.submission_images for select to authenticated using(exists(select 1 from app_private.place_submissions s where s.id=submission_id));
-- Fixed images are copied atomically with the submission. Definer may insert but
-- callers have no direct INSERT/UPDATE/DELETE on immutable snapshot images.
create function app_private.snapshot_submission_images() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform 1 from app_private.place_drafts where id=new.draft_id and owner_id=new.owner_id for update;
 insert into app_private.submission_images(submission_id,image_data)
 select new.id,i.image_data from app_private.draft_images i where i.draft_id=new.draft_id and i.owner_id=new.owner_id order by i.created_at,i.id;
 return new;
end $$;
revoke all on function app_private.snapshot_submission_images() from public,anon,authenticated;
create trigger submission_image_snapshot after insert on app_private.place_submissions for each row execute function app_private.snapshot_submission_images();
commit;
