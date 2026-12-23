-- EXPERIMENT ONLY. NOT FOR SUPABASE OR PRODUCTION.
-- CAS is only a building block: it does not verify a password change, authenticate
-- the caller, revoke sessions or prove that the generation was obtained safely.
-- No application role is granted EXECUTE. The caller must be designed and reviewed.
begin;
create function yn_owner_candidate.candidate_gate_cas_unlock(p_user uuid,p_generation bigint) returns boolean
 language plpgsql security invoker set search_path=pg_catalog as $$
declare affected integer;
begin
 if p_user is null or p_generation is null or p_generation < 1 then return false; end if;
 update yn_owner_candidate.password_gate
    set must_change=false
  where user_id=p_user and must_change and password_generation=p_generation;
 get diagnostics affected = row_count;
 return affected=1;
end $$;
revoke all on function yn_owner_candidate.candidate_gate_cas_unlock(uuid,bigint) from public, anon, authenticated;
commit;
