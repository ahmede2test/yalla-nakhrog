-- PRE-LAUNCH / TEST ONLY. Admin-controlled publication; no public writes.
-- The table stores the approved snapshot only; source notes stay private.
begin;
create table app_private.catalog_places (
 id uuid primary key default gen_random_uuid(),
 submission_id uuid not null unique references app_private.editorial_submissions(id) on delete restrict,
 published_by uuid not null references auth.users(id) on delete restrict,
 name text not null check(char_length(trim(name)) between 1 and 120),
 category text not null check(category in ('restaurant','cafe','entertainment')),
 address text not null check(char_length(address)<=300),
 description text not null check(char_length(description)<=3000),
 visible boolean not null default true,
 published_at timestamptz not null default now()
);
alter table app_private.catalog_places enable row level security;
alter table app_private.catalog_places force row level security;
revoke all on app_private.catalog_places from public, anon, authenticated;
create function app_private.snapshot_catalog_place() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
begin
 select s.name,s.category,s.address,s.description into new.name,new.category,new.address,new.description
 from app_private.editorial_submissions s
 where s.id=new.submission_id and s.status='approved' and s.owner_id<>new.published_by
 and exists(select 1 from app_private.reviewers r where r.user_id=new.published_by);
 if not found then raise exception 'Approved submission and authorized publisher required' using errcode='42501'; end if;
 new.visible=true;new.published_at=now();return new;
end $$;
revoke all on function app_private.snapshot_catalog_place() from public, anon, authenticated;
create trigger catalog_approved_snapshot before insert on app_private.catalog_places for each row execute function app_private.snapshot_catalog_place();
-- Snapshot data cannot be altered in place; only visibility may change.
create function app_private.guard_catalog_snapshot() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if (new.id,new.submission_id,new.published_by,new.name,new.category,new.address,new.description,new.published_at)
    is distinct from (old.id,old.submission_id,old.published_by,old.name,old.category,old.address,old.description,old.published_at)
 then raise exception 'Published snapshot is immutable' using errcode='42501'; end if;
 return new;
end $$;
revoke all on function app_private.guard_catalog_snapshot() from public, anon, authenticated;
create trigger catalog_snapshot_immutable before update on app_private.catalog_places for each row execute function app_private.guard_catalog_snapshot();
create table app_private.catalog_events (
 id uuid primary key default gen_random_uuid(),
 catalog_id uuid not null references app_private.catalog_places(id) on delete restrict,
 event text not null check(event in ('published','hidden','restored')),
 database_actor text not null,
 created_at timestamptz not null default now()
);
alter table app_private.catalog_events enable row level security;
alter table app_private.catalog_events force row level security;
revoke all on app_private.catalog_events from public, anon, authenticated;
create function app_private.record_catalog_event() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if tg_op='INSERT' then
  insert into app_private.catalog_events(catalog_id,event,database_actor) values(new.id,'published',session_user);
 elsif old.visible is distinct from new.visible then
  insert into app_private.catalog_events(catalog_id,event,database_actor) values(new.id,case when new.visible then 'restored' else 'hidden' end,session_user);
 end if;
 return new;
end $$;
revoke all on function app_private.record_catalog_event() from public, anon, authenticated;
create trigger catalog_record_event after insert or update on app_private.catalog_places for each row execute function app_private.record_catalog_event();
-- Public list is deliberately minimal and capped; the app_private schema stays private.
create schema if not exists app_catalog;
revoke all on schema app_catalog from public, anon, authenticated;
grant usage on schema app_catalog to anon, authenticated;
create function app_catalog.visible_places() returns table(id uuid,name text,category text,address text,description text,published_at timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
 select p.id,p.name,p.category,p.address,p.description,p.published_at from app_private.catalog_places p where p.visible=true order by p.published_at desc,p.id desc limit 50
$$;
revoke all on function app_catalog.visible_places() from public, anon, authenticated;
grant execute on function app_catalog.visible_places() to anon, authenticated;
commit;
