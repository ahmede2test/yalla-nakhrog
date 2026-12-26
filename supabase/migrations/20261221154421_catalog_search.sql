-- Public read only; search runs before pagination and never exposes private fields.
begin;
create function app_catalog.search_places(p_query text default '',p_category text default '',p_offset integer default 0)
returns table(id uuid,name text,category text,address text,description text,published_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
 select p.id,p.name,p.category,p.address,p.description,p.published_at
 from app_private.catalog_places p
 where p.visible
   and (coalesce(p_category,'')='' or p.category=p_category)
   and (coalesce(p_query,'')='' or strpos(lower(p.name||' '||p.address||' '||p.description),lower(left(p_query,120)))>0)
 order by p.published_at desc,p.id desc
 limit 21 offset least(greatest(coalesce(p_offset,0),0),10000)
$$;
revoke all on function app_catalog.search_places(text,text,integer) from public, anon, authenticated;
grant execute on function app_catalog.search_places(text,text,integer) to anon,authenticated;
commit;
