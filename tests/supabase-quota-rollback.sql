-- Isolated Supabase staging only; all synthetic users and counters are rolled back.
begin;
do $$
declare v_a uuid:=gen_random_uuid(); v_b uuid:=gen_random_uuid(); v_allowed boolean;
begin
 insert into auth.users(id) values(v_a),(v_b);
 perform set_config('role','authenticated',true);
 perform set_config('request.jwt.claims',json_build_object('sub',v_a,'role','authenticated')::text,true);
 for i in 1..60 loop select app_private.consume_request_quota() into v_allowed; if v_allowed is distinct from true then raise exception 'Quota blocked before limit'; end if; end loop;
 select app_private.consume_request_quota() into v_allowed; if v_allowed is distinct from false then raise exception 'Quota failed to block'; end if;
 perform set_config('request.jwt.claims',json_build_object('sub',v_b,'role','authenticated')::text,true);
 select app_private.consume_request_quota() into v_allowed; if v_allowed is distinct from true then raise exception 'Quota not isolated by user'; end if;
 perform set_config('role','postgres',true);
 if has_table_privilege('authenticated','app_private.user_request_limits','SELECT') or has_table_privilege('authenticated','app_private.user_request_limits','UPDATE') or has_function_privilege('anon','app_private.consume_request_quota()','EXECUTE') then raise exception 'Quota table permissions too broad'; end if;
 update app_private.user_request_limits set window_start=date_trunc('minute',now())-interval '1 minute' where user_id=v_a;
 perform set_config('role','authenticated',true);
 perform set_config('request.jwt.claims',json_build_object('sub',v_a,'role','authenticated')::text,true);
 select app_private.consume_request_quota() into v_allowed; if v_allowed is distinct from true then raise exception 'Quota did not reset'; end if;
end $$;
rollback;
