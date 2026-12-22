-- Isolated staging only. Applying this logs out all existing site sessions.
-- Requires reviewed privileges on auth.users; do not apply to production without testing.
begin;
delete from app_private.staging_sessions;
alter table app_private.staging_sessions add column user_id uuid not null references auth.users(id) on delete cascade;
create index staging_sessions_user_id on app_private.staging_sessions(user_id);
create table app_private.staging_password_changes (
 user_id uuid primary key references auth.users(id) on delete cascade,
 changed_at timestamptz not null
);
alter table app_private.staging_password_changes enable row level security;
alter table app_private.staging_password_changes force row level security;
revoke all on app_private.staging_password_changes from public, anon, authenticated;
create function app_private.revoke_staging_sessions_after_password_change() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.encrypted_password is distinct from old.encrypted_password then
  insert into app_private.staging_password_changes(user_id,changed_at) values(new.id,clock_timestamp())
   on conflict (user_id) do update set changed_at=excluded.changed_at;
  delete from app_private.staging_sessions where user_id=new.id;
 end if;
 return new;
end $$;
revoke all on function app_private.revoke_staging_sessions_after_password_change() from public, anon, authenticated;
create trigger yn_revoke_sessions_after_password_change after update of encrypted_password on auth.users
 for each row execute function app_private.revoke_staging_sessions_after_password_change();
commit;
