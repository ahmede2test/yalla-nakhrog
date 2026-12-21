-- Project test only. Fake users and places, claims simulated, all rolled back.
begin;
do $$
declare ed uuid:=gen_random_uuid(); rev uuid:=gen_random_uuid(); cid uuid; sid uuid; pid uuid; n int; found_name text;
begin
 insert into auth.users(id) values(ed),(rev);insert into app_private.editorial_editors(user_id) values(ed);insert into app_private.reviewers(user_id) values(rev);
 perform set_config('role','authenticated',true);perform set_config('request.jwt.claims',json_build_object('sub',ed,'role','authenticated')::text,true);
 insert into app_private.editorial_place_candidates(owner_id,name,category,address,description,source_note) values(ed,'مكان وهمي','cafe','عنوان وهمي','وصف','مصدر سري') returning id into cid;
 insert into app_private.editorial_submissions(owner_id,candidate_id) values(ed,cid) returning id into sid;
 perform set_config('request.jwt.claims',json_build_object('sub',rev,'role','authenticated')::text,true);
 update app_private.editorial_submissions set status='approved',reviewer_id=rev where id=sid;select app_private.publish_approved_submission(sid) into pid;
 perform set_config('role','anon',true);select count(*),min(name) into n,found_name from app_catalog.place_detail(pid);if n<>1 or found_name<>'مكان وهمي' then raise exception 'detail missing';end if;
 select count(*) into n from app_catalog.place_detail(ed);if n<>0 then raise exception 'unknown ID returned';end if;
 perform set_config('role','authenticated',true);perform set_config('request.jwt.claims',json_build_object('sub',rev,'role','authenticated')::text,true);perform app_private.set_catalog_visibility(pid,false);
 perform set_config('role','anon',true);select count(*) into n from app_catalog.place_detail(pid);if n<>0 then raise exception 'hidden place visible';end if;
 perform set_config('role','authenticated',true);perform app_private.set_catalog_visibility(pid,true);
 perform set_config('role','anon',true);select count(*) into n from app_catalog.place_detail(pid);if n<>1 then raise exception 'restored place missing';end if;
end $$;
rollback;
