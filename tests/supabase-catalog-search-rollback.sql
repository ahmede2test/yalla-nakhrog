-- Test project only; fake records and simulated identity; rolled back.
begin;
do $$
declare ed uuid:=gen_random_uuid(); rev uuid:=gen_random_uuid(); cid uuid; sid uuid; pid uuid; n int;
begin
 insert into auth.users(id) values(ed),(rev);insert into app_private.editorial_editors(user_id) values(ed);insert into app_private.reviewers(user_id) values(rev);
 perform set_config('role','authenticated',true);perform set_config('request.jwt.claims',json_build_object('sub',ed,'role','authenticated')::text,true);
 insert into app_private.editorial_place_candidates(owner_id,name,category,address,description) values(ed,'مكان تجريبي','cafe','عنوان تجريبي','وصف') returning id into cid;
 insert into app_private.editorial_submissions(owner_id,candidate_id) values(ed,cid) returning id into sid;
 perform set_config('request.jwt.claims',json_build_object('sub',rev,'role','authenticated')::text,true);
 update app_private.editorial_submissions set status='approved',reviewer_id=rev where id=sid;
 select app_private.publish_approved_submission(sid) into pid;
 perform set_config('role','anon',true);
 select count(*) into n from app_catalog.search_places('تجريبي','cafe',0);if n<>1 then raise exception 'search failed';end if;
 select count(*) into n from app_catalog.search_places('تجريبي','restaurant',0);if n<>0 then raise exception 'category filter failed';end if;
 select count(*) into n from app_catalog.search_places('%','',0);if n<>0 then raise exception 'literal search failed';end if;
 select count(*) into n from app_catalog.search_places('','',1);if n<>0 then raise exception 'pagination failed';end if;
 perform set_config('role','authenticated',true);perform set_config('request.jwt.claims',json_build_object('sub',rev,'role','authenticated')::text,true);perform app_private.set_catalog_visibility(pid,false);
 perform set_config('role','anon',true);select count(*) into n from app_catalog.search_places('','',0);if n<>0 then raise exception 'hidden leaked';end if;
end $$;
rollback;
