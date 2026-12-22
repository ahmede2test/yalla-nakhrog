-- Applied to the existing shared project; preview application access is separately gated. Trust identity only from a verified PostgREST JWT.
begin;
create function public.journey_publications() returns table(id uuid,draft_id uuid,name text,visible boolean,published_at timestamptz)
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 return query select p.id,p.draft_id,p.name,p.visible,p.published_at from app_private.prototype_own_publications() p;
end $$;
create function public.journey_unpublish(p_id uuid) returns boolean
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 return app_private.prototype_owner_unpublish(p_id);
end $$;
revoke all on function public.journey_publications(),public.journey_unpublish(uuid) from public,anon,authenticated;
grant execute on function public.journey_publications(),public.journey_unpublish(uuid) to authenticated;
commit;
