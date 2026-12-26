-- LOCAL PROTOTYPE ONLY. Do not apply to a shared project.
-- Individual image decisions do not publish images or change place decisions.
-- Review definer ownership/RLS and the full database grants before deployment.
begin;
create table app_private.submission_image_decisions (
 image_id uuid primary key references app_private.submission_images(id) on delete restrict,
 reviewer_id uuid not null references auth.users(id) on delete restrict,
 decision text not null check(decision in ('approved','rejected')),
 reason text check(reason is null or char_length(reason)<=1000),
 decided_at timestamptz not null default now(),
 check(decision <> 'rejected' or nullif(btrim(coalesce(reason,'')),'') is not null)
);
alter table app_private.submission_image_decisions enable row level security;
alter table app_private.submission_image_decisions force row level security;
revoke all on app_private.submission_image_decisions from public,anon,authenticated;

-- Returns only image IDs and decisions for another owner's pending submission.
-- Raw image delivery is deliberately not implemented in this prototype.
create function public.journey_review_image_list(p_submission uuid)
returns table(image_id uuid,decision text,reason text)
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if auth.uid() is null or not exists(select 1 from app_private.reviewers r where r.user_id=auth.uid()) then
  raise exception 'Reviewer required' using errcode='42501';
 end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 return query select i.id,d.decision,d.reason
 from app_private.place_submissions s
 join app_private.submission_images i on i.submission_id=s.id
 left join app_private.submission_image_decisions d on d.image_id=i.id
 where s.id=p_submission and s.status='pending' and s.owner_id<>auth.uid()
 order by i.created_at,i.id;
end $$;

create function public.journey_review_image_decide(p_submission uuid,p_image uuid,p_decision text,p_reason text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
declare inserted uuid;
begin
 if auth.uid() is null or not exists(select 1 from app_private.reviewers r where r.user_id=auth.uid()) then
  raise exception 'Reviewer required' using errcode='42501';
 end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 if p_decision is null or p_decision not in ('approved','rejected') or char_length(coalesce(p_reason,''))>1000
    or (p_decision='rejected' and nullif(btrim(coalesce(p_reason,'')),'') is null) then
  raise exception 'Invalid decision' using errcode='22023';
 end if;
 -- Serialize against a place decision and verify both image membership and owner.
 perform 1 from app_private.place_submissions s
 where s.id=p_submission and s.status='pending' and s.owner_id<>auth.uid()
   and exists(select 1 from app_private.submission_images i where i.id=p_image and i.submission_id=s.id)
 for update;
 if not found then return false; end if;
 insert into app_private.submission_image_decisions(image_id,reviewer_id,decision,reason)
 values(p_image,auth.uid(),p_decision,nullif(btrim(coalesce(p_reason,'')),''))
 on conflict(image_id) do nothing returning image_id into inserted;
 return inserted is not null;
end $$;
revoke all on function public.journey_review_image_list(uuid),public.journey_review_image_decide(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.journey_review_image_list(uuid),public.journey_review_image_decide(uuid,uuid,text,text) to authenticated;
commit;
