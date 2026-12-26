-- ISOLATED TESTING ONLY. Review acceptance never publishes a place.
begin;
create table app_private.reviewers (
  user_id uuid primary key references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
alter table app_private.reviewers enable row level security;
alter table app_private.reviewers force row level security;
revoke all on app_private.reviewers from public, anon, authenticated;
grant select (user_id) on app_private.reviewers to authenticated;
create policy reviewer_can_check_own_role on app_private.reviewers for select to authenticated using (user_id = (select auth.uid()));

create table app_private.place_submissions (
  id uuid primary key default gen_random_uuid(),
  draft_id uuid not null references app_private.place_drafts(id) on delete restrict,
  owner_id uuid not null references auth.users(id) on delete restrict,
  name text not null check (char_length(trim(name)) between 1 and 120),
  category text not null check (category in ('restaurant','cafe','entertainment')),
  description text not null check (char_length(description) <= 3000),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewer_id uuid references auth.users(id) on delete restrict,
  decision_note text check (char_length(decision_note) <= 1000),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  check ((status = 'pending' and reviewer_id is null and reviewed_at is null and decision_note is null)
      or (status in ('approved','rejected') and reviewer_id is not null and reviewed_at is not null and reviewer_id <> owner_id))
);
create unique index one_pending_submission_per_draft on app_private.place_submissions(draft_id) where status='pending';
create index submissions_owner_time on app_private.place_submissions(owner_id,submitted_at desc);
create index submissions_review_queue on app_private.place_submissions(submitted_at desc) where status='pending';
alter table app_private.place_submissions enable row level security;
alter table app_private.place_submissions force row level security;
revoke all on app_private.place_submissions from public, anon, authenticated;
grant select on app_private.place_submissions to authenticated;
grant insert (draft_id,owner_id) on app_private.place_submissions to authenticated;
grant update (status,reviewer_id,decision_note) on app_private.place_submissions to authenticated;

-- Invoker rights: the caller must own and be allowed to read the draft.
create function app_private.snapshot_submission() returns trigger language plpgsql security invoker set search_path = pg_catalog as $$
begin
  select d.name,d.category,d.description into new.name,new.category,new.description
  from app_private.place_drafts d where d.id=new.draft_id and d.owner_id=auth.uid();
  if not found then raise exception 'Draft unavailable' using errcode='42501'; end if;
  return new;
end $$;
revoke all on function app_private.snapshot_submission() from public, anon, authenticated;
create trigger submission_snapshot before insert on app_private.place_submissions for each row execute function app_private.snapshot_submission();

create policy submission_owner_or_reviewer_read on app_private.place_submissions for select to authenticated
  using (owner_id = (select auth.uid()) or exists(select 1 from app_private.reviewers r where r.user_id = (select auth.uid())));
create policy submission_owner_create on app_private.place_submissions for insert to authenticated
  with check (owner_id = (select auth.uid()) and status='pending' and reviewer_id is null);
create policy reviewer_decide on app_private.place_submissions for update to authenticated
  using (status='pending' and owner_id <> (select auth.uid()) and exists(select 1 from app_private.reviewers r where r.user_id = (select auth.uid())))
  with check (status in ('approved','rejected') and reviewer_id = (select auth.uid()) and owner_id <> (select auth.uid()) and exists(select 1 from app_private.reviewers r where r.user_id = (select auth.uid())));

create table app_private.review_events (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references app_private.place_submissions(id) on delete restrict,
  reviewer_id uuid not null references auth.users(id) on delete restrict,
  decision text not null check (decision in ('approved','rejected')),
  created_at timestamptz not null default now()
);
alter table app_private.review_events enable row level security;
alter table app_private.review_events force row level security;
revoke all on app_private.review_events from public, anon, authenticated;

-- Timestamp is server-generated; event insert is atomic with the decision.
create function app_private.stamp_review() returns trigger language plpgsql security invoker set search_path = pg_catalog as $$
begin new.reviewed_at=now(); return new; end $$;
revoke all on function app_private.stamp_review() from public, anon, authenticated;
create trigger submission_review_stamp before update on app_private.place_submissions for each row execute function app_private.stamp_review();
create function app_private.record_review() returns trigger language plpgsql security definer set search_path = pg_catalog as $$
begin
  insert into app_private.review_events(submission_id,reviewer_id,decision) values(new.id,new.reviewer_id,new.status);
  return new;
end $$;
revoke all on function app_private.record_review() from public, anon, authenticated;
create trigger submission_review_log after update on app_private.place_submissions for each row execute function app_private.record_review();
commit;
