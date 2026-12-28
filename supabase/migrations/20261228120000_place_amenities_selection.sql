-- Structured, owner-selected place amenities.
-- The owner now ticks the amenities their place really has; the keyword
-- inference stays only as a legacy fallback for rows saved before this
-- column existed. Nothing is invented: an empty array means "not stated".

alter table app.places add column if not exists amenities jsonb;

-- Same label set and same trigger words as src/lib/amenities.ts, used only to
-- backfill existing rows so the pages keep showing exactly what they showed
-- before this migration.
create or replace function app.derive_amenities(txt text) returns jsonb
language sql immutable set search_path to '' as $fn$
 select coalesce(jsonb_agg(v.id order by v.ord), '[]'::jsonb)
 from (values ('wifi',1),('outdoor',2),('indoor',3),('work',4),('delivery',5),('cards',6),('open24',7),('family',8),('screens',9),('parking',10),('specialty',11)) as v(id,ord)
 where case v.id
  when 'wifi' then coalesce(txt,'') ~* '(واي ?فاي|wi-?fi|إنترنت|انترنت)'
  when 'outdoor' then coalesce(txt,'') ~* '(قعدة خارجية|جلسة خارجية|قعدة برا|outdoor)'
  when 'indoor' then coalesce(txt,'') ~* '(قعدة داخلية|جلسة داخلية|قعدة جوه)'
  when 'work' then coalesce(txt,'') ~* '(شغل|مذاكرة|لابتوب|لاب توب)'
  when 'delivery' then coalesce(txt,'') ~* '(توصيل|ديليفري)'
  when 'cards' then coalesce(txt,'') ~* '(بطاقات|فيزا|ماستر كارد)'
  when 'open24' then coalesce(txt,'') ~* '(مدار الساعة|طوال اليوم|مفتوح ٢٤|مفتوح 24|٢٤ ساعة|24 ساعة)'
  when 'family' then coalesce(txt,'') ~* '(عائلات|أطفال|اطفال)'
  when 'screens' then coalesce(txt,'') ~* '(شاشات|ماتشات|مباريات)'
  when 'parking' then coalesce(txt,'') ~* '(باركينج|جراج|ركن سيارات)'
  when 'specialty' then coalesce(txt,'') ~* '(قهوة مختصة|إسبريسو|اسبريسو|لاتيه|كابتشينو)'
  else false end
$fn$;

update app.places
set amenities = app.derive_amenities(coalesce(name,'')||' '||coalesce(description,'')||' '||coalesce(hours,''))
where amenities is null;

update app.places
set published = published || jsonb_build_object(
  'amenities',
  app.derive_amenities(coalesce(published->>'name','')||' '||coalesce(published->>'description','')||' '||coalesce(published->>'hours',''))
)
where published is not null
  and deleted_at is null
  and not jsonb_exists(published,'amenities');

-- yn_place_save gains p_amenities. The body is patched from the live
-- definition so no hand-copied logic can drift; every replacement is asserted.
do $mig$
declare d text; n text;
begin
 d := pg_get_functiondef('public.yn_place_save(uuid,text,text,text,text,text,text,double precision,double precision,text,text,text,text,jsonb,jsonb,jsonb,jsonb)'::regprocedure);

 n := replace(d, 'p_offers jsonb DEFAULT NULL::jsonb)', 'p_offers jsonb DEFAULT NULL::jsonb, p_amenities jsonb DEFAULT NULL::jsonb)');
 if n = d then raise exception 'amenities: save signature patch failed'; end if; d := n;

 n := replace(d, 'if p_id is null then insert into app.places(',
  'if p_amenities is not null and (jsonb_typeof(p_amenities) <> ''array'' or jsonb_array_length(p_amenities) > 14 or exists(select 1 from jsonb_array_elements(p_amenities) e where jsonb_typeof(e) <> ''string'' or length(btrim(e #>> ''{}'')) < 1 or length(e #>> ''{}'') > 40) or jsonb_array_length(p_amenities) <> (select count(distinct e2 #>> ''{}'') from jsonb_array_elements(p_amenities) e2)) then raise exception ''Invalid amenities'' using errcode=''22023''; end if; if p_id is null then insert into app.places(');
 if n = d then raise exception 'amenities: save validation patch failed'; end if; d := n;

 n := replace(d, 'branches, offers) values(u,', 'branches, offers, amenities) values(u,');
 if n = d then raise exception 'amenities: save insert columns patch failed'; end if; d := n;

 n := replace(d, 'p_branches, p_offers) returning id into v_id;', 'p_branches, p_offers, p_amenities) returning id into v_id;');
 if n = d then raise exception 'amenities: save insert values patch failed'; end if; d := n;

 n := replace(d, 'offers = p_offers where id = p_id and (owner_id = u or is_admin)', 'offers = p_offers, amenities = p_amenities where id = p_id and (owner_id = u or is_admin)');
 if n = d then raise exception 'amenities: save update patch failed'; end if; d := n;

 n := replace(d, '''offers'', v_row.offers, ''submitted_at''', '''offers'', v_row.offers, ''amenities'', v_row.amenities, ''submitted_at''');
 if n = d then raise exception 'amenities: save admin republish patch failed'; end if; d := n;

 execute 'drop function public.yn_place_save(uuid,text,text,text,text,text,text,double precision,double precision,text,text,text,text,jsonb,jsonb,jsonb,jsonb)';
 execute n;
 execute 'grant execute on function public.yn_place_save(uuid,text,text,text,text,text,text,double precision,double precision,text,text,text,text,jsonb,jsonb,jsonb,jsonb,jsonb) to anon, authenticated, service_role';
end $mig$;

-- Submission snapshot carries the ticked amenities into review, and the
-- approved snapshot carries them to the public directory.
do $mig$
declare d text; n text;
begin
 d := pg_get_functiondef('public.yn_place_submit(uuid)'::regprocedure);
 n := replace(d, '''offers'', pl.offers, ''submitted_at'', now());', '''offers'', pl.offers, ''amenities'', pl.amenities, ''submitted_at'', now());');
 if n = d then raise exception 'amenities: submit snapshot patch failed'; end if;
 execute n;

 d := pg_get_functiondef('public.yn_review_queue()'::regprocedure);
 n := replace(d, '''offers'', coalesce(s.snapshot->''offers'',''[]''::jsonb),', '''offers'', coalesce(s.snapshot->''offers'',''[]''::jsonb), ''amenities'', coalesce(s.snapshot->''amenities'',''[]''::jsonb),');
 if n = d then raise exception 'amenities: review queue patch failed'; end if;
 execute n;

 d := pg_get_functiondef('public.yn_public_catalog(text,text,integer,uuid)'::regprocedure);
 n := replace(d, '''offers'', coalesce(pl.published->''offers'',''[]''::jsonb),', '''offers'', coalesce(pl.published->''offers'',''[]''::jsonb), ''amenities'', coalesce(pl.published->''amenities'',''[]''::jsonb),');
 if n = d then raise exception 'amenities: public catalog patch failed'; end if;
 execute n;

 d := pg_get_functiondef('public.yn_owner_places()'::regprocedure);
 n := replace(d, '''offers'', pl.offers, ''menu_items'', pl.menu_items,', '''offers'', pl.offers, ''menu_items'', pl.menu_items, ''amenities'', pl.amenities,');
 if n = d then raise exception 'amenities: owner places patch failed'; end if;
 execute n;
end $mig$;
