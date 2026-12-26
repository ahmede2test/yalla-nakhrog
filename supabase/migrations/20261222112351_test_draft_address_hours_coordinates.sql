-- Test project; equivalent to the combined connector migration.
begin;
alter table app_private.place_drafts add column address text not null default '' check (char_length(address) <= 500), add column hours text not null default '' check (char_length(hours) <= 500), add column latitude double precision, add column longitude double precision;
alter table app_private.place_submissions add column address text not null default '' check (char_length(address) <= 500), add column hours text not null default '' check (char_length(hours) <= 500), add column latitude double precision, add column longitude double precision;
alter table app_private.place_drafts add constraint place_drafts_coordinates_valid check ((latitude is null and longitude is null) or (latitude is not null and longitude is not null and latitude between -90 and 90 and longitude between -180 and 180));
alter table app_private.place_submissions add constraint place_submissions_coordinates_valid check ((latitude is null and longitude is null) or (latitude is not null and longitude is not null and latitude between -90 and 90 and longitude between -180 and 180));
grant insert (address,hours,latitude,longitude), update (address,hours,latitude,longitude) on app_private.place_drafts to authenticated;
create or replace function app_private.snapshot_submission() returns trigger language plpgsql security invoker set search_path = pg_catalog as $$ begin select d.name,d.category,d.description,d.address,d.hours,d.latitude,d.longitude into new.name,new.category,new.description,new.address,new.hours,new.latitude,new.longitude from app_private.place_drafts d where d.id=new.draft_id and d.owner_id=auth.uid(); if not found then raise exception 'Draft unavailable' using errcode='42501'; end if; return new; end $$;
commit;
