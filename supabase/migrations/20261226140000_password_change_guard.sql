-- Password-change guard: a temporary password assigned directly in SQL
-- must never unlock a must_change account on the next login.
--
-- Background: app.on_user() fired on ANY auth.users.encrypted_password
-- change and set pw_changed_at. Resetting an invited/admin account's
-- temporary password with a direct UPDATE (e.g. via the SQL editor while
-- bootstrapping the first admin) therefore made the very next login
-- satisfy yn_complete_password_change's "session created after
-- pw_changed_at" check, silently unlocking the account without the user
-- ever changing the temporary password through the site.
--
-- Fix: only a password change performed through Supabase Auth itself
-- (GoTrue connects as supabase_auth_admin) advances pw_changed_at. A
-- direct-SQL change sets pw_changed_at to null, so
-- yn_complete_password_change raises and the account stays locked at the
-- "change your temporary password" gate until the user changes it through
-- the site (which goes through the Auth API and then unlocks on the
-- following fresh login, together with the site's marker cookie).
-- Failing closed here is safe: the gate always offers the change form.
--
-- Apply once to the production database (SQL editor / migration runner).
-- This file replaces only the trigger function; no data is changed.
-- To re-lock one specific account that still uses a SQL-assigned
-- temporary password, run manually afterwards (adjust the email):
--   update app.accounts set must_change = true, pw_changed_at = null
--   where user_id = (select id from auth.users where email = '...');
-- then that user signs in, is stopped at the change gate, changes the
-- password on the site, and signs in again to unlock.

create or replace function app.on_user()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
 if tg_op='INSERT' then
  insert into app.accounts(user_id, must_change)
  values(new.id, coalesce(new.raw_user_meta_data->>'must_change','') = 'true');
 elsif new.encrypted_password is distinct from old.encrypted_password then
  if session_user = 'supabase_auth_admin' then
   update app.accounts
    set must_change=true, pw_version=pw_version+1, pw_changed_at=clock_timestamp()
    where user_id=new.id;
  else
   update app.accounts
    set must_change=true, pw_version=pw_version+1, pw_changed_at=null
    where user_id=new.id;
  end if;
  delete from auth.sessions where user_id=new.id;
 end if;
 return new;
end $function$;
