-- Applied to the existing shared project; preview application access is separately gated. Intended to be reached through PostgREST, which must
-- validate the user's Supabase JWT before auth.uid() is consumed. Do not deploy
-- without API exposure, rate limits, real JWT and RLS integration testing.
begin;
create function public.journey_draft_list()
returns table(id uuid,name text,category text,description text,address text,hours text,latitude double precision,longitude double precision)
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 return query select d.id,d.name,d.category,d.description,d.address,d.hours,d.latitude,d.longitude
 from app_private.place_drafts d where d.owner_id=auth.uid() order by d.created_at desc,d.id desc limit 50;
end $$;
create function public.journey_draft_create(p_name text,p_category text,p_description text,p_address text,p_hours text,p_latitude double precision,p_longitude double precision)
returns table(id uuid,name text,category text,description text,address text,hours text,latitude double precision,longitude double precision)
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 return query insert into app_private.place_drafts as d(owner_id,name,category,description,address,hours,latitude,longitude)
 values(auth.uid(),p_name,p_category,p_description,p_address,p_hours,p_latitude,p_longitude)
 returning d.id,d.name,d.category,d.description,d.address,d.hours,d.latitude,d.longitude;
end $$;
create function public.journey_draft_update(p_id uuid,p_name text,p_category text,p_description text,p_address text,p_hours text,p_latitude double precision,p_longitude double precision)
returns table(id uuid,name text,category text,description text,address text,hours text,latitude double precision,longitude double precision)
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 return query update app_private.place_drafts d set name=p_name,category=p_category,description=p_description,address=p_address,hours=p_hours,latitude=p_latitude,longitude=p_longitude,updated_at=now()
 where d.id=p_id and d.owner_id=auth.uid()
 returning d.id,d.name,d.category,d.description,d.address,d.hours,d.latitude,d.longitude;
end $$;
create function public.journey_draft_delete(p_id uuid) returns boolean
language plpgsql security invoker set search_path=pg_catalog as $$
declare removed boolean;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 delete from app_private.place_drafts d where d.id=p_id and d.owner_id=auth.uid() returning true into removed;
 return coalesce(removed,false);
end $$;
revoke all on function public.journey_draft_list(),public.journey_draft_create(text,text,text,text,text,double precision,double precision),public.journey_draft_update(uuid,text,text,text,text,text,double precision,double precision),public.journey_draft_delete(uuid) from public,anon,authenticated;
grant execute on function public.journey_draft_list(),public.journey_draft_create(text,text,text,text,text,double precision,double precision),public.journey_draft_update(uuid,text,text,text,text,text,double precision,double precision),public.journey_draft_delete(uuid) to authenticated;
commit;
