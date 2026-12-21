-- Isolated staging only. Preserve the submitted hours as part of the review snapshot.
begin;
alter table app_private.place_drafts add column hours text not null default '' check (char_length(hours) <= 500);
alter table app_private.place_submissions add column hours text not null default '' check (char_length(hours) <= 500);
grant insert (hours) on app_private.place_drafts to authenticated;
grant update (hours) on app_private.place_drafts to authenticated;
create or replace function app_private.snapshot_submission() returns trigger language plpgsql security invoker set search_path = pg_catalog as $$
begin
  select d.name,d.category,d.description,d.address,d.hours into new.name,new.category,new.description,new.address,new.hours
  from app_private.place_drafts d where d.id=new.draft_id and d.owner_id=auth.uid();
  if not found then raise exception 'Draft unavailable' using errcode='42501'; end if;
  return new;
end $$;
commit;
