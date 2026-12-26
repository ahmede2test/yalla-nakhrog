-- LOCAL PROTOTYPE ONLY. Must not be applied until role ownership, cleanup,
-- migration reconciliation and real concurrent PostgreSQL tests are reviewed.
begin;
create table app_private.owner_draft_quota (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 draft_count integer not null check(draft_count>=0)
);
alter table app_private.owner_draft_quota enable row level security;
alter table app_private.owner_draft_quota force row level security;
revoke all on app_private.owner_draft_quota from public,anon,authenticated;
-- Block concurrent draft writes until reconciliation and trigger installation commit.
-- Production rollout still needs a lock-timeout and an operational plan.
lock table app_private.place_drafts in access exclusive mode;
-- Reconcile existing records at migration time; existing owners are not deleted.
insert into app_private.owner_draft_quota(owner_id,draft_count)
 select owner_id,count(*)::integer from app_private.place_drafts group by owner_id;
create function app_private.prototype_draft_quota_insert() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare allowed integer;
begin
 if auth.uid() is null or new.owner_id is distinct from auth.uid() then
  raise exception 'Owner required' using errcode='42501';
 end if;
 insert into app_private.owner_draft_quota as quota(owner_id,draft_count)
 values(new.owner_id,1)
 on conflict(owner_id) do update set draft_count=quota.draft_count+1 where quota.draft_count<10
 returning draft_count into allowed;
 if allowed is null then raise exception 'Draft limit reached' using errcode='P0001',constraint='owner_draft_quota'; end if;
 return new;
end $$;
create function app_private.prototype_draft_quota_delete() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 update app_private.owner_draft_quota set draft_count=draft_count-1 where owner_id=old.owner_id and draft_count>0;
 if not found then raise exception 'Draft quota inconsistent' using errcode='23514'; end if;
 return old;
end $$;
revoke all on function app_private.prototype_draft_quota_insert(),app_private.prototype_draft_quota_delete() from public,anon,authenticated;
create trigger prototype_draft_quota_insert before insert on app_private.place_drafts for each row execute function app_private.prototype_draft_quota_insert();
create trigger prototype_draft_quota_delete after delete on app_private.place_drafts for each row execute function app_private.prototype_draft_quota_delete();
commit;
