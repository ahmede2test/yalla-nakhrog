-- Admin MFA guard: an admin account that has enrolled a verified TOTP
-- factor may only use privileged RPCs from an aal2 session.
--
-- app.fresh_account_id already verifies account, role, must_change and
-- session freshness for every live yn_* function. This adds: when the
-- caller is an admin AND has a verified MFA factor, the JWT assurance
-- level must be aal2. An admin without an enrolled factor is unaffected
-- (they enroll from /account, which does not go through this gate), so
-- applying this migration can never lock the sole admin out before
-- enrollment; after enrollment, password-only sessions are refused by
-- every yn_* function until the TOTP step-up completes on login.
--
-- Apply once to the production database after (or before) enabling MFA
-- enrollment in the app. No data is changed.

create or replace function app.fresh_account_id(p_roles text[])
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
 u uuid := auth.uid();
 sid uuid;
 is_admin boolean;
 has_verified_factor boolean;
begin
 if u is null then raise exception 'Forbidden' using errcode='42501'; end if;
 if auth.jwt()->>'session_id' ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
  sid := (auth.jwt()->>'session_id')::uuid;
 end if;
 perform 1 from app.accounts a
  join auth.sessions s on s.user_id = a.user_id
  where a.user_id = u and not a.must_change and a.role = any(p_roles)
    and sid is not null and s.id = sid and s.created_at >= a.pw_changed_at;
 if not found then raise exception 'Forbidden' using errcode='42501'; end if;
 select a.role = 'admin' into is_admin from app.accounts a where a.user_id = u;
 if is_admin then
  select exists (
   select 1 from auth.mfa_factors f
   where f.user_id = u and f.status = 'verified'
  ) into has_verified_factor;
  if has_verified_factor and coalesce(auth.jwt()->>'aal','aal1') <> 'aal2' then
   raise exception 'Forbidden' using errcode='42501';
  end if;
 end if;
 return u;
end $function$;
