-- Test-project only; never invoke if an unreviewed storage or schema exists.
begin;
alter function yn_test.remove_all() rename to remove_db_data;
revoke all on function yn_test.remove_db_data() from public,anon,authenticated;
create function yn_test.remove_all() returns void language plpgsql security invoker set search_path=pg_catalog as $$ begin
if exists(select 1 from storage.objects) then raise exception 'Storage objects exist; cleanup is not supported until storage deletion is implemented'; end if;
if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app_private' and c.relkind in ('r','p') and c.relname not in ('catalog_events','catalog_places','draft_branches','draft_images','draft_offers','editorial_editors','editorial_place_candidates','editorial_review_events','editorial_submissions','place_drafts','place_submissions','review_events','reviewers','staging_password_changes','staging_sessions','staging_signin_guard','submission_extras','submission_images','user_request_limits')) then raise exception 'Unsupported new app table; update cleanup before proceeding'; end if;
perform yn_test.remove_db_data(); end $$;
revoke all on function yn_test.remove_all() from public,anon,authenticated;
commit;
