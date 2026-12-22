-- Preview-only reader: return the approved visible snapshot, never draft data.
begin;
create function app_catalog.reviewed_place_detail(p_id uuid)
returns table(id uuid,name text,category text,address text,description text,hours text,published_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
 select p.id,p.name,p.category,p.address,p.description,p.hours,p.published_at
 from app_private.owner_catalog_places p where p.visible and p.id=p_id
$$;
revoke all on function app_catalog.reviewed_place_detail(uuid) from public,anon,authenticated;
grant execute on function app_catalog.reviewed_place_detail(uuid) to yn_account_staging;
commit;
