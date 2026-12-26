-- EXPERIMENT ONLY. NOT FOR SUPABASE OR PRODUCTION.
-- Depends on candidate 001-009. A locally simulated building block, NOT a
-- complete login/password flow. No real Supabase Auth verification, provider
-- session creation, session revocation, security review, or concurrency test.
-- A trusted SERVER, not the browser, must record DB time *before* performing
-- genuine provider password authentication, verify the returned user and
-- signed token/session, then call the restricted binder in the same trusted
-- workflow. No implementation of that workflow or role grants exists here.
-- A naive hook that attaches the latest generation on every token refresh is
-- unsafe: it could renew an old session after a password reset.
begin;
alter table yn_owner_candidate.password_gate add column password_changed_at timestamptz not null default clock_timestamp();
create or replace function yn_owner_candidate.lock_gate_on_auth_password_change() returns trigger
 language plpgsql security definer set search_path=pg_catalog as $$
begin
 if tg_op='INSERT' or new.encrypted_password is distinct from old.encrypted_password then
  insert into yn_owner_candidate.password_gate(user_id,must_change,password_generation,password_changed_at)
   values(new.id,true,1,clock_timestamp())
  on conflict (user_id) do update
   set must_change=true,
       password_generation=yn_owner_candidate.password_gate.password_generation+1,
       password_changed_at=clock_timestamp();
 end if;
 return new;
end $$;
revoke all on function yn_owner_candidate.lock_gate_on_auth_password_change() from public, anon, authenticated;
create table yn_owner_candidate.session_bindings(
 session_id uuid primary key,
 user_id uuid not null references auth.users(id) on delete restrict,
 password_generation bigint not null check(password_generation>=1),
 created_at timestamptz not null default clock_timestamp()
);
alter table yn_owner_candidate.session_bindings enable row level security;
alter table yn_owner_candidate.session_bindings force row level security;
revoke all on yn_owner_candidate.session_bindings from public, anon, authenticated;
grant select (session_id,user_id,password_generation) on yn_owner_candidate.session_bindings to authenticated;
create policy session_binding_read_own on yn_owner_candidate.session_bindings for select to authenticated
 using (user_id=(select auth.uid()));
-- Invocation is deliberately unavailable to anon/authenticated and no server
-- role is granted here. Input must never be accepted on trust from a client.
create function yn_owner_candidate.candidate_bind_session(p_user uuid,p_session uuid,p_login_started_at timestamptz)
 returns boolean language plpgsql security invoker set search_path=pg_catalog as $$
declare gen bigint; changed_at timestamptz; bound uuid;
begin
 if p_user is null or p_session is null or p_login_started_at is null
   or p_login_started_at>clock_timestamp()
   or p_login_started_at<clock_timestamp()-interval '5 minutes' then return false; end if;
 -- Serialize binding against a password update's gate-row update. If a reset
 -- commits first, the start timestamp rejects; if it commits afterward, the
 -- version in this binding becomes stale.
 select password_generation,password_changed_at into gen,changed_at
   from yn_owner_candidate.password_gate where user_id=p_user for share;
 if not found or gen<1 or changed_at>=p_login_started_at then return false; end if;
 insert into yn_owner_candidate.session_bindings(session_id,user_id,password_generation)
  values(p_session,p_user,gen) on conflict(session_id) do nothing returning session_id into bound;
 return bound is not null;
end $$;
revoke all on function yn_owner_candidate.candidate_bind_session(uuid,uuid,timestamptz) from public, anon, authenticated;
-- The JWT session_id must come from a provider-verified token and match the
-- server-bound generation. This replaces the earlier unimplemented custom claim
-- idea; direct and stale sessions do not match. It does not cover legacy APIs.
create or replace function yn_owner_candidate.candidate_session_password_ready() returns boolean
 language sql stable security invoker set search_path=pg_catalog as $$
 select exists(
  select 1 from yn_owner_candidate.password_gate g
   join yn_owner_candidate.session_bindings s on s.user_id=g.user_id and s.password_generation=g.password_generation
   where g.user_id=auth.uid() and not g.must_change
     and s.session_id::text=(auth.jwt()->>'session_id')
 );
$$;
revoke all on function yn_owner_candidate.candidate_session_password_ready() from public, anon, authenticated;
grant execute on function yn_owner_candidate.candidate_session_password_ready() to authenticated;
commit;
