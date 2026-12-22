-- Grant only reviewed, visible snapshots to the existing limited server role.
-- No access to private tables, account impersonation, or changing publications.
begin;
grant usage on schema app_catalog to yn_account_staging;
grant execute on function app_catalog.prototype_owner_places(),app_catalog.prototype_owner_detail(uuid) to yn_account_staging;
commit;
