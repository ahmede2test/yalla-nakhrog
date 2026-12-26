-- EXPERIMENT ONLY. DO NOT APPLY TO SHARED OR PRODUCTION SUPABASE.
-- Depends on 001-010. This function does NOT verify passwords, JWTs, CAPTCHA,
-- MFA or provider login. Its caller MUST independently perform trusted provider
-- verification and MUST be protected from callers supplying session IDs or
-- times. NO runtime role is granted execute. A compromised privileged caller
-- could unlock gates without a valid password change, so role/adapter review
-- and real concurrent provider tests are mandatory before any use.
begin;
create function yn_owner_candidate.candidate_finalize_password_change(
 p_user uuid,p_session uuid,p_login_started_at timestamptz,p_expected_generation bigint
) returns boolean language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if p_user is null or p_session is null or p_login_started_at is null
    or p_expected_generation is null or p_expected_generation<2 then return false; end if;
 -- A PL/pgSQL exception block is a subtransaction: on compare failure, roll
 -- back the just-created session binding rather than leaving an orphan binding.
 begin
  if not yn_owner_candidate.candidate_bind_session(p_user,p_session,p_login_started_at) then return false; end if;
  if not yn_owner_candidate.candidate_gate_cas_unlock(p_user,p_expected_generation) then
   raise exception 'candidate generation mismatch' using errcode='P7501';
  end if;
 exception when sqlstate 'P7501' then
  return false;
 end;
 return true;
end $$;
revoke all on function yn_owner_candidate.candidate_finalize_password_change(uuid,uuid,timestamptz,bigint) from public, anon, authenticated;
commit;
