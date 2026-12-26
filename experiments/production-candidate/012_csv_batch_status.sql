-- EXPERIMENT ONLY. Never apply to a shared or production project.
-- Depends on 001-011 candidate experiments and independently verified JWTs.
-- A committed marker proves only that a transaction using this importer's
-- batch ID committed; it does not prove an import occurred, its contents, or
-- number of rows. Candidate 008 lets an authorized importer insert markers
-- directly, so this must NOT be used as a receipt or production feature.
-- A missing marker is NOT proof of failure (transaction may be in flight or
-- the caller may be reading a stale replica). Do not retry automatically.
begin;
create function yn_owner_candidate.candidate_csv_batch_status(p_batch uuid)
 returns text language plpgsql stable security invoker set search_path=pg_catalog as $$
begin
 if auth.uid() is null or (auth.jwt()->>'aal') is distinct from 'aal2'
  or not yn_owner_candidate.candidate_session_password_ready()
  or not exists(select 1 from yn_owner_candidate.csv_importers a where a.user_id=auth.uid())
 then raise exception 'not authorized' using errcode='42501'; end if;
 if p_batch is null then raise exception 'invalid batch' using errcode='22023'; end if;
 if exists(select 1 from yn_owner_candidate.csv_import_batches b where b.owner_id=auth.uid() and b.batch_id=p_batch)
 then return 'committed'; end if;
 return 'unresolved';
end $$;
revoke all on function yn_owner_candidate.candidate_csv_batch_status(uuid) from public, anon, authenticated;
grant execute on function yn_owner_candidate.candidate_csv_batch_status(uuid) to authenticated;
commit;
