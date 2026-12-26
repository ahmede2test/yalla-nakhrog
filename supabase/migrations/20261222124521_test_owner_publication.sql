-- TEST PROJECT ONLY. Do not apply to production. Feature remains disabled by default.
-- Publication and test-data cleanup must be deployed together.
begin;
create table app_private.owner_catalog_places (
 id uuid primary key default gen_random_uuid(),
 submission_id uuid not null unique references app_private.place_submissions(id) on delete restrict,
 draft_id uuid not null references app_private.place_drafts(id) on delete restrict,
 owner_id uuid not null references auth.users(id) on delete restrict,
 name text not null, category text not null, address text not null,
 description text not null, hours text not null,
 visible boolean not null default true, published_at timestamptz not null default now()
);
create unique index owner_catalog_one_visible_per_draft on app_private.owner_catalog_places(draft_id) where visible;
alter table app_private.owner_catalog_places enable row level security;
alter table app_private.owner_catalog_places force row level security;
revoke all on app_private.owner_catalog_places from public,anon,authenticated;
create function app_private.prototype_publish_owner_approval() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if old.status <> 'pending' or new.status <> 'approved' then return new; end if;
 if auth.uid() is null or new.reviewer_id is distinct from auth.uid() or new.owner_id=auth.uid()
    or not exists(select 1 from app_private.reviewers where user_id=auth.uid()) then
   raise exception 'Reviewer required' using errcode='42501';
 end if;
 -- Lock the parent to serialize successive approvals of the same draft.
 perform 1 from app_private.place_drafts where id=new.draft_id for update;
 update app_private.owner_catalog_places set visible=false where draft_id=new.draft_id and visible;
 insert into app_private.owner_catalog_places(submission_id,draft_id,owner_id,name,category,address,description,hours)
 values(new.id,new.draft_id,new.owner_id,new.name,new.category,new.address,new.description,new.hours);
 return new;
end $$;
revoke all on function app_private.prototype_publish_owner_approval() from public,anon,authenticated;
create trigger prototype_owner_approval after update of status on app_private.place_submissions
 for each row execute function app_private.prototype_publish_owner_approval();
-- The owner may hide their own published snapshot, never restore it without
-- a new review. Session identity is supplied by the server's verified session.
create function app_private.prototype_owner_unpublish(p_id uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare v_updated boolean;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 update app_private.owner_catalog_places set visible=false
 where id=p_id and owner_id=auth.uid() and visible returning true into v_updated;
 return coalesce(v_updated,false);
end $$;
revoke all on function app_private.prototype_owner_unpublish(uuid) from public,anon,authenticated;
grant execute on function app_private.prototype_owner_unpublish(uuid) to authenticated;
create function app_private.prototype_own_publications()
returns table(id uuid,draft_id uuid,name text,visible boolean,published_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
 select p.id,p.draft_id,p.name,p.visible,p.published_at from app_private.owner_catalog_places p
 where p.owner_id=auth.uid() order by p.published_at desc,p.id desc limit 50
$$;
revoke all on function app_private.prototype_own_publications() from public,anon,authenticated;
grant execute on function app_private.prototype_own_publications() to authenticated;
create function app_catalog.prototype_owner_places() returns table(id uuid,name text,category text,address text,description text,published_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
 select p.id,p.name,p.category,p.address,p.description,p.published_at from app_private.owner_catalog_places p where p.visible order by p.published_at desc,p.id desc limit 50
$$;
revoke all on function app_catalog.prototype_owner_places() from public,anon,authenticated;
grant execute on function app_catalog.prototype_owner_places() to anon,authenticated;
create function app_catalog.prototype_owner_detail(p_id uuid)
returns table(id uuid,name text,category text,address text,description text,published_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
 select p.id,p.name,p.category,p.address,p.description,p.published_at
 from app_private.owner_catalog_places p where p.visible and p.id=p_id
$$;
create function app_catalog.prototype_owner_search(p_query text default '',p_category text default '',p_offset integer default 0)
returns table(id uuid,name text,category text,address text,description text,published_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
 select p.id,p.name,p.category,p.address,p.description,p.published_at
 from app_private.owner_catalog_places p where p.visible
 and (coalesce(p_category,'')='' or p.category=p_category)
 and (coalesce(p_query,'')='' or strpos(lower(p.name||' '||p.address||' '||p.description),lower(left(p_query,120)))>0)
 order by p.published_at desc,p.id desc limit 21 offset least(greatest(coalesce(p_offset,0),0),10000)
$$;
revoke all on function app_catalog.prototype_owner_detail(uuid),app_catalog.prototype_owner_search(text,text,integer) from public,anon,authenticated;
grant execute on function app_catalog.prototype_owner_detail(uuid),app_catalog.prototype_owner_search(text,text,integer) to anon,authenticated;
-- Preserve the cleanup guard when introducing this table. This function is
-- test-only and cannot be invoked by app roles. Errors roll back all deletes.
create or replace function yn_test.remove_all_without_demo() returns void
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if exists(select 1 from storage.objects) then raise exception 'Storage objects exist; cleanup is not supported until storage deletion is implemented'; end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app_private' and c.relkind in ('r','p') and c.relname not in ('catalog_events','catalog_places','owner_catalog_places','draft_branches','draft_images','draft_offers','editorial_editors','editorial_place_candidates','editorial_review_events','editorial_submissions','place_drafts','place_submissions','review_events','reviewers','staging_password_changes','staging_sessions','staging_signin_guard','submission_extras','submission_images','user_request_limits')) then raise exception 'Unsupported new app table; update cleanup before proceeding'; end if;
 -- A linked record must be consistently marked before any deletion.
 if exists(select 1 from app_private.owner_catalog_places p where
   (p.owner_id in (select user_id from yn_test.accounts) or p.draft_id in (select draft_id from yn_test.drafts))
   and not (p.owner_id in (select user_id from yn_test.accounts) and p.draft_id in (select draft_id from yn_test.drafts)))
 then raise exception 'Test publication linked to unmarked record; no data deleted'; end if;
 delete from app_private.owner_catalog_places where draft_id in (select draft_id from yn_test.drafts) and owner_id in (select user_id from yn_test.accounts);
 perform yn_test.remove_db_data();
end $$;
revoke all on function yn_test.remove_all_without_demo() from public,anon,authenticated;
commit;
