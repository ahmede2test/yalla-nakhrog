-- TEST ONLY: grant the existing restricted preview DB role the demo reader only.
begin;
grant usage on schema app_catalog to yn_account_staging;
grant execute on function app_catalog.test_demo_places() to yn_account_staging;
commit;
