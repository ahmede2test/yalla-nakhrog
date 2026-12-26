-- Isolated staging only. Synthetic accounts and data, rolled back completely.
begin;
do $$
declare v_editor uuid:=gen_random_uuid(); v_reviewer uuid:=gen_random_uuid(); v_candidate uuid; v_submission uuid; v_catalog uuid; v_n integer; v_name text;
begin
 insert into auth.users(id) values(v_editor),(v_reviewer);
 insert into app_private.editorial_editors(user_id) values(v_editor);
 insert into app_private.reviewers(user_id) values(v_reviewer);
 perform set_config('role','authenticated',true);
 perform set_config('request.jwt.claims',json_build_object('sub',v_editor,'role','authenticated')::text,true);
 insert into app_private.editorial_place_candidates(owner_id,name,category,address,description,source_note) values(v_editor,'مكان وهمي','cafe','عنوان وهمي','وصف وهمي','مصدر خاص وهمي') returning id into v_candidate;
 insert into app_private.editorial_submissions(owner_id,candidate_id) values(v_editor,v_candidate) returning id into v_submission;
 perform set_config('role','postgres',true);
 begin insert into app_private.catalog_places(submission_id,published_by) values(v_submission,v_reviewer);raise exception 'Pending was published';exception when insufficient_privilege then null;end;
 perform set_config('role','authenticated',true);
 perform set_config('request.jwt.claims',json_build_object('sub',v_reviewer,'role','authenticated')::text,true);
 update app_private.editorial_submissions set status='approved',reviewer_id=v_reviewer where id=v_submission;get diagnostics v_n=row_count;if v_n<>1 then raise exception 'Review failed';end if;
 perform set_config('role','anon',true);select count(*) into v_n from app_catalog.visible_places();if v_n<>0 then raise exception 'Approval unexpectedly published';end if;
 perform set_config('role','postgres',true);
 begin insert into app_private.catalog_places(submission_id,published_by) values(v_submission,v_editor);raise exception 'Owner was publisher';exception when insufficient_privilege then null;end;
 insert into app_private.catalog_places(submission_id,published_by,name,category,address,description,visible) values(v_submission,v_reviewer,'اسم غير معتمد','restaurant','غير معتمد','غير معتمد',false) returning id into v_catalog;
 perform set_config('role','anon',true);select count(*),min(name) into v_n,v_name from app_catalog.visible_places();if v_n<>1 or v_name<>'مكان وهمي' then raise exception 'Snapshot/public read failed';end if;
 perform set_config('role','postgres',true);
 begin update app_private.catalog_places set name='تغيير غير مصرح' where id=v_catalog;raise exception 'Snapshot was mutable';exception when insufficient_privilege then null;end;
 update app_private.catalog_places set visible=false where id=v_catalog;
 perform set_config('role','anon',true);select count(*) into v_n from app_catalog.visible_places();if v_n<>0 then raise exception 'Hidden place still visible';end if;
 perform set_config('role','postgres',true);update app_private.catalog_places set visible=true where id=v_catalog;
 select count(*) into v_n from app_private.catalog_events where catalog_id=v_catalog and event in ('published','hidden','restored');if v_n<>3 then raise exception 'Catalog events missing';end if;
 if has_schema_privilege('anon','app_private','USAGE') or has_table_privilege('authenticated','app_private.catalog_places','INSERT') or has_table_privilege('authenticated','app_private.catalog_events','SELECT') then raise exception 'Unexpected private privileges';end if;
end $$;
rollback;
