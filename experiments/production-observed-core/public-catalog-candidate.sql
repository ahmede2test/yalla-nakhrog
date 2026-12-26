-- CANDIDATE ONLY: do not apply to any project without an independent security
-- review and explicit approval. Uses reconstructed app.places, not a dump.
-- Definer ownership, privileges, data provenance, resource use and backups must
-- be reviewed against the actual target before any deployment.
begin;
create function public.yn_public_catalog(p_query text, p_category text, p_offset integer, p_id uuid)
returns table(id uuid, name text, category text, address text, description text)
language plpgsql stable security definer set search_path='' as $$
begin
 if p_query is null or char_length(p_query)>120 or p_category is null
    or p_category not in ('','restaurant','cafe','entertainment','food')
    or p_offset is null or p_offset<0 or p_offset>9980 then
  raise exception 'invalid input' using errcode='22023';
 end if;
 return query select p.id, p.published->>'name', p.published->>'category',
  p.published->>'address', p.published->>'description'
 from app.places p
 where p.deleted_at is null and jsonb_typeof(p.published)='object'
  and jsonb_typeof(p.published->'name')='string'
  and char_length(btrim(p.published->>'name')) between 1 and 80
  and jsonb_typeof(p.published->'category')='string'
  and p.published->>'category' in ('restaurant','cafe','entertainment')
  and jsonb_typeof(p.published->'address')='string'
  and char_length(p.published->>'address')<=500
  and jsonb_typeof(p.published->'description')='string'
  and char_length(p.published->>'description')<=1000
  and (p_id is null or p.id=p_id)
  and (p_category='' or p.published->>'category'=p_category or (p_category='food' and p.published->>'category' in ('restaurant','cafe')))
  and (p_query='' or strpos(lower(p.published->>'name'),lower(p_query))>0
       or strpos(lower(p.published->>'address'),lower(p_query))>0)
 order by p.id limit 21 offset p_offset;
end $$;
revoke all on function public.yn_public_catalog(text,text,integer,uuid) from public,anon,authenticated;
grant execute on function public.yn_public_catalog(text,text,integer,uuid) to anon,authenticated;
commit;
