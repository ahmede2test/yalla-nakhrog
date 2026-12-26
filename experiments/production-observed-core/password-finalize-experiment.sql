-- LOCAL EXPERIMENT ONLY. This does not verify passwords, JWT signatures, user
-- identity, CAPTCHA or MFA. Never deploy or grant to application roles. The
-- caller would have to prove the actual password change and fresh identity via
-- an independently verified provider connection, and supply trusted DB time.
-- Superuser-like fixture privileges here are not a production role design.
begin;
create function app.experimental_finalize_password(
 p_user uuid,p_session uuid,p_login_started_at timestamptz,p_expected_version integer
) returns boolean language plpgsql security invoker set search_path='' as $$
declare account app.accounts%rowtype; s auth.sessions%rowtype;
begin
 if p_user is null or p_session is null or p_login_started_at is null or
    p_expected_version is null or p_expected_version < 1 then return false; end if;
 -- Mirror trigger order: a password update first locks auth.users, then the
 -- account and its sessions. This only describes intent, not a proven race fix.
 perform 1 from auth.users where id=p_user for update;
 if not found then return false; end if;
 select * into account from app.accounts where user_id=p_user for update;
 if not found or account.must_change is not true or account.pw_version<>p_expected_version
    or p_login_started_at<account.pw_changed_at or p_login_started_at>clock_timestamp() then return false; end if;
 select * into s from auth.sessions where id=p_session and user_id=p_user for update;
 if not found or s.created_at<p_login_started_at or s.created_at<account.pw_changed_at
    or s.created_at>clock_timestamp() then return false; end if;
 update app.accounts set must_change=false where user_id=p_user and must_change=true and pw_version=p_expected_version;
 return found;
end $$;
revoke all on function app.experimental_finalize_password(uuid,uuid,timestamptz,integer) from public;
commit;
