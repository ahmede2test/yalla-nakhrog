-- EXPERIMENT ONLY: not a production migration. Does not publish approved places,
-- implement trusted password reset, verify actual JWTs, or replace security review.
begin;
create table yn_owner_candidate.reviewers (
 user_id uuid primary key references auth.users(id) on delete restrict
);
alter table yn_owner_candidate.reviewers enable row level security;
alter table yn_owner_candidate.reviewers force row level security;
revoke all on yn_owner_candidate.reviewers from public, anon, authenticated;
grant select (user_id) on yn_owner_candidate.reviewers to authenticated;
create policy reviewer_can_read_own on yn_owner_candidate.reviewers for select to authenticated
 using (user_id=(select auth.uid()));

alter table yn_owner_candidate.submissions drop constraint submissions_status_check;
alter table yn_owner_candidate.submissions add column reviewer_id uuid references auth.users(id) on delete restrict;
alter table yn_owner_candidate.submissions add column decision_note text;
alter table yn_owner_candidate.submissions add column reviewed_at timestamptz;
alter table yn_owner_candidate.submissions add constraint submission_decision_consistency check (
 (status='pending' and reviewer_id is null and decision_note is null and reviewed_at is null)
 or (status='approved' and reviewer_id is not null and reviewed_at is not null and (decision_note is null or char_length(decision_note)<=1000))
 or (status='rejected' and reviewer_id is not null and reviewed_at is not null and decision_note is not null and char_length(decision_note)<=1000 and char_length(btrim(decision_note))>0)
);
drop index yn_owner_candidate.one_pending_submission_per_draft;
create unique index one_pending_submission_per_draft on yn_owner_candidate.submissions(draft_id) where status='pending';
grant select (reviewer_id, decision_note, reviewed_at) on yn_owner_candidate.submissions to authenticated;
grant update (status, decision_note) on yn_owner_candidate.submissions to authenticated;
-- The JWT claim is only authoritative when a verified Supabase JWT supplies it.
-- Local tests simulate this claim and are not evidence of provider configuration.
create policy submission_reviewer_read on yn_owner_candidate.submissions for select to authenticated
 using (owner_id<>(select auth.uid()) and (select auth.jwt()->>'aal')='aal2'
        and exists(select 1 from yn_owner_candidate.reviewers r where r.user_id=(select auth.uid())));
create policy submission_reviewer_decide on yn_owner_candidate.submissions for update to authenticated
 using (status='pending' and owner_id<>(select auth.uid()) and (select auth.jwt()->>'aal')='aal2'
        and exists(select 1 from yn_owner_candidate.reviewers r where r.user_id=(select auth.uid())))
 with check (owner_id<>(select auth.uid()) and (select auth.jwt()->>'aal')='aal2'
        and exists(select 1 from yn_owner_candidate.reviewers r where r.user_id=(select auth.uid())));
create policy submission_password_update on yn_owner_candidate.submissions as restrictive for update to authenticated
 using (exists(select 1 from yn_owner_candidate.password_gate g where g.user_id=(select auth.uid()) and not g.must_change))
 with check (exists(select 1 from yn_owner_candidate.password_gate g where g.user_id=(select auth.uid()) and not g.must_change));
create function yn_owner_candidate.record_review_decision() returns trigger
 language plpgsql security invoker set search_path=pg_catalog, yn_owner_candidate as $$
begin
 if old.status <> 'pending' or new.status not in ('approved','rejected') or new.status is null then
  raise exception 'invalid decision' using errcode='22023';
 end if;
 new.decision_note:=nullif(btrim(new.decision_note),'');
 if length(coalesce(new.decision_note,''))>1000 or (new.status='rejected' and new.decision_note is null) then
  raise exception 'invalid decision note' using errcode='22023';
 end if;
 new.reviewer_id:=auth.uid(); new.reviewed_at:=now();
 return new;
end $$;
revoke all on function yn_owner_candidate.record_review_decision() from public, anon, authenticated;
create trigger submission_review before update on yn_owner_candidate.submissions
 for each row execute function yn_owner_candidate.record_review_decision();
commit;
