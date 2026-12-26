-- LOCAL EXPERIMENT ONLY: not compatible with the observed production `app` schema.
-- Requires 001-004. JWT/MFA/password gates, owner deletion and concurrent access
-- are simulated or incomplete. Do not deploy to shared or production databases.
begin;
create role yn_candidate_publisher nologin noinherit;
grant usage on schema yn_owner_candidate to yn_candidate_publisher, anon;
create table yn_owner_candidate.publications (
 draft_id uuid primary key references yn_owner_candidate.drafts(id) on delete restrict,
 submission_id uuid not null unique references yn_owner_candidate.submissions(id) on delete restrict,
 name text not null,
 category text not null,
 address text not null,
 phone text not null,
 hours text not null,
 description text not null,
 published_at timestamptz not null
);
alter table yn_owner_candidate.publications enable row level security;
alter table yn_owner_candidate.publications force row level security;
revoke all on yn_owner_candidate.publications from public,anon,authenticated;
-- The public reader sees only the explicitly selected fields, never owner or reviewer data.
grant select (draft_id,name,category,address,phone,hours,description,published_at) on yn_owner_candidate.publications to anon,authenticated;
create policy publication_public_read on yn_owner_candidate.publications for select to anon,authenticated using (true);
grant select,insert,update on yn_owner_candidate.publications to yn_candidate_publisher;
create policy publication_writer on yn_owner_candidate.publications for all to yn_candidate_publisher using (true) with check (true);
create function yn_owner_candidate.publish_reviewed_snapshot() returns trigger
 language plpgsql security definer set search_path = pg_catalog, yn_owner_candidate as $$
begin
 if old.status='pending' and new.status='approved' then
  insert into yn_owner_candidate.publications(draft_id,submission_id,name,category,address,phone,hours,description,published_at)
  values(new.draft_id,new.id,new.name,new.category,new.address,new.phone,new.hours,new.description,new.reviewed_at)
  on conflict(draft_id) do update set submission_id=excluded.submission_id,name=excluded.name,
   category=excluded.category,address=excluded.address,phone=excluded.phone,hours=excluded.hours,
   description=excluded.description,published_at=excluded.published_at;
 end if;
 return new;
end $$;
alter function yn_owner_candidate.publish_reviewed_snapshot() owner to yn_candidate_publisher;
revoke all on function yn_owner_candidate.publish_reviewed_snapshot() from public,anon,authenticated;
create trigger publish_on_approval after update of status on yn_owner_candidate.submissions
 for each row execute function yn_owner_candidate.publish_reviewed_snapshot();
commit;
