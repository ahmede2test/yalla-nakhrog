-- Isolated test environment only. NOLOGIN until a separately managed credential is configured.
begin;
create role yn_account_staging nologin nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
grant usage on schema app_private to yn_account_staging;
grant select, insert, delete on app_private.staging_sessions to yn_account_staging;
create policy yn_account_staging_sessions on app_private.staging_sessions
 for all to yn_account_staging using (true) with check (true);
grant execute on function app_private.consume_staging_signin_quota() to yn_account_staging;
-- Locks the account for the duration of the caller's transaction, preventing a
-- concurrent password update between checking and storing the site session.
create function app_private.staging_lock_user_if_unchanged(p_user_id uuid,p_started_at timestamptz)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform 1 from auth.users where id=p_user_id for share;
 if not found then return false; end if;
 return not exists(select 1 from app_private.staging_password_changes where user_id=p_user_id and changed_at >= p_started_at);
end $$;
revoke all on function app_private.staging_lock_user_if_unchanged(uuid,timestamptz) from public, anon, authenticated;
grant execute on function app_private.staging_lock_user_if_unchanged(uuid,timestamptz) to yn_account_staging;
commit;
