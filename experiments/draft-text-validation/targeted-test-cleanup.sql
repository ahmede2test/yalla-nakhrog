begin;
set local lock_timeout = '5s';
set local statement_timeout = '15s';
do $cleanup$
declare
  v_drafts uuid[] := array['8e9388ce-d9ec-4375-ac9f-570c39704fbd','12bd6e4e-7ec2-471c-b159-8b6ebd9b57c2']::uuid[];
  v_submissions uuid[] := array['42380d73-ae53-4b59-8087-ef1a2420a69c','051fbec3-f2d6-4bcd-bc00-b80831924804']::uuid[];
  n integer;
begin
  -- Lock parents to prevent new foreign-key references during this transaction.
  perform id from app_private.place_drafts where id=any(v_drafts) order by id for update;
  perform id from app_private.place_submissions where id=any(v_submissions) order by id for update;
  if (select count(*) from app_private.place_drafts where
       (id=v_drafts[1] and owner_id='ccf97a98-3567-4a1b-a554-4d41eef5b48f' and deleted_at is null) or
       (id=v_drafts[2] and owner_id='1e7345d6-e935-49d5-b830-3ec9f39fade6' and deleted_at is null)) <> 2
     or (select count(*) from app_private.place_submissions where
       (id=v_submissions[1] and draft_id=v_drafts[1] and owner_id='ccf97a98-3567-4a1b-a554-4d41eef5b48f' and status='pending') or
       (id=v_submissions[2] and draft_id=v_drafts[2] and owner_id='1e7345d6-e935-49d5-b830-3ec9f39fade6' and status='pending')) <> 2
     or (select count(*) from app_private.place_submissions where draft_id=any(v_drafts)) <> 2
     or (select count(*) from app_private.submission_extras where submission_id=any(v_submissions) and branches='[]'::jsonb and offers='[]'::jsonb) <> 2
     or (select count(*) from yn_test.drafts where draft_id=any(v_drafts)) <> 2
     or exists(select 1 from app_private.draft_branches where draft_id=any(v_drafts))
     or exists(select 1 from app_private.draft_offers where draft_id=any(v_drafts))
     or exists(select 1 from app_private.draft_images where draft_id=any(v_drafts))
     or exists(select 1 from app_private.owner_catalog_places where draft_id=any(v_drafts) or submission_id=any(v_submissions))
     or exists(select 1 from app_private.review_events where submission_id=any(v_submissions))
     or exists(select 1 from app_private.submission_images where submission_id=any(v_submissions))
  then raise exception 'Cleanup cancelled: records or dependencies changed'; end if;

  delete from app_private.submission_extras where submission_id=any(v_submissions);
  get diagnostics n = row_count; if n<>2 then raise exception 'Unexpected extras count'; end if;
  delete from yn_test.drafts where draft_id=any(v_drafts);
  get diagnostics n = row_count; if n<>2 then raise exception 'Unexpected test marker count'; end if;
  delete from app_private.place_submissions where id=any(v_submissions);
  get diagnostics n = row_count; if n<>2 then raise exception 'Unexpected submission count'; end if;
  delete from app_private.place_drafts where id=any(v_drafts);
  get diagnostics n = row_count; if n<>2 then raise exception 'Unexpected draft count'; end if;
end
$cleanup$;
commit;
