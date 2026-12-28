-- A place is not always one thing: plenty of spots in Shibin El Kom are a café
-- AND a restaurant. `category` stays the primary type (everything already reads
-- it), `categories` holds the full set the owner ticked.

alter table app.places add column if not exists categories jsonb;

update app.places
set categories = jsonb_build_array(category)
where categories is null;

update app.places
set published = published || jsonb_build_object('categories', jsonb_build_array(published->>'category'))
where published is not null
  and deleted_at is null
  and not jsonb_exists(published, 'categories');

-- yn_place_save gains p_categories. Body patched from the live definition so
-- no hand-copied logic can drift; every replacement is asserted.
do $mig$
declare d text; n text;
begin
 d := pg_get_functiondef('public.yn_place_save(uuid,text,text,text,text,text,text,double precision,double precision,text,text,text,text,jsonb,jsonb,jsonb,jsonb,jsonb)'::regprocedure);

 n := replace(d, 'p_amenities jsonb DEFAULT NULL::jsonb)', 'p_amenities jsonb DEFAULT NULL::jsonb, p_categories jsonb DEFAULT NULL::jsonb)');
 if n = d then raise exception 'categories: signature patch failed'; end if; d := n;

 n := replace(d, 'if p_amenities is not null and (',
  'if p_categories is not null and (jsonb_typeof(p_categories) <> ''array'' or jsonb_array_length(p_categories) < 1 or jsonb_array_length(p_categories) > 3 or exists(select 1 from jsonb_array_elements(p_categories) e where jsonb_typeof(e) <> ''string'' or (e #>> ''{}'') not in (''restaurant'',''cafe'',''entertainment'')) or jsonb_array_length(p_categories) <> (select count(distinct e2 #>> ''{}'') from jsonb_array_elements(p_categories) e2)) then raise exception ''Invalid categories'' using errcode=''22023''; end if; if p_amenities is not null and (');
 if n = d then raise exception 'categories: validation patch failed'; end if; d := n;

 n := replace(d, 'branches, offers, amenities) values(u,', 'branches, offers, amenities, categories) values(u,');
 if n = d then raise exception 'categories: insert columns patch failed'; end if; d := n;

 n := replace(d, 'p_branches, p_offers, p_amenities) returning id into v_id;', 'p_branches, p_offers, p_amenities, coalesce(p_categories, jsonb_build_array(p_category))) returning id into v_id;');
 if n = d then raise exception 'categories: insert values patch failed'; end if; d := n;

 n := replace(d, 'amenities = p_amenities where id = p_id', 'amenities = p_amenities, categories = coalesce(p_categories, jsonb_build_array(p_category)) where id = p_id');
 if n = d then raise exception 'categories: update patch failed'; end if; d := n;

 n := replace(d, '''amenities'', v_row.amenities, ''submitted_at''', '''amenities'', v_row.amenities, ''categories'', v_row.categories, ''submitted_at''');
 if n = d then raise exception 'categories: republish patch failed'; end if; d := n;

 execute 'drop function public.yn_place_save(uuid,text,text,text,text,text,text,double precision,double precision,text,text,text,text,jsonb,jsonb,jsonb,jsonb,jsonb)';
 execute n;
 execute 'grant execute on function public.yn_place_save(uuid,text,text,text,text,text,text,double precision,double precision,text,text,text,text,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb) to anon, authenticated, service_role';
end $mig$;

do $mig$
declare d text; n text; fallback text := 'coalesce(pl.published->''categories'', jsonb_build_array(pl.published->>''category''))';
begin
 d := pg_get_functiondef('public.yn_place_submit(uuid)'::regprocedure);
 n := replace(d, '''amenities'', pl.amenities, ''submitted_at'', now());', '''amenities'', pl.amenities, ''categories'', pl.categories, ''submitted_at'', now());');
 if n = d then raise exception 'categories: submit patch failed'; end if;
 execute n;

 d := pg_get_functiondef('public.yn_review_queue()'::regprocedure);
 n := replace(d, '''amenities'', coalesce(s.snapshot->''amenities'',''[]''::jsonb),', '''amenities'', coalesce(s.snapshot->''amenities'',''[]''::jsonb), ''categories'', coalesce(s.snapshot->''categories'', jsonb_build_array(s.snapshot->>''category'')),');
 if n = d then raise exception 'categories: review queue patch failed'; end if;
 execute n;

 d := pg_get_functiondef('public.yn_owner_places()'::regprocedure);
 n := replace(d, '''amenities'', pl.amenities,', '''amenities'', pl.amenities, ''categories'', pl.categories,');
 if n = d then raise exception 'categories: owner places patch failed'; end if;
 execute n;

 d := pg_get_functiondef('public.yn_public_catalog(text,text,integer,uuid)'::regprocedure);
 n := replace(d, '''amenities'', coalesce(pl.published->''amenities'',''[]''::jsonb),', '''amenities'', coalesce(pl.published->''amenities'',''[]''::jsonb), ''categories'', ' || fallback || ',');
 if n = d then raise exception 'categories: catalog output patch failed'; end if; d := n;
 n := replace(d, 'pl.published->>''category'' = p_category or (p_category = ''food'' and pl.published->>''category'' in (''restaurant'',''cafe''))',
  'jsonb_exists(' || fallback || ', p_category) or (p_category = ''food'' and (jsonb_exists(' || fallback || ', ''restaurant'') or jsonb_exists(' || fallback || ', ''cafe'')))');
 if n = d then raise exception 'categories: catalog filter patch failed'; end if;
 execute n;

 d := pg_get_functiondef('public.yn_public_counts()'::regprocedure);
 n := replace(d, '''restaurant'', count(*) filter (where pl.published->>''category'' = ''restaurant''),', '''restaurant'', count(*) filter (where jsonb_exists(' || fallback || ', ''restaurant'')),');
 if n = d then raise exception 'categories: counts restaurant patch failed'; end if; d := n;
 n := replace(d, '''cafe'', count(*) filter (where pl.published->>''category'' = ''cafe''),', '''cafe'', count(*) filter (where jsonb_exists(' || fallback || ', ''cafe'')),');
 if n = d then raise exception 'categories: counts cafe patch failed'; end if; d := n;
 n := replace(d, '''entertainment'', count(*) filter (where pl.published->>''category'' = ''entertainment''),', '''entertainment'', count(*) filter (where jsonb_exists(' || fallback || ', ''entertainment'')),');
 if n = d then raise exception 'categories: counts entertainment patch failed'; end if; d := n;
 n := replace(d, '''food'', count(*) filter (where pl.published->>''category'' in (''restaurant'',''cafe'')),', '''food'', count(*) filter (where jsonb_exists(' || fallback || ', ''restaurant'') or jsonb_exists(' || fallback || ', ''cafe'')),');
 if n = d then raise exception 'categories: counts food patch failed'; end if;
 execute n;
end $mig$;
