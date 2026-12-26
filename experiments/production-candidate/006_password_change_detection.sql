-- EXPERIMENT ONLY. NEVER APPLY TO SUPABASE OR PRODUCTION AS WRITTEN.
-- Detects Auth password changes; it does NOT implement the trusted unlock,
-- session revocation, production authentication, backfill, concurrency-safe
-- transitions or account administration. It is NOT a complete password gate.
-- Supabase auth schema permissions and owner/BYPASSRLS must be independently
-- reviewed in a disposable REAL Supabase environment before any deployment.
begin;
alter table yn_owner_candidate.password_gate add column password_generation bigint not null default 0
 check (password_generation >= 0);
-- Changes to password are always fail-closed, including a dashboard reset.
-- Inserts create a gate before the auth.users transaction commits. Existing
-- users without a row remain fail-closed; this does not perform a backfill.
create function yn_owner_candidate.lock_gate_on_auth_password_change() returns trigger
 language plpgsql security definer set search_path=pg_catalog as $$
begin
 if tg_op='INSERT' or new.encrypted_password is distinct from old.encrypted_password then
  insert into yn_owner_candidate.password_gate(user_id,must_change,password_generation)
   values(new.id,true,1)
  on conflict (user_id) do update
   set must_change=true,
       password_generation=yn_owner_candidate.password_gate.password_generation+1;
 end if;
 return new;
end $$;
revoke all on function yn_owner_candidate.lock_gate_on_auth_password_change() from public, anon, authenticated;
create trigger candidate_auth_password_gate_insert after insert on auth.users
 for each row execute function yn_owner_candidate.lock_gate_on_auth_password_change();
create trigger candidate_auth_password_gate_update after update of encrypted_password on auth.users
 for each row execute function yn_owner_candidate.lock_gate_on_auth_password_change();
commit;
