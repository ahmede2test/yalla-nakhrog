-- Preview only. Public reader returns visible snapshots, never private owner data.
begin;
create function app_catalog.reviewed_place_search(p_query text,p_category text,p_offset integer)
returns table(id uuid,name text,category text,address text,description text,published_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
 select p.id,p.name,p.category,p.address,p.description,p.published_at
 from app_private.owner_catalog_places p
 where p.visible
 and (coalesce(p_category,'')='' or p.category=p_category or (p_category='food' and p.category in ('restaurant','cafe')))
 and strpos(translate(lower(p.name||' '||p.address||' '||p.description||' '||case p.category when 'restaurant' then 'مطاعم' when 'cafe' then 'كافيهات' else 'ترفيه' end),'أإآىة','ااايه'),translate(lower(btrim(left(coalesce(p_query,''),120))),'أإآىة','ااايه'))>0
 order by p.published_at desc,p.id desc limit 21 offset least(greatest(coalesce(p_offset,0),0),10000)
$$;
revoke all on function app_catalog.reviewed_place_search(text,text,integer) from public,anon,authenticated;
grant execute on function app_catalog.reviewed_place_search(text,text,integer) to yn_account_staging;
commit;
