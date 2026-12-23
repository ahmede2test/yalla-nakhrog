-- LOCAL EXPERIMENT ONLY. Incompatible with production app schema. Simulated
-- identity and password gate; real JWT, session revocation and races unverified.
begin;
grant usage on schema auth to yn_candidate_publisher;
grant execute on function auth.uid() to yn_candidate_publisher;
grant select (id,owner_id,deleted_at), update (deleted_at) on yn_owner_candidate.drafts to yn_candidate_publisher;
create policy publication_worker_draft_read on yn_owner_candidate.drafts for select to yn_candidate_publisher using (true);
create policy publication_worker_draft_update on yn_owner_candidate.drafts for update to yn_candidate_publisher using (true) with check (true);
grant select (user_id,must_change) on yn_owner_candidate.password_gate to yn_candidate_publisher;
create policy publication_worker_gate_read on yn_owner_candidate.password_gate for select to yn_candidate_publisher using (true);
grant select (draft_id,status) on yn_owner_candidate.submissions to yn_candidate_publisher;
create policy publication_worker_submission_read on yn_owner_candidate.submissions for select to yn_candidate_publisher using (true);
grant delete on yn_owner_candidate.publications to yn_candidate_publisher;

-- Lock the draft when publishing so a soft delete and approval cannot both
-- commit while leaving an approved snapshot visible for a deleted draft.
create or replace function yn_owner_candidate.publish_reviewed_snapshot() returns trigger
 language plpgsql security definer set search_path=pg_catalog,yn_owner_candidate as $$
declare removed_at timestamptz;
begin
 if old.status='pending' and new.status='approved' then
  select deleted_at into removed_at from yn_owner_candidate.drafts where id=new.draft_id for update;
  if not found or removed_at is not null then
   raise exception 'draft unavailable' using errcode='P0001';
  end if;
  insert into yn_owner_candidate.publications(draft_id,submission_id,name,category,address,phone,hours,description,published_at)
  values(new.draft_id,new.id,new.name,new.category,new.address,new.phone,new.hours,new.description,new.reviewed_at)
  on conflict(draft_id) do update set submission_id=excluded.submission_id,name=excluded.name,
   category=excluded.category,address=excluded.address,phone=excluded.phone,hours=excluded.hours,
   description=excluded.description,published_at=excluded.published_at;
 end if;
 return new;
end $$;

create table yn_owner_candidate.deletion_audit (
 id bigint generated always as identity primary key,
 draft_id uuid not null references yn_owner_candidate.drafts(id) on delete restrict,
 actor_id uuid not null references auth.users(id) on delete restrict,
 deleted_at timestamptz not null default now()
);
alter table yn_owner_candidate.deletion_audit enable row level security;
alter table yn_owner_candidate.deletion_audit force row level security;
revoke all on yn_owner_candidate.deletion_audit from public,anon,authenticated;
grant insert on yn_owner_candidate.deletion_audit to yn_candidate_publisher;
grant usage on sequence yn_owner_candidate.deletion_audit_id_seq to yn_candidate_publisher;
create policy deletion_writer on yn_owner_candidate.deletion_audit for insert to yn_candidate_publisher with check(true);

create function yn_owner_candidate.unpublish_deleted_draft() returns trigger
 language plpgsql security definer set search_path=pg_catalog,yn_owner_candidate as $$
begin
 if old.deleted_at is null and new.deleted_at is not null then
  delete from yn_owner_candidate.publications where draft_id=new.id;
 end if;
 return new;
end $$;
alter function yn_owner_candidate.unpublish_deleted_draft() owner to yn_candidate_publisher;
revoke all on function yn_owner_candidate.unpublish_deleted_draft() from public,anon,authenticated;
create trigger unpublish_on_delete after update of deleted_at on yn_owner_candidate.drafts
 for each row execute function yn_owner_candidate.unpublish_deleted_draft();

-- This is a local experiment; a verified provider session and reliable gate are
-- prerequisites that are NOT implemented by the simulated auth.uid() here.
create function yn_owner_candidate.delete_own_draft(target uuid) returns void
 language plpgsql security definer set search_path=pg_catalog,yn_owner_candidate as $$
declare caller uuid := auth.uid();
begin
 if caller is null or not exists (select 1 from yn_owner_candidate.password_gate where user_id=caller and not must_change) then
  raise exception 'not available' using errcode='42501';
 end if;
 perform 1 from yn_owner_candidate.drafts where id=target and owner_id=caller and deleted_at is null for update;
 if not found then raise exception 'not available' using errcode='42501'; end if;
 if exists(select 1 from yn_owner_candidate.submissions where draft_id=target and status='pending') then
  raise exception 'pending review' using errcode='P0001';
 end if;
 update yn_owner_candidate.drafts set deleted_at=clock_timestamp() where id=target;
 insert into yn_owner_candidate.deletion_audit(draft_id,actor_id) values(target,caller);
end $$;
alter function yn_owner_candidate.delete_own_draft(uuid) owner to yn_candidate_publisher;
revoke all on function yn_owner_candidate.delete_own_draft(uuid) from public,anon,authenticated;
grant execute on function yn_owner_candidate.delete_own_draft(uuid) to authenticated;
commit;
