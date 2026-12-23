-- EXPERIMENT ONLY: incomplete, no reviewer decisions/publication, not for deployment.
-- This local model accepts immutable owner snapshots only; missing password gate
-- fails closed. It does not implement trusted password change or cover other APIs.
begin;
create table yn_owner_candidate.submissions (
 id uuid primary key default gen_random_uuid(),
 draft_id uuid not null references yn_owner_candidate.drafts(id) on delete restrict,
 owner_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
 name text not null,
 category text not null,
 address text not null,
 phone text not null,
 hours text not null,
 description text not null,
 status text not null default 'pending' check (status = 'pending'),
 submitted_at timestamptz not null default now()
);
create unique index one_pending_submission_per_draft on yn_owner_candidate.submissions(draft_id);
alter table yn_owner_candidate.submissions enable row level security;
alter table yn_owner_candidate.submissions force row level security;
revoke all on yn_owner_candidate.submissions from public, anon, authenticated;
grant select (id,draft_id,owner_id,name,category,address,phone,hours,description,status,submitted_at) on yn_owner_candidate.submissions to authenticated;
grant insert (draft_id) on yn_owner_candidate.submissions to authenticated;
create policy submission_owner_read on yn_owner_candidate.submissions for select to authenticated
 using (owner_id=(select auth.uid()));
create policy submission_owner_insert on yn_owner_candidate.submissions for insert to authenticated
 with check (owner_id=(select auth.uid()));
create policy submission_password_read on yn_owner_candidate.submissions as restrictive for select to authenticated
 using (exists(select 1 from yn_owner_candidate.password_gate g where g.user_id=(select auth.uid()) and not g.must_change));
create policy submission_password_insert on yn_owner_candidate.submissions as restrictive for insert to authenticated
 with check (exists(select 1 from yn_owner_candidate.password_gate g where g.user_id=(select auth.uid()) and not g.must_change));
-- Invoker access and draft RLS enforce ownership and gate; no caller can choose
-- snapshot fields, owner, state, or timestamp through column-level privileges.
create function yn_owner_candidate.snapshot_owner_draft() returns trigger
 language plpgsql security invoker set search_path = pg_catalog, yn_owner_candidate as $$
declare d yn_owner_candidate.drafts%rowtype;
begin
 select name, category, address, phone, hours, description
 into d.name, d.category, d.address, d.phone, d.hours, d.description
 from yn_owner_candidate.drafts where id=new.draft_id;
 if not found then raise exception 'draft unavailable' using errcode='42501'; end if;
 new.owner_id := auth.uid();
 new.name := d.name; new.category := d.category; new.address := d.address;
 new.phone := d.phone; new.hours := d.hours; new.description := d.description;
 return new;
end $$;
revoke all on function yn_owner_candidate.snapshot_owner_draft() from public, anon, authenticated;
create trigger submission_snapshot before insert on yn_owner_candidate.submissions
 for each row execute function yn_owner_candidate.snapshot_owner_draft();
commit;
