-- LOCAL PREVIEW PROTOTYPE ONLY: do not apply to shared database.
-- RPCs are directly callable by authenticated users independent of app flags.
-- No public image access, content moderation or production storage quota.
begin;
create function public.journey_image_list(p_draft uuid) returns table(id uuid)
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 return query select i.id from app_private.draft_images i where i.draft_id=p_draft and i.owner_id=auth.uid() order by i.created_at,i.id;
end $$;
create function public.journey_image_create(p_draft uuid,p_data text) returns table(id uuid)
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 -- Bounded transport only: image decoding/re-encoding happens in the app on
 -- upload AND every read. An authenticated user can call this RPC directly.
 if p_data is null or length(p_data)>1398104 or length(p_data)=0 then raise exception 'Invalid image' using errcode='22023'; end if;
 return query insert into app_private.draft_images as i(owner_id,draft_id,image_data) values(auth.uid(),p_draft,decode(p_data,'base64')) returning i.id;
end $$;
create function public.journey_image_get(p_draft uuid,p_image uuid) returns table(data text)
language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 return query select encode(i.image_data,'base64') from app_private.draft_images i where i.draft_id=p_draft and i.id=p_image and i.owner_id=auth.uid();
end $$;
create function public.journey_image_delete(p_draft uuid,p_image uuid) returns boolean
language plpgsql security invoker set search_path=pg_catalog as $$
declare removed boolean;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if not app_private.consume_request_quota() then raise exception 'Too many requests' using errcode='P0001'; end if;
 delete from app_private.draft_images i where i.draft_id=p_draft and i.id=p_image and i.owner_id=auth.uid() returning true into removed;
 return coalesce(removed,false);
end $$;
revoke all on function public.journey_image_list(uuid),public.journey_image_create(uuid,text),public.journey_image_get(uuid,uuid),public.journey_image_delete(uuid,uuid) from public,anon,authenticated;
grant execute on function public.journey_image_list(uuid),public.journey_image_create(uuid,text),public.journey_image_get(uuid,uuid),public.journey_image_delete(uuid,uuid) to authenticated;
commit;
