-- Isolated staging only: address belongs to the owner draft and immutable review snapshot.
-- Existing records retain an empty address; no publication is performed by this migration.
begin;
alter table app_private.place_drafts add column address text not null default '' check (char_length(address) <= 500);
alter table app_private.place_submissions add column address text not null default '' check (char_length(address) <= 500);
grant insert (address) on app_private.place_drafts to authenticated;
grant update (address) on app_private.place_drafts to authenticated;
create or replace function app_private.snapshot_submission() returns trigger language plpgsql security invoker set search_path = pg_catalog as $$
begin
  select d.name,d.category,d.description,d.address into new.name,new.category,new.description,new.address
  from app_private.place_drafts d where d.id=new.draft_id and d.owner_id=auth.uid();
  if not found then raise exception 'Draft unavailable' using errcode='42501'; end if;
  return new;
end $$;
commit;
