-- Local staging foundation only; not a public catalog or publication mechanism.
begin;
create table app_private.draft_branches (
 id uuid primary key default gen_random_uuid(),
 draft_id uuid not null references app_private.place_drafts(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete restrict,
 name text not null check(char_length(trim(name)) between 1 and 120),
 address text not null check(char_length(trim(address)) between 1 and 500),
 created_at timestamptz not null default now()
);
create table app_private.draft_offers (
 id uuid primary key default gen_random_uuid(),
 draft_id uuid not null references app_private.place_drafts(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete restrict,
 title text not null check(char_length(trim(title)) between 1 and 120),
 description text not null default '' check(char_length(description)<=1000),
 starts_on date not null,
 ends_on date not null check(ends_on>=starts_on),
 created_at timestamptz not null default now()
);
create index draft_branches_parent on app_private.draft_branches(draft_id);
create index draft_offers_parent on app_private.draft_offers(draft_id);
alter table app_private.draft_branches enable row level security;
alter table app_private.draft_branches force row level security;
alter table app_private.draft_offers enable row level security;
alter table app_private.draft_offers force row level security;
revoke all on app_private.draft_branches,app_private.draft_offers from public,anon,authenticated;
grant select,delete on app_private.draft_branches,app_private.draft_offers to authenticated;
grant insert(draft_id,owner_id,name,address),update(name,address) on app_private.draft_branches to authenticated;
grant insert(draft_id,owner_id,title,description,starts_on,ends_on),update(title,description,starts_on,ends_on) on app_private.draft_offers to authenticated;
create policy branches_owner on app_private.draft_branches for all to authenticated
 using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()) and exists(select 1 from app_private.place_drafts d where d.id=draft_id and d.owner_id=(select auth.uid())));
create policy offers_owner on app_private.draft_offers for all to authenticated
 using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()) and exists(select 1 from app_private.place_drafts d where d.id=draft_id and d.owner_id=(select auth.uid())));
-- Parent lock serializes additions and submission snapshot. Invoker can only see owned data.
create function app_private.limit_draft_extras() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
begin
 perform 1 from app_private.place_drafts d where d.id=new.draft_id and d.owner_id=auth.uid() for update;
 if not found then raise exception 'Draft unavailable' using errcode='42501'; end if;
 if tg_table_name='draft_branches' and (select count(*) from app_private.draft_branches where draft_id=new.draft_id)>=10 then raise exception 'Branch limit' using errcode='23514'; end if;
 if tg_table_name='draft_offers' and (select count(*) from app_private.draft_offers where draft_id=new.draft_id)>=20 then raise exception 'Offer limit' using errcode='23514'; end if;
 return new;
end $$;
revoke all on function app_private.limit_draft_extras() from public,anon,authenticated;
create trigger branch_limit before insert on app_private.draft_branches for each row execute function app_private.limit_draft_extras();
create trigger offer_limit before insert on app_private.draft_offers for each row execute function app_private.limit_draft_extras();
-- Changes serialize with submission snapshots as well as additions.
create function app_private.lock_extra_parent() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if tg_op='DELETE' and pg_trigger_depth()>1 then return old; end if;
 perform 1 from app_private.place_drafts d where d.id=old.draft_id and d.owner_id=auth.uid() for update;
 if not found then raise exception 'Draft unavailable' using errcode='42501'; end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
revoke all on function app_private.lock_extra_parent() from public,anon,authenticated;
create trigger branch_parent_lock before update or delete on app_private.draft_branches for each row execute function app_private.lock_extra_parent();
create trigger offer_parent_lock before update or delete on app_private.draft_offers for each row execute function app_private.lock_extra_parent();
-- Separate immutable submission copy, never publicly readable or owner-writable.
create table app_private.submission_extras (
 submission_id uuid primary key references app_private.place_submissions(id) on delete restrict,
 branches jsonb not null,
 offers jsonb not null
);
alter table app_private.submission_extras enable row level security;
alter table app_private.submission_extras force row level security;
revoke all on app_private.submission_extras from public,anon,authenticated;
grant select on app_private.submission_extras to authenticated;
create policy submission_extras_read on app_private.submission_extras for select to authenticated using(exists(select 1 from app_private.place_submissions s where s.id=submission_id));
create function app_private.snapshot_submission_extras() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform 1 from app_private.place_drafts where id=new.draft_id and owner_id=new.owner_id for update;
 insert into app_private.submission_extras(submission_id,branches,offers) values(new.id,
  coalesce((select jsonb_agg(jsonb_build_object('name',b.name,'address',b.address) order by b.created_at,b.id) from app_private.draft_branches b where b.draft_id=new.draft_id and b.owner_id=new.owner_id),'[]'::jsonb),
  coalesce((select jsonb_agg(jsonb_build_object('title',o.title,'description',o.description,'starts_on',o.starts_on,'ends_on',o.ends_on) order by o.created_at,o.id) from app_private.draft_offers o where o.draft_id=new.draft_id and o.owner_id=new.owner_id),'[]'::jsonb));
 return new;
end $$;
revoke all on function app_private.snapshot_submission_extras() from public,anon,authenticated;
create trigger submission_extras_snapshot after insert on app_private.place_submissions for each row execute function app_private.snapshot_submission_extras();
commit;
