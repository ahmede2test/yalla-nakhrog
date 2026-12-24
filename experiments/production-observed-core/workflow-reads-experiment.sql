-- LOCAL FIXTURE EXPERIMENT ONLY. Not a migration; do not apply to Supabase.
-- Reconstructed schema and gate; JWT, security definer ownership, indexing,
-- privacy, concurrent pagination and actual production compatibility unverified.
begin;
create function public.experimental_owner_places(p_after uuid default null, p_limit integer default 25)
returns table(id uuid, name text, category text, address text, phone text, hours text, description text)
language plpgsql stable security definer set search_path='' as $$
declare actor_id uuid:=app.gate('owner');
begin
 if p_limit is null or p_limit < 1 or p_limit > 100 then raise exception 'invalid input' using errcode='22023'; end if;
 return query select p.id,p.name,p.category,p.address,p.phone,p.hours,p.description
 from app.places p where p.owner_id=actor_id and p.deleted_at is null and (p_after is null or p.id>p_after)
 order by p.id limit p_limit;
end $$;

create function public.experimental_review_queue(p_after uuid default null, p_limit integer default 25)
returns table(id uuid, place_id uuid, name text, category text, address text, phone text, hours text, description text, submitted_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
declare actor_id uuid:=app.gate('admin');
begin
 if p_limit is null or p_limit < 1 or p_limit > 100 then raise exception 'invalid input' using errcode='22023'; end if;
 return query select s.id,s.place_id,s.snapshot->>'name',s.snapshot->>'category',s.snapshot->>'address',s.snapshot->>'phone',s.snapshot->>'hours',s.snapshot->>'description',s.created_at
 from app.submissions s join app.places p on p.id=s.place_id
 where s.status='pending' and p.deleted_at is null and p.owner_id<>actor_id and (p_after is null or s.id>p_after)
 order by s.id limit p_limit;
end $$;
-- Owner status list: only the owner's non-deleted places, with a snapshot name
-- and reviewer note. The cursor uses timestamp + id, rather than random UUID
-- ordering. It does not constitute evidence that the production gate is safe.
create function public.experimental_owner_submissions(
 p_before_at timestamptz default null, p_before_id uuid default null, p_limit integer default 25
) returns table(id uuid,place_id uuid,name text,status text,decision_note text,submitted_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
declare actor_id uuid:=app.gate('owner');
begin
 if p_limit is null or p_limit < 1 or p_limit > 100 or ((p_before_at is null) <> (p_before_id is null)) then
  raise exception 'invalid input' using errcode='22023';
 end if;
 return query select s.id,s.place_id,s.snapshot->>'name',s.status,s.note,s.created_at
 from app.submissions s join app.places p on p.id=s.place_id
 where p.owner_id=actor_id and p.deleted_at is null
   and (p_before_at is null or (s.created_at,s.id)<(p_before_at,p_before_id))
 order by s.created_at desc,s.id desc limit p_limit;
end $$;
revoke all on function public.experimental_owner_places(uuid,integer),public.experimental_review_queue(uuid,integer),public.experimental_owner_submissions(timestamptz,uuid,integer) from public,anon,authenticated;
grant execute on function public.experimental_owner_places(uuid,integer),public.experimental_review_queue(uuid,integer),public.experimental_owner_submissions(timestamptz,uuid,integer) to authenticated;
commit;
