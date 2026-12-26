-- EXPERIMENT ONLY: incomplete and never deploy. The trusted transition after a
-- verified password change, token revocation and full application coverage are NOT implemented.
begin;
create table yn_owner_candidate.password_gate (
 user_id uuid primary key references auth.users(id) on delete restrict,
 must_change boolean not null default true
);
alter table yn_owner_candidate.password_gate enable row level security;
alter table yn_owner_candidate.password_gate force row level security;
revoke all on yn_owner_candidate.password_gate from public, anon, authenticated;
grant select (user_id,must_change) on yn_owner_candidate.password_gate to authenticated;
create policy password_gate_read_own on yn_owner_candidate.password_gate for select to authenticated using (user_id=(select auth.uid()));
-- RESTRICTIVE policies combine with the existing owner-only policies, and fail
-- closed if no gate row exists. They do not protect other tables or RPCs.
create policy password_gate_draft_read on yn_owner_candidate.drafts as restrictive for select to authenticated using (exists(select 1 from yn_owner_candidate.password_gate g where g.user_id=(select auth.uid()) and not g.must_change));
create policy password_gate_draft_insert on yn_owner_candidate.drafts as restrictive for insert to authenticated with check (exists(select 1 from yn_owner_candidate.password_gate g where g.user_id=(select auth.uid()) and not g.must_change));
create policy password_gate_draft_update on yn_owner_candidate.drafts as restrictive for update to authenticated using (exists(select 1 from yn_owner_candidate.password_gate g where g.user_id=(select auth.uid()) and not g.must_change)) with check (exists(select 1 from yn_owner_candidate.password_gate g where g.user_id=(select auth.uid()) and not g.must_change));
commit;
