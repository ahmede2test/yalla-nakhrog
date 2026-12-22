-- Applied to the existing shared project; preview application access is separately gated. Only invoke after PostgREST verifies the user's JWT.
begin;
create type public.journey_submission as (id uuid,draft_id uuid,name text,category text,description text,address text,hours text,latitude double precision,longitude double precision,status text,decision_note text,submitted_at timestamptz,reviewed_at timestamptz);
create function public.journey_submission_list() returns setof public.journey_submission
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 return query select s.id,s.draft_id,s.name,s.category,s.description,s.address,s.hours,s.latitude,s.longitude,s.status,s.decision_note,s.submitted_at,s.reviewed_at from app_private.place_submissions s where s.owner_id=auth.uid() order by s.submitted_at desc limit 50;
end $$;
create function public.journey_submission_create(p_draft uuid) returns setof public.journey_submission
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 return query insert into app_private.place_submissions as s(owner_id,draft_id) values(auth.uid(),p_draft) returning s.id,s.draft_id,s.name,s.category,s.description,s.address,s.hours,s.latitude,s.longitude,s.status,s.decision_note,s.submitted_at,s.reviewed_at;
end $$;
create function public.journey_review_queue() returns setof public.journey_submission
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if auth.uid() is null or not exists(select 1 from app_private.reviewers r where r.user_id=auth.uid()) then raise exception 'Reviewer required' using errcode='42501'; end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 return query select s.id,s.draft_id,s.name,s.category,s.description,s.address,s.hours,s.latitude,s.longitude,s.status,s.decision_note,s.submitted_at,s.reviewed_at from app_private.place_submissions s where s.status='pending' and s.owner_id<>auth.uid() order by s.submitted_at,s.id limit 50;
end $$;
create function public.journey_review_decide(p_id uuid,p_decision text,p_note text) returns setof public.journey_submission
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if auth.uid() is null or not exists(select 1 from app_private.reviewers r where r.user_id=auth.uid()) then raise exception 'Reviewer required' using errcode='42501'; end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 if p_decision not in ('approved','rejected') or p_decision is null or length(coalesce(p_note,''))>1000 or (p_decision='rejected' and nullif(btrim(coalesce(p_note,'')),'') is null) then raise exception 'Invalid decision' using errcode='22023'; end if;
 return query update app_private.place_submissions s set status=p_decision,reviewer_id=auth.uid(),decision_note=nullif(btrim(coalesce(p_note,'')),'') where s.id=p_id and s.status='pending' and s.owner_id<>auth.uid() returning s.id,s.draft_id,s.name,s.category,s.description,s.address,s.hours,s.latitude,s.longitude,s.status,s.decision_note,s.submitted_at,s.reviewed_at;
end $$;
revoke all on function public.journey_submission_list(),public.journey_submission_create(uuid),public.journey_review_queue(),public.journey_review_decide(uuid,text,text) from public,anon,authenticated;
grant execute on function public.journey_submission_list(),public.journey_submission_create(uuid),public.journey_review_queue(),public.journey_review_decide(uuid,text,text) to authenticated;
commit;
