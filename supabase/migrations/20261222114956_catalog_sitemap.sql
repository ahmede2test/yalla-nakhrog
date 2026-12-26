-- Public read-only sitemap functions: no names, addresses, or private fields.
begin;
create function app_catalog.sitemap_count() returns bigint language sql stable security definer set search_path=pg_catalog as $$
 select count(*) from app_private.catalog_places where visible=true
$$;
create function app_catalog.sitemap_ids(p_offset integer) returns table(id uuid) language sql stable security definer set search_path=pg_catalog as $$
 select p.id from app_private.catalog_places p where p.visible=true and p_offset between 0 and 2147450000
 order by p.id limit 50000 offset greatest(p_offset,0)
$$;
revoke all on function app_catalog.sitemap_count() from public, anon, authenticated;
revoke all on function app_catalog.sitemap_ids(integer) from public, anon, authenticated;
grant execute on function app_catalog.sitemap_count() to anon, authenticated;
grant execute on function app_catalog.sitemap_ids(integer) to anon, authenticated;
commit;
