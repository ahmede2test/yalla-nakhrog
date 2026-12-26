-- Return public data only for a currently visible, published snapshot.
begin;
create function app_catalog.place_detail(p_id uuid)
returns table(id uuid,name text,category text,address text,description text,published_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
 select p.id,p.name,p.category,p.address,p.description,p.published_at
 from app_private.catalog_places p where p.id=p_id and p.visible=true
$$;
revoke all on function app_catalog.place_detail(uuid) from public, anon, authenticated;
grant execute on function app_catalog.place_detail(uuid) to anon, authenticated;
commit;
