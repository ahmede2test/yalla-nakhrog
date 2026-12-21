-- STAGING ONLY: reviewer controls; not a production security approval.
begin;
alter table app_private.catalog_events add column actor_id uuid references auth.users(id) on delete restrict;
create or replace function app_private.record_catalog_event() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if tg_op='INSERT' then
  insert into app_private.catalog_events(catalog_id,event,database_actor,actor_id) values(new.id,'published',session_user,auth.uid());
 elsif old.visible is distinct from new.visible then
  insert into app_private.catalog_events(catalog_id,event,database_actor,actor_id) values(new.id,case when new.visible then 'restored' else 'hidden' end,session_user,auth.uid());
 end if;
 return new;
end $$;
revoke all on function app_private.record_catalog_event() from public, anon, authenticated;
create function app_private.publication_queue() returns table(submission_id uuid,name text,category text,address text,description text,reviewed_at timestamptz,catalog_id uuid,visible boolean)
language plpgsql stable security definer set search_path=pg_catalog as $$
declare v_user uuid:=auth.uid();
begin
 if v_user is null or not exists(select 1 from app_private.reviewers r where r.user_id=v_user) then raise exception 'Reviewer required' using errcode='42501';end if;
 return query select s.id,s.name,s.category,s.address,s.description,s.reviewed_at,p.id,p.visible
 from app_private.editorial_submissions s left join app_private.catalog_places p on p.submission_id=s.id
 where s.status='approved' and s.owner_id<>v_user order by s.reviewed_at desc,s.id desc limit 50;
end $$;
create function app_private.publish_approved_submission(p_submission uuid) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare v_user uuid:=auth.uid();v_id uuid;
begin
 if v_user is null or not exists(select 1 from app_private.reviewers r where r.user_id=v_user) then raise exception 'Reviewer required' using errcode='42501';end if;
 insert into app_private.catalog_places(submission_id,published_by) values(p_submission,v_user) returning id into v_id;
 return v_id;
end $$;
create function app_private.set_catalog_visibility(p_id uuid,p_visible boolean) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare v_user uuid:=auth.uid();v_found boolean;
begin
 if v_user is null or p_visible is null or not exists(select 1 from app_private.reviewers r where r.user_id=v_user) then raise exception 'Reviewer required' using errcode='42501';end if;
 update app_private.catalog_places p set visible=p_visible where p.id=p_id and exists(select 1 from app_private.editorial_submissions s where s.id=p.submission_id and s.owner_id<>v_user) returning true into v_found;
 return coalesce(v_found,false);
end $$;
revoke all on function app_private.publication_queue(),app_private.publish_approved_submission(uuid),app_private.set_catalog_visibility(uuid,boolean) from public, anon, authenticated;
grant execute on function app_private.publication_queue(),app_private.publish_approved_submission(uuid),app_private.set_catalog_visibility(uuid,boolean) to authenticated;
commit;
