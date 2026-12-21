-- Isolated staging only: synthetic identities, all writes rolled back.
begin;
do $$
declare v_editor uuid:=gen_random_uuid(); v_other uuid:=gen_random_uuid(); v_reviewer uuid:=gen_random_uuid(); v_candidate uuid; v_submission uuid; v_count integer; v_affected integer; v_name text;
begin
 insert into auth.users(id) values(v_editor),(v_other),(v_reviewer);
 insert into app_private.editorial_editors(user_id) values(v_editor),(v_other);
 insert into app_private.reviewers(user_id) values(v_editor),(v_reviewer);
 perform set_config('role','authenticated',true);
 perform set_config('request.jwt.claims',json_build_object('sub',v_editor,'role','authenticated')::text,true);
 insert into app_private.editorial_place_candidates(owner_id,name,category,address,source_note) values(v_editor,'مكان وهمي','cafe','عنوان وهمي','مصدر وهمي') returning id into v_candidate;
 insert into app_private.editorial_submissions(owner_id,candidate_id) values(v_editor,v_candidate) returning id into v_submission;
 begin
  insert into app_private.editorial_submissions(owner_id,candidate_id) values(v_editor,v_candidate);
  raise exception 'Duplicate pending submission allowed';
 exception when unique_violation then null; end;
 update app_private.editorial_place_candidates set name='تعديل تجريبي' where id=v_candidate;
 update app_private.editorial_submissions set status='approved',reviewer_id=v_editor where id=v_submission; get diagnostics v_affected=row_count; if v_affected<>0 then raise exception 'Self review allowed';end if;
 perform set_config('request.jwt.claims',json_build_object('sub',v_other,'role','authenticated')::text,true);
 select count(*) into v_count from app_private.editorial_place_candidates; if v_count<>0 then raise exception 'Other editor saw candidate';end if;
 select count(*) into v_count from app_private.editorial_submissions; if v_count<>0 then raise exception 'Other editor saw submission';end if;
 update app_private.editorial_submissions set status='approved',reviewer_id=v_other where id=v_submission; get diagnostics v_affected=row_count; if v_affected<>0 then raise exception 'Non-reviewer decision allowed';end if;
 perform set_config('request.jwt.claims',json_build_object('sub',v_reviewer,'role','authenticated')::text,true);
 select name into v_name from app_private.editorial_submissions where id=v_submission; if v_name<>'مكان وهمي' then raise exception 'Snapshot changed';end if;
 update app_private.editorial_submissions set status='approved',reviewer_id=v_reviewer,decision_note='مراجعة وهمية' where id=v_submission;get diagnostics v_affected=row_count;if v_affected<>1 then raise exception 'Reviewer decision failed';end if;
 update app_private.editorial_submissions set status='rejected',reviewer_id=v_reviewer where id=v_submission;get diagnostics v_affected=row_count;if v_affected<>0 then raise exception 'Decision mutable';end if;
 perform set_config('role','postgres',true);
 select count(*) into v_count from app_private.editorial_review_events where submission_id=v_submission;if v_count<>1 then raise exception 'Audit event missing';end if;
 if has_schema_privilege('anon','app_private','USAGE') or has_table_privilege('anon','app_private.editorial_submissions','SELECT') or has_table_privilege('authenticated','app_private.editorial_editors','INSERT') or has_table_privilege('authenticated','app_private.editorial_review_events','SELECT') then raise exception 'Unexpected privileges';end if;
end $$;
rollback;
