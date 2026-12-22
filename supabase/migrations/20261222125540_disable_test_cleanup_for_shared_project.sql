-- Transitional safety guard for the existing shared project. No data is deleted.
-- Existing marks and example data are retained; new users are never auto-marked.
-- This does NOT create backups or make the application production-ready.
begin;
create or replace function yn_test.mark_account() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin return new; end $$;
revoke all on function yn_test.mark_account() from public,anon,authenticated;
create or replace function yn_test.remove_all() returns void
language plpgsql security invoker set search_path=pg_catalog as $$
begin raise exception 'Test cleanup disabled on shared project' using errcode='55000'; end $$;
create or replace function yn_test.remove_all_without_demo() returns void
language plpgsql security invoker set search_path=pg_catalog as $$
begin raise exception 'Test cleanup disabled on shared project' using errcode='55000'; end $$;
create or replace function yn_test.remove_db_data() returns void
language plpgsql security invoker set search_path=pg_catalog as $$
begin raise exception 'Test cleanup disabled on shared project' using errcode='55000'; end $$;
revoke all on function yn_test.remove_all(),yn_test.remove_all_without_demo(),yn_test.remove_db_data() from public,anon,authenticated;
commit;
