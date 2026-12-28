-- Admin full edit rights (2026-12-27): admins may edit and submit any
-- place from the owner workspace; editing a published place republishes
-- its snapshot immediately (admin is the reviewer). Owner-only paths are
-- unchanged for owner accounts. Bodies in prod are ahead of the checked-in
-- migration files, so yn_place_save/yn_place_submit are patched by exact
-- anchors inside a guarded DO block; the short image RPCs are replaced
-- explicitly with the widened ownership check.

do $patch$
declare v_def text;
begin
 select pg_get_functiondef(p.oid) into v_def from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'yn_place_save';
 v_def := replace(v_def, 'v_id uuid; begin', 'v_id uuid; is_admin boolean := exists(select 1 from app.accounts a where a.user_id = u and a.role = ''admin''); v_row app.places%rowtype; begin');
 if position('v_id uuid' in v_def) = 0 then raise exception 'yn_place_save anchor 1 missing'; end if;
 v_def := replace(v_def, 'where id = p_id and owner_id = u and deleted_at is null;', 'where id = p_id and (owner_id = u or is_admin) and deleted_at is null;');
 if position('where id = p_id and (owner_id = u or is_' in v_def) = 0 then raise exception 'yn_place_save anchor 2 missing'; end if;
 v_def := replace(v_def, 'perform app.record_audit(''place_updated'', p_id); return p_id;', 'if is_admin then select * into v_row from app.places where id = p_id; if v_row.published is not null then update app.places set published = jsonb_build_object(''id'', v_row.id, ''name'', v_row.name, ''category'', v_row.category, ''address'', v_row.address, ''phone'', v_row.phone, ''hours'', v_row.hours, ''description'', v_row.description, ''latitude'', v_row.latitude, ''longitude'', v_row.longitude, ''video_url'', v_row.video_url, ''facebook_url'', v_row.facebook_url, ''instagram_url'', v_row.instagram_url, ''website_url'', v_row.website_url, ''opening_hours'', v_row.opening_hours, ''menu_items'', v_row.menu_items, ''branches'', v_row.branches, ''offers'', v_row.offers, ''submitted_at'', coalesce(v_row.published->>''submitted_at'', now()::text)) where id = p_id; end if; end if; perform app.record_audit(''place_updated'', p_id); return p_id;');
 if position('if is_admin then select * into v_row fro' in v_def) = 0 then raise exception 'yn_place_save anchor 3 missing'; end if;
 execute v_def;
 select pg_get_functiondef(p.oid) into v_def from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'yn_place_submit';
 v_def := replace(v_def, 'snap jsonb; begin', 'snap jsonb; is_admin boolean := exists(select 1 from app.accounts a where a.user_id = u and a.role = ''admin''); begin');
 if position('snap jsonb' in v_def) = 0 then raise exception 'yn_place_submit anchor 1 missing'; end if;
 v_def := replace(v_def, 'where id = p_id and owner_id = u and deleted_at is null for update;', 'where id = p_id and (owner_id = u or is_admin) and deleted_at is null for update;');
 if position('where id = p_id and (owner_id = u or is_' in v_def) = 0 then raise exception 'yn_place_submit anchor 2 missing'; end if;
 v_def := replace(v_def, 'where i.place_id = p_id and i.owner_id = u;', 'where i.place_id = p_id and (i.owner_id = u or is_admin);');
 if position('where i.place_id = p_id and (i.owner_id ' in v_def) = 0 then raise exception 'yn_place_submit anchor 3 missing'; end if;
 execute v_def;
end $patch$;

create or replace function public.yn_draft_image_add(p_place uuid, p_data bytea)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']); v_id uuid;
 is_admin boolean := exists(select 1 from app.accounts a where a.user_id = u and a.role = 'admin');
begin
 if p_data is null or octet_length(p_data) < 1 or octet_length(p_data) > 1048576 then raise exception 'Invalid image' using errcode = '22023'; end if;
 if not exists(select 1 from app.places p where p.id = p_place and (p.owner_id = u or is_admin) and p.deleted_at is null) then raise exception 'Forbidden' using errcode = '42501'; end if;
 insert into app_private.draft_images(place_id, owner_id, image_data) values(p_place, u, p_data) returning id into v_id;
 return v_id;
end $function$;

create or replace function public.yn_draft_image_list(p_place uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']);
 is_admin boolean := exists(select 1 from app.accounts a where a.user_id = u and a.role = 'admin');
begin
 if not exists(select 1 from app.places p where p.id = p_place and (p.owner_id = u or is_admin) and p.deleted_at is null) then raise exception 'Forbidden' using errcode = '42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id', i.id) order by i.created_at, i.id) from app_private.draft_images i where i.place_id = p_place and (i.owner_id = u or is_admin)), '[]'::jsonb);
end $function$;

create or replace function public.yn_draft_image_data(p_place uuid, p_image uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']); img app_private.draft_images%rowtype;
 is_admin boolean := exists(select 1 from app.accounts a where a.user_id = u and a.role = 'admin');
begin
 select * into img from app_private.draft_images i where i.id = p_image and i.place_id = p_place and (i.owner_id = u or is_admin);
 if img.id is null then return null; end if;
 return jsonb_build_object('content_type', 'image/jpeg', 'data_b64', encode(img.image_data, 'base64'));
end $function$;

create or replace function public.yn_draft_image_remove(p_place uuid, p_image uuid)
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare u uuid := app.fresh_account_id(array['owner','admin']); v_count integer;
 is_admin boolean := exists(select 1 from app.accounts a where a.user_id = u and a.role = 'admin');
begin
 delete from app_private.draft_images i where i.id = p_image and i.place_id = p_place and (i.owner_id = u or is_admin);
 get diagnostics v_count = row_count;
 return v_count = 1;
end $function$;

