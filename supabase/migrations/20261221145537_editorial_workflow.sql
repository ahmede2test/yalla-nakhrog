-- LOCAL STAGING ONLY. No publication API or public catalog is created.
begin;
create table app_private.editorial_editors (
 user_id uuid primary key references auth.users(id) on delete restrict,
 created_at timestamptz not null default now()
);
alter table app_private.editorial_editors enable row level security;
alter table app_private.editorial_editors force row level security;
revoke all on app_private.editorial_editors from public, anon, authenticated;
grant select(user_id) on app_private.editorial_editors to authenticated;
create policy editor_check_own_role on app_private.editorial_editors for select to authenticated using(user_id=(select auth.uid()));

-- Candidate table is new and empty; no migration of existing records is intended.
alter table app_private.editorial_place_candidates add column owner_id uuid not null references auth.users(id) on delete restrict;
create index editorial_candidates_owner on app_private.editorial_place_candidates(owner_id,created_at desc);
grant select on app_private.editorial_place_candidates to authenticated;
grant insert(owner_id,name,category,address,description,source_note) on app_private.editorial_place_candidates to authenticated;
grant update(name,category,address,description,source_note,updated_at) on app_private.editorial_place_candidates to authenticated;
create policy editorial_candidate_read on app_private.editorial_place_candidates for select to authenticated using(owner_id=(select auth.uid()) and exists(select 1 from app_private.editorial_editors e where e.user_id=(select auth.uid())));
create policy editorial_candidate_create on app_private.editorial_place_candidates for insert to authenticated with check(owner_id=(select auth.uid()) and status='draft' and exists(select 1 from app_private.editorial_editors e where e.user_id=(select auth.uid())));
create policy editorial_candidate_edit on app_private.editorial_place_candidates for update to authenticated using(owner_id=(select auth.uid()) and exists(select 1 from app_private.editorial_editors e where e.user_id=(select auth.uid()))) with check(owner_id=(select auth.uid()) and status='draft' and exists(select 1 from app_private.editorial_editors e where e.user_id=(select auth.uid())));

create table app_private.editorial_submissions (
 id uuid primary key default gen_random_uuid(),
 candidate_id uuid not null references app_private.editorial_place_candidates(id) on delete restrict,
 owner_id uuid not null references auth.users(id) on delete restrict,
 name text not null check(char_length(trim(name)) between 1 and 120),
 category text not null check(category in ('restaurant','cafe','entertainment')),
 address text not null check(char_length(address)<=300),
 description text not null check(char_length(description)<=3000),
 source_note text not null check(char_length(source_note)<=1000),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 reviewer_id uuid references auth.users(id) on delete restrict,
 decision_note text check(char_length(decision_note)<=1000),
 submitted_at timestamptz not null default now(),
 reviewed_at timestamptz,
 check ((status='pending' and reviewer_id is null and reviewed_at is null and decision_note is null) or
        (status in ('approved','rejected') and reviewer_id is not null and reviewer_id<>owner_id and reviewed_at is not null))
);
create unique index one_pending_editorial_submission on app_private.editorial_submissions(candidate_id) where status='pending';
create index editorial_queue on app_private.editorial_submissions(submitted_at) where status='pending';
alter table app_private.editorial_submissions enable row level security;
alter table app_private.editorial_submissions force row level security;
revoke all on app_private.editorial_submissions from public, anon, authenticated;
grant select on app_private.editorial_submissions to authenticated;
grant insert(candidate_id,owner_id) on app_private.editorial_submissions to authenticated;
grant update(status,reviewer_id,decision_note) on app_private.editorial_submissions to authenticated;
create function app_private.snapshot_editorial_submission() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
begin
 select c.name,c.category,c.address,c.description,c.source_note into new.name,new.category,new.address,new.description,new.source_note
 from app_private.editorial_place_candidates c where c.id=new.candidate_id and c.owner_id=auth.uid();
 if not found then raise exception 'Candidate unavailable' using errcode='42501'; end if;
 return new;
end $$;
revoke all on function app_private.snapshot_editorial_submission() from public, anon, authenticated;
create trigger editorial_snapshot before insert on app_private.editorial_submissions for each row execute function app_private.snapshot_editorial_submission();
create policy editorial_submission_read on app_private.editorial_submissions for select to authenticated using(owner_id=(select auth.uid()) or exists(select 1 from app_private.reviewers r where r.user_id=(select auth.uid())));
create policy editorial_submission_create on app_private.editorial_submissions for insert to authenticated with check(owner_id=(select auth.uid()) and status='pending' and reviewer_id is null and exists(select 1 from app_private.editorial_editors e where e.user_id=(select auth.uid())));
create policy editorial_reviewer_decide on app_private.editorial_submissions for update to authenticated
 using(status='pending' and owner_id<>(select auth.uid()) and exists(select 1 from app_private.reviewers r where r.user_id=(select auth.uid())))
 with check(status in ('approved','rejected') and reviewer_id=(select auth.uid()) and owner_id<>(select auth.uid()) and exists(select 1 from app_private.reviewers r where r.user_id=(select auth.uid())));
create function app_private.stamp_editorial_review() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
begin new.reviewed_at=now();return new;end $$;
revoke all on function app_private.stamp_editorial_review() from public, anon, authenticated;
create trigger editorial_review_stamp before update on app_private.editorial_submissions for each row execute function app_private.stamp_editorial_review();
create table app_private.editorial_review_events (
 id uuid primary key default gen_random_uuid(),
 submission_id uuid not null references app_private.editorial_submissions(id) on delete restrict,
 reviewer_id uuid not null references auth.users(id) on delete restrict,
 decision text not null check(decision in ('approved','rejected')),
 created_at timestamptz not null default now()
);
alter table app_private.editorial_review_events enable row level security;
alter table app_private.editorial_review_events force row level security;
revoke all on app_private.editorial_review_events from public, anon, authenticated;
create function app_private.record_editorial_review() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin insert into app_private.editorial_review_events(submission_id,reviewer_id,decision) values(new.id,new.reviewer_id,new.status);return new;end $$;
revoke all on function app_private.record_editorial_review() from public, anon, authenticated;
create trigger editorial_review_log after update on app_private.editorial_submissions for each row execute function app_private.record_editorial_review();
commit;
