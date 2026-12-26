-- TEST PROJECT ONLY: do not apply to production. Test accounts must be created
-- with trusted app_metadata.is_test = true, never user_metadata. No grants to app roles.
begin;
create schema yn_test;
revoke all on schema yn_test from public,anon,authenticated;
create table yn_test.accounts (user_id uuid primary key references auth.users(id) on delete cascade);
create table yn_test.drafts (draft_id uuid primary key references app_private.place_drafts(id) on delete cascade);
create table yn_test.candidates (candidate_id uuid primary key references app_private.editorial_place_candidates(id) on delete cascade);
revoke all on all tables in schema yn_test from public,anon,authenticated;
alter table yn_test.accounts enable row level security; alter table yn_test.accounts force row level security;
alter table yn_test.drafts enable row level security; alter table yn_test.drafts force row level security;
alter table yn_test.candidates enable row level security; alter table yn_test.candidates force row level security;
create function yn_test.mark_account() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.raw_app_meta_data @> '{"is_test":true}'::jsonb then insert into yn_test.accounts(user_id) values(new.id); end if;
 return new;
end $$;
revoke all on function yn_test.mark_account() from public,anon,authenticated;
create trigger yn_test_account after insert on auth.users for each row execute function yn_test.mark_account();
create function yn_test.mark_root() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if exists(select 1 from yn_test.accounts where user_id=new.owner_id) then
  if tg_table_name='place_drafts' then insert into yn_test.drafts values(new.id);
  elsif tg_table_name='editorial_place_candidates' then insert into yn_test.candidates values(new.id); end if;
 end if;
 return new;
end $$;
revoke all on function yn_test.mark_root() from public,anon,authenticated;
create trigger yn_test_draft after insert on app_private.place_drafts for each row execute function yn_test.mark_root();
create trigger yn_test_candidate after insert on app_private.editorial_place_candidates for each row execute function yn_test.mark_root();
-- Deliberately invoker-only. An unprivileged site user cannot run this; do not
-- add execute grants or make it SECURITY DEFINER. FK failures abort atomically.
-- Test photos are DB bytea, NOT storage objects. Storage needs a separate
-- reviewed cleanup path if it is added in future.
create function yn_test.remove_all() returns void language plpgsql security invoker set search_path=pg_catalog as $$
begin
 -- Refuse changes to real records reviewed or published by a test account.
 if exists(select 1 from app_private.place_submissions s where s.reviewer_id in (select user_id from yn_test.accounts) and s.draft_id not in (select draft_id from yn_test.drafts))
 or exists(select 1 from app_private.editorial_submissions s where s.reviewer_id in (select user_id from yn_test.accounts) and s.candidate_id not in (select candidate_id from yn_test.candidates))
 or exists(select 1 from app_private.catalog_places p join app_private.editorial_submissions s on s.id=p.submission_id where p.published_by in (select user_id from yn_test.accounts) and s.candidate_id not in (select candidate_id from yn_test.candidates))
 then raise exception 'Test identity is linked to an unmarked record; no data deleted'; end if;
 delete from app_private.catalog_events where catalog_id in (select p.id from app_private.catalog_places p join app_private.editorial_submissions s on s.id=p.submission_id where s.candidate_id in (select candidate_id from yn_test.candidates));
 delete from app_private.catalog_places where submission_id in (select id from app_private.editorial_submissions where candidate_id in (select candidate_id from yn_test.candidates));
 delete from app_private.editorial_review_events where submission_id in (select id from app_private.editorial_submissions where candidate_id in (select candidate_id from yn_test.candidates));
 delete from app_private.editorial_submissions where candidate_id in (select candidate_id from yn_test.candidates);
 delete from app_private.editorial_place_candidates where id in (select candidate_id from yn_test.candidates);
 delete from app_private.review_events where submission_id in (select id from app_private.place_submissions where draft_id in (select draft_id from yn_test.drafts));
 delete from app_private.submission_images where submission_id in (select id from app_private.place_submissions where draft_id in (select draft_id from yn_test.drafts));
 delete from app_private.submission_extras where submission_id in (select id from app_private.place_submissions where draft_id in (select draft_id from yn_test.drafts));
 delete from app_private.place_submissions where draft_id in (select draft_id from yn_test.drafts);
 delete from app_private.place_drafts where id in (select draft_id from yn_test.drafts);
 delete from app_private.reviewers where user_id in (select user_id from yn_test.accounts);
 delete from app_private.editorial_editors where user_id in (select user_id from yn_test.accounts);
 delete from auth.users where id in (select user_id from yn_test.accounts);
end $$;
revoke all on function yn_test.remove_all() from public,anon,authenticated;
commit;
