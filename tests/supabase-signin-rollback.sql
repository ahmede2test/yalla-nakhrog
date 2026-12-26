-- Isolated staging only. No real users/tokens; every write rolls back.
begin;
do $$
declare v integer; b boolean; n integer;
begin
 for v in 1..10 loop select app_private.consume_staging_signin_quota() into b; if not b then raise exception 'quota blocked early'; end if; end loop;
 select app_private.consume_staging_signin_quota() into b; if b then raise exception 'quota did not block'; end if;
 update app_private.staging_signin_guard set window_start=clock_timestamp()-interval '2 minutes';
 select app_private.consume_staging_signin_quota() into b; if not b then raise exception 'quota did not reset'; end if;
 insert into app_private.staging_sessions(session_hash,access_token,expires_at) values(repeat('a',64),'fake-fixture-token',now()+interval '15 minutes');
 delete from app_private.staging_sessions where session_hash=repeat('a',64);get diagnostics n=row_count;if n<>1 then raise exception 'session deletion failed';end if;
 if has_schema_privilege('anon','app_private','USAGE') or has_table_privilege('authenticated','app_private.staging_sessions','SELECT') or has_table_privilege('authenticated','app_private.staging_signin_guard','SELECT') or has_function_privilege('authenticated','app_private.consume_staging_signin_quota()','EXECUTE') or has_function_privilege('anon','app_private.consume_staging_signin_quota()','EXECUTE') then raise exception 'unexpected access';end if;
end $$;
rollback;
