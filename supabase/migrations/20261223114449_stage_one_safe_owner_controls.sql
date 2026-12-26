-- Applied to the shared test project; review before any other target.
-- Keeps audit data: delete means soft-delete, never a bulk or cascading delete.
begin;
-- Fail rather than wait indefinitely on a busy shared database.
set local lock_timeout = '3s';
set local statement_timeout = '30s';
alter table app_private.place_drafts add column deleted_at timestamptz;
alter table app_private.place_drafts add column publication_generation bigint not null default 0;
-- NULL deliberately makes all pre-existing pending submissions stale: no historical
-- data is rewritten or silently authorized for publication after installation.
alter table app_private.place_submissions add column publication_generation bigint;

create function app_private.active_journey_draft(p_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from app_private.place_drafts d
   where d.id=p_id and d.deleted_at is null and
   (d.owner_id=auth.uid() or exists(select 1 from app_private.reviewers r where r.user_id=auth.uid())))
$$;
revoke all on function app_private.active_journey_draft(uuid) from public,anon,authenticated;
grant execute on function app_private.active_journey_draft(uuid) to authenticated;

alter policy draft_owner_read on app_private.place_drafts using (owner_id=(select auth.uid()) and deleted_at is null);
alter policy draft_owner_update on app_private.place_drafts using (owner_id=(select auth.uid()) and status='draft' and deleted_at is null)
 with check (owner_id=(select auth.uid()) and status='draft' and deleted_at is null);
drop policy draft_owner_delete on app_private.place_drafts;
revoke delete on app_private.place_drafts from authenticated;
alter policy submission_owner_or_reviewer_read on app_private.place_submissions
 using (app_private.active_journey_draft(draft_id) and (owner_id=(select auth.uid()) or exists(select 1 from app_private.reviewers r where r.user_id=(select auth.uid()))));
alter policy reviewer_decide on app_private.place_submissions
 using (app_private.active_journey_draft(draft_id) and status='pending' and owner_id<>(select auth.uid()) and exists(select 1 from app_private.reviewers r where r.user_id=(select auth.uid())))
 with check (app_private.active_journey_draft(draft_id) and status in ('approved','rejected') and reviewer_id=(select auth.uid()) and owner_id<>(select auth.uid()) and exists(select 1 from app_private.reviewers r where r.user_id=(select auth.uid())));

-- Lock the draft before snapshot creation; do not trust client-supplied generation.
create function app_private.stamp_submission_generation() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 select d.publication_generation into new.publication_generation from app_private.place_drafts d
 where d.id=new.draft_id and d.owner_id=auth.uid() and d.deleted_at is null for update;
 if not found then raise exception 'Draft unavailable' using errcode='42501'; end if;
 return new;
end $$;
revoke all on function app_private.stamp_submission_generation() from public,anon,authenticated;
create trigger a_submission_generation before insert on app_private.place_submissions for each row execute function app_private.stamp_submission_generation();

-- Preserve existing reviewer authentication and serialize approval with owner controls.
create or replace function app_private.prototype_publish_owner_approval() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare v_generation bigint; v_deleted timestamptz;
begin
 if old.status <> 'pending' or new.status not in ('approved','rejected') then return new; end if;
 if auth.uid() is null or new.reviewer_id is distinct from auth.uid() or new.owner_id=auth.uid()
    or not exists(select 1 from app_private.reviewers where user_id=auth.uid()) then
   raise exception 'Reviewer required' using errcode='42501';
 end if;
 select d.publication_generation,d.deleted_at into v_generation,v_deleted from app_private.place_drafts d where d.id=new.draft_id for update;
 if not found or v_deleted is not null then raise exception 'Draft unavailable' using errcode='42501'; end if;
 if new.status='rejected' then return new; end if;
 if new.publication_generation is distinct from v_generation then raise exception 'Submission withdrawn' using errcode='P0001'; end if;
 update app_private.owner_catalog_places set visible=false where draft_id=new.draft_id and visible;
 insert into app_private.owner_catalog_places(submission_id,draft_id,owner_id,name,category,address,description,hours)
 values(new.id,new.draft_id,new.owner_id,new.name,new.category,new.address,new.description,new.hours);
 return new;
end $$;

create or replace function app_private.prototype_owner_unpublish(p_id uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare v_draft uuid; v_changed boolean;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select p.draft_id into v_draft from app_private.owner_catalog_places p where p.id=p_id and p.owner_id=auth.uid() and p.visible;
 if not found then return false; end if;
 perform 1 from app_private.place_drafts d where d.id=v_draft and d.owner_id=auth.uid() and d.deleted_at is null for update;
 if not found then return false; end if;
 update app_private.owner_catalog_places set visible=false where id=p_id and owner_id=auth.uid() and visible returning true into v_changed;
 if v_changed then update app_private.place_drafts set publication_generation=publication_generation+1 where id=v_draft; end if;
 return coalesce(v_changed,false);
end $$;

-- Only the owner can hide this one place. All historical rows are retained.
create or replace function public.journey_draft_delete(p_id uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 select d.id into v_id from app_private.place_drafts d where d.id=p_id and d.owner_id=auth.uid() and d.deleted_at is null for update;
 if not found then return false; end if;
 if exists(select 1 from app_private.owner_catalog_places p where p.draft_id=v_id and p.owner_id<>auth.uid())
    or exists(select 1 from app_private.place_submissions s where s.draft_id=v_id and s.owner_id<>auth.uid()) then
  raise exception 'Inconsistent place ownership' using errcode='23514';
 end if;
 update app_private.place_drafts set deleted_at=clock_timestamp(),publication_generation=publication_generation+1 where id=v_id;
 update app_private.owner_catalog_places set visible=false where draft_id=v_id and owner_id=auth.uid() and visible;
 return true;
end $$;
revoke all on function public.journey_draft_delete(uuid) from public,anon,authenticated;
grant execute on function public.journey_draft_delete(uuid) to authenticated;
commit;
