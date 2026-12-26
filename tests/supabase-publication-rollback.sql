-- Isolated Supabase staging only; synthetic identities, rolled back.
begin;
do $$
declare v_editor uuid:=gen_random_uuid();v_other uuid:=gen_random_uuid();v_reviewer uuid:=gen_random_uuid();v_candidate uuid;v_submission uuid;v_published uuid;v_count integer;v_ok boolean;
begin
 insert into auth.users(id) values(v_editor),(v_other),(v_reviewer);
 insert into app_private.editorial_editors(user_id) values(v_editor);
 insert into app_private.reviewers(user_id) values(v_editor),(v_reviewer);
 perform set_config('role','authenticated',true);perform set_config('request.jwt.claims',json_build_object('sub',v_editor,'role','authenticated')::text,true);
 insert into app_private.editorial_place_candidates(owner_id,name,category) values(v_editor,'مكان وهمي','cafe') returning id into v_candidate;
 insert into app_private.editorial_submissions(owner_id,candidate_id) values(v_editor,v_candidate) returning id into v_submission;
 begin perform app_private.publish_approved_submission(v_submission);raise exception 'self publish allowed';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',json_build_object('sub',v_other,'role','authenticated')::text,true);
 begin perform app_private.publication_queue();raise exception 'nonreviewer access';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',json_build_object('sub',v_reviewer,'role','authenticated')::text,true);
 begin perform app_private.publish_approved_submission(v_submission);raise exception 'pending published';exception when insufficient_privilege then null;end;
 update app_private.editorial_submissions set status='approved',reviewer_id=v_reviewer where id=v_submission;
 select app_private.publish_approved_submission(v_submission) into v_published;
 select app_private.set_catalog_visibility(v_published,false) into v_ok;if not v_ok then raise exception 'hide failed';end if;
 select app_private.set_catalog_visibility(v_published,true) into v_ok;if not v_ok then raise exception 'restore failed';end if;
 perform set_config('request.jwt.claims',json_build_object('sub',v_editor,'role','authenticated')::text,true);
 select app_private.set_catalog_visibility(v_published,false) into v_ok;if v_ok then raise exception 'owner hid own publication';end if;
 perform set_config('role','postgres',true);select count(*) into v_count from app_private.catalog_events where catalog_id=v_published and actor_id=v_reviewer and event in ('published','hidden','restored');if v_count<>3 then raise exception 'actor audit mismatch';end if;
 if has_function_privilege('anon','app_private.publish_approved_submission(uuid)','EXECUTE') or has_table_privilege('authenticated','app_private.catalog_events','SELECT') then raise exception 'excess privilege';end if;
end $$;
rollback;
