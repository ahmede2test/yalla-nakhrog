-- LOCAL EXPERIMENT ONLY. Partial reconstruction of the observed app schema,
-- not an approved migration. Do not apply to any Supabase project. SECURITY
-- DEFINER ownership, auth.gate, real JWT/MFA, rate limits, session races,
-- backup, concurrency and schema compatibility require independent review.
begin;
-- Relies on the observed one_pending index; verify its continued presence and
-- definition before any future production proposal.
create function app.experimental_validate_place(n text,c text,a text,p text,h text,d text) returns void
language plpgsql immutable set search_path='' as $$
begin
 if n is null or char_length(btrim(n)) not between 1 and 80 or n ~ E'[\\r\\n]' or
    c is null or c not in ('restaurant','cafe','entertainment') or
    a is null or char_length(a)>500 or p is null or char_length(p)>30 or
    h is null or char_length(h)>500 or d is null or char_length(d)>1000 then
  raise exception 'invalid input' using errcode='22023';
 end if;
end $$;
revoke all on function app.experimental_validate_place(text,text,text,text,text,text) from public,anon,authenticated;

create function public.experimental_place_save(p_id uuid,p_name text,p_category text,p_address text,p_phone text,p_hours text,p_description text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=app.gate('owner'); saved_id uuid;
begin
 perform app.experimental_validate_place(p_name,p_category,p_address,p_phone,p_hours,p_description);
 if p_id is null then
  insert into app.places(owner_id,name,category,address,phone,hours,description)
   values(actor_id,btrim(p_name),p_category,p_address,p_phone,p_hours,p_description) returning id into saved_id;
 else
  update app.places set name=btrim(p_name),category=p_category,address=p_address,phone=p_phone,hours=p_hours,description=p_description
   where id=p_id and owner_id=actor_id and deleted_at is null returning id into saved_id;
  if not found then raise exception 'not available' using errcode='42501'; end if;
 end if;
 insert into app.audit(actor,action,target) values(actor_id,'place_saved',saved_id);
 return saved_id;
end $$;

create function public.experimental_place_submit(p_id uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=app.gate('owner'); place app.places%rowtype; submission_id uuid;
begin
 select * into place from app.places where id=p_id and owner_id=actor_id and deleted_at is null for update;
 if not found then raise exception 'not available' using errcode='42501'; end if;
 insert into app.submissions(place_id,snapshot) values(place.id,jsonb_build_object(
  'name',place.name,'category',place.category,'address',place.address,'phone',place.phone,'hours',place.hours,'description',place.description)) returning id into submission_id;
 insert into app.audit(actor,action,target) values(actor_id,'submission_created',submission_id);
 return submission_id;
end $$;

create function public.experimental_review(p_submission uuid,p_decision text,p_note text) returns void
language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=app.gate('admin'); place app.places%rowtype; sub app.submissions%rowtype; parent_id uuid;
begin
 if p_decision is null or p_decision not in ('approved','rejected') or p_note is null or length(p_note)>500 or (p_decision='rejected' and length(btrim(p_note))=0) then
  raise exception 'invalid input' using errcode='22023'; end if;
 select place_id into parent_id from app.submissions where id=p_submission;
 if not found then raise exception 'not available' using errcode='42501'; end if;
 -- All workflow mutations lock the place before the submission.
 select * into place from app.places where id=parent_id for update;
 if not found or place.owner_id=actor_id then raise exception 'not available' using errcode='42501'; end if;
 select * into sub from app.submissions where id=p_submission for update;
 if not found or sub.status<>'pending' then raise exception 'not available' using errcode='42501'; end if;
 if p_decision='approved' and place.deleted_at is not null then raise exception 'deleted' using errcode='P0001'; end if;
 update app.submissions set status=p_decision,note=btrim(p_note) where id=sub.id;
 if p_decision='approved' then update app.places set published=sub.snapshot where id=place.id; end if;
 insert into app.audit(actor,action,target) values(actor_id,'review_'||p_decision,sub.id);
end $$;

create function public.experimental_place_delete(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=app.gate('owner'); place app.places%rowtype;
begin
 select * into place from app.places where id=p_id and owner_id=actor_id and deleted_at is null for update;
 if not found then raise exception 'not available' using errcode='42501'; end if;
 if exists(select 1 from app.submissions where place_id=place.id and status='pending') then raise exception 'pending' using errcode='P0001'; end if;
 update app.places set deleted_at=clock_timestamp(),published=null where id=place.id;
 insert into app.audit(actor,action,target) values(actor_id,'place_deleted',place.id);
end $$;

-- Public output extracts a fixed set of fields from the reviewed snapshot,
-- never returning the owner, draft, review note or arbitrary JSON keys.
create function public.experimental_places() returns table(id uuid,name text,category text,address text,phone text,hours text,description text)
language sql stable security definer set search_path='' as $$
 select p.id,p.published->>'name',p.published->>'category',p.published->>'address',p.published->>'phone',p.published->>'hours',p.published->>'description'
 from app.places p where p.deleted_at is null and p.published is not null and jsonb_typeof(p.published)='object'
 order by p.id limit 100
$$;
revoke all on function public.experimental_place_save(uuid,text,text,text,text,text,text) from public,anon,authenticated;
revoke all on function public.experimental_place_submit(uuid) from public,anon,authenticated;
revoke all on function public.experimental_review(uuid,text,text) from public,anon,authenticated;
revoke all on function public.experimental_place_delete(uuid) from public,anon,authenticated;
revoke all on function public.experimental_places() from public,anon,authenticated;
grant execute on function public.experimental_place_save(uuid,text,text,text,text,text,text),public.experimental_place_submit(uuid),public.experimental_review(uuid,text,text),public.experimental_place_delete(uuid) to authenticated;
grant execute on function public.experimental_places() to anon,authenticated;
commit;
