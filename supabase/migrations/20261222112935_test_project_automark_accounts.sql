-- TEST PROJECT ONLY: every identity in this isolated project is test data.
begin;
create or replace function yn_test.mark_account() returns trigger language plpgsql security definer set search_path=pg_catalog as $$ begin insert into yn_test.accounts(user_id) values(new.id); return new; end $$;
revoke all on function yn_test.mark_account() from public,anon,authenticated;
insert into yn_test.accounts(user_id) select id from auth.users on conflict do nothing;
insert into yn_test.drafts(draft_id) select d.id from app_private.place_drafts d join yn_test.accounts a on a.user_id=d.owner_id on conflict do nothing;
insert into yn_test.candidates(candidate_id) select c.id from app_private.editorial_place_candidates c join yn_test.accounts a on a.user_id=c.owner_id on conflict do nothing;
commit;
