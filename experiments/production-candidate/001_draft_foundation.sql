-- EXPERIMENT ONLY. INCOMPLETE: do not deploy to any shared or production project.
-- No submissions, publication, reviewer management, deletion, or audit yet.
begin;
create schema yn_owner_candidate;
revoke all on schema yn_owner_candidate from public, anon, authenticated;
grant usage on schema yn_owner_candidate to authenticated;
create table yn_owner_candidate.drafts (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
 name text not null check (char_length(name) between 1 and 80 and char_length(btrim(name)) > 0 and strpos(name,chr(10))=0 and strpos(name,chr(13))=0 and strpos(name,chr(8232))=0 and strpos(name,chr(8233))=0),
 category text not null check (category in ('restaurant','cafe','entertainment')),
 address text not null default '' check (char_length(address)<=500),
 phone text not null default '' check (char_length(phone)<=32),
 hours text not null default '' check (char_length(hours)<=500),
 description text not null default '' check (char_length(description)<=1000),
 created_at timestamptz not null default now(),
 deleted_at timestamptz
);
alter table yn_owner_candidate.drafts enable row level security;
alter table yn_owner_candidate.drafts force row level security;
revoke all on yn_owner_candidate.drafts from public, anon, authenticated;
grant select (id,owner_id,name,category,address,phone,hours,description,created_at) on yn_owner_candidate.drafts to authenticated;
grant insert (name,category,address,phone,hours,description) on yn_owner_candidate.drafts to authenticated;
grant update (name,category,address,phone,hours,description) on yn_owner_candidate.drafts to authenticated;
create policy draft_read on yn_owner_candidate.drafts for select to authenticated using (owner_id=(select auth.uid()) and deleted_at is null);
create policy draft_insert on yn_owner_candidate.drafts for insert to authenticated with check (owner_id=(select auth.uid()) and deleted_at is null);
create policy draft_update on yn_owner_candidate.drafts for update to authenticated using (owner_id=(select auth.uid()) and deleted_at is null) with check (owner_id=(select auth.uid()) and deleted_at is null);
commit;
