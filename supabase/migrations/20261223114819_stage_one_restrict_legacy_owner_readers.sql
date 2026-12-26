-- Applied to shared test project; keep preview reader grant intact.
begin;
set local lock_timeout='3s';
set local statement_timeout='30s';
revoke execute on function app_catalog.prototype_owner_places(),app_catalog.prototype_owner_detail(uuid),app_catalog.prototype_owner_search(text,text,integer) from public,anon,authenticated;
commit;
