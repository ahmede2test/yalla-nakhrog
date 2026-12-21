-- Run only against the isolated staging project, with a privileged test connection.
-- Creates synthetic users within a rolled-back transaction; sends no email.
begin;
do $$
declare v_owner uuid:=gen_random_uuid(); v_other uuid:=gen_random_uuid(); v_reviewer uuid:=gen_random_uuid(); v_draft uuid; v_submission uuid; v_affected integer; v_count integer;
begin
 insert into auth.users(id) values(v_owner),(v_other),(v_reviewer);
 insert into app_private.reviewers(user_id) values(v_owner),(v_reviewer);
 perform set_config('role','authenticated',true);
 perform set_config('request.jwt.claims',json_build_object('sub',v_owner,'role','authenticated')::text,true);
 insert into app_private.place_drafts(owner_id,name,category,description) values(v_owner,'مكان اختبار وهمي','cafe','بيانات غير حقيقية') returning id into v_draft;
 insert into app_private.place_submissions(owner_id,draft_id) values(v_owner,v_draft) returning id into v_submission;
 perform set_config('request.jwt.claims',json_build_object('sub',v_other,'role','authenticated')::text,true);
 select count(*) into v_count from app_private.place_drafts; if v_count<>0 then raise exception 'Isolation failed: other user saw draft'; end if;
 select count(*) into v_count from app_private.place_submissions; if v_count<>0 then raise exception 'Isolation failed: other user saw submission'; end if;
 update app_private.place_submissions set status='approved',reviewer_id=v_other where id=v_submission; get diagnostics v_affected = row_count; if v_affected<>0 then raise exception 'Non-reviewer could review'; end if;
 perform set_config('request.jwt.claims',json_build_object('sub',v_owner,'role','authenticated')::text,true);
 update app_private.place_submissions set status='approved',reviewer_id=v_owner where id=v_submission; get diagnostics v_affected = row_count; if v_affected<>0 then raise exception 'Owner reviewed own submission'; end if;
 perform set_config('request.jwt.claims',json_build_object('sub',v_reviewer,'role','authenticated')::text,true);
 update app_private.place_submissions set status='approved',reviewer_id=v_reviewer,decision_note='اختبار' where id=v_submission; get diagnostics v_affected = row_count; if v_affected<>1 then raise exception 'Reviewer decision failed'; end if;
 update app_private.place_submissions set status='rejected',reviewer_id=v_reviewer where id=v_submission; get diagnostics v_affected = row_count; if v_affected<>0 then raise exception 'Decision was mutable'; end if;
 perform set_config('role','postgres',true);
 select count(*) into v_count from app_private.review_events e where e.submission_id=v_submission; if v_count<>1 then raise exception 'Review audit event missing'; end if;
end $$;
rollback;
