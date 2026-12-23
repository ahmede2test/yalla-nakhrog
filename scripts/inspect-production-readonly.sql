-- Read-only inventory for an explicitly selected Supabase database. Never paste
-- credentials into this file or chat. This is NOT a migration or an approval
-- to alter, reset, restore, deploy, or delete anything. It intentionally avoids
-- reading user records, JWT settings, key values or function bodies. Counts and
-- metadata are a point-in-time observation, not an authorization audit.
begin read only;
select version,name,coalesce(array_length(statements,1),0) as statement_count
 from supabase_migrations.schema_migrations order by version;
select count(*) as auth_user_count from auth.users;
select n.nspname as schema_name, c.relname as object_name,
 case c.relkind when 'r' then 'table' when 'p' then 'partitioned_table'
  when 'v' then 'view' when 'm' then 'materialized_view' end as object_type,
 c.relrowsecurity as rls_enabled,c.relforcerowsecurity as rls_forced,
 (select count(*) from pg_policies p where p.schemaname=n.nspname and p.tablename=c.relname) as policy_count
 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname not in ('information_schema','auth','storage','extensions','graphql','graphql_public','pgbouncer','pgsodium','pgsodium_masks','realtime','supabase_functions','supabase_migrations','vault','net')
 and n.nspname not like 'pg_%' and c.relkind in ('r','p','v','m') order by 1,2;
select n.nspname as schema_name,p.proname as function_name,p.prosecdef as security_definer,
 pg_get_userbyid(p.proowner) as owner_role,p.proconfig as settings,
 has_function_privilege('anon',p.oid,'EXECUTE') as anon_execute,
 has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_execute
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname in ('app','app_private','app_catalog','yn_owner_candidate') order by 1,2;
select ns.nspname as table_schema,c.relname as table_name,t.tgname as trigger_name,
 t.tgenabled as enabled,pn.nspname as function_schema,p.proname as function_name
 from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace ns on ns.oid=c.relnamespace
 join pg_proc p on p.oid=t.tgfoid join pg_namespace pn on pn.oid=p.pronamespace
 where not t.tgisinternal and (ns.nspname in ('app','app_private','app_catalog','yn_owner_candidate')
 or pn.nspname in ('app','app_private','app_catalog','yn_owner_candidate')) order by 1,2,3;
commit;
