-- EXPERIMENT ONLY. NOT FOR SUPABASE OR PRODUCTION.
-- Depends on 001-008. Missing provider hook, trusted unlock, refresh/session
-- revocation, complete coverage, production claim verification and race tests.
-- WARNING: issuing the latest generation into an old refreshed session can
-- revive that session after reset. Never deploy this intermediate model.
-- A trusted provider hook MUST place the current generation at the TOP LEVEL
-- of each verified JWT; user-editable metadata MUST NOT be accepted. Until such
-- a hook exists, these policies fail closed because the claim is absent.
-- Granting the owner read access to their generation is NOT an authorization
-- mechanism; it is safe only if the claim itself is cryptographically verified
-- by the provider/PostgREST and cannot be chosen by users.
begin;
grant select (password_generation) on yn_owner_candidate.password_gate to authenticated;
create function yn_owner_candidate.candidate_session_password_ready() returns boolean
 language sql stable security invoker set search_path=pg_catalog as $$
 select exists(
  select 1 from yn_owner_candidate.password_gate g
   where g.user_id=auth.uid() and not g.must_change
     and g.password_generation::text=(auth.jwt()->>'yn_password_generation')
 );
$$;
revoke all on function yn_owner_candidate.candidate_session_password_ready() from public, anon, authenticated;
grant execute on function yn_owner_candidate.candidate_session_password_ready() to authenticated;
create policy bound_generation_draft_read on yn_owner_candidate.drafts as restrictive for select to authenticated
 using (yn_owner_candidate.candidate_session_password_ready());
create policy bound_generation_draft_insert on yn_owner_candidate.drafts as restrictive for insert to authenticated
 with check (yn_owner_candidate.candidate_session_password_ready());
create policy bound_generation_draft_update on yn_owner_candidate.drafts as restrictive for update to authenticated
 using (yn_owner_candidate.candidate_session_password_ready()) with check (yn_owner_candidate.candidate_session_password_ready());
create policy bound_generation_submission_read on yn_owner_candidate.submissions as restrictive for select to authenticated
 using (yn_owner_candidate.candidate_session_password_ready());
create policy bound_generation_submission_insert on yn_owner_candidate.submissions as restrictive for insert to authenticated
 with check (yn_owner_candidate.candidate_session_password_ready());
create policy bound_generation_submission_update on yn_owner_candidate.submissions as restrictive for update to authenticated
 using (yn_owner_candidate.candidate_session_password_ready()) with check (yn_owner_candidate.candidate_session_password_ready());
create policy bound_generation_reviewer_read on yn_owner_candidate.reviewers as restrictive for select to authenticated
 using (yn_owner_candidate.candidate_session_password_ready());
create policy bound_generation_importer_read on yn_owner_candidate.csv_importers as restrictive for select to authenticated
 using (yn_owner_candidate.candidate_session_password_ready());
create policy bound_generation_batch_read on yn_owner_candidate.csv_import_batches as restrictive for select to authenticated
 using (yn_owner_candidate.candidate_session_password_ready());
create policy bound_generation_batch_insert on yn_owner_candidate.csv_import_batches as restrictive for insert to authenticated
 with check (yn_owner_candidate.candidate_session_password_ready());
commit;
