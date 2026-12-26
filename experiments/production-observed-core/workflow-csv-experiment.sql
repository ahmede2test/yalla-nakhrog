-- DISPOSABLE LOCAL FIXTURE ONLY. Not a migration; never apply to Supabase.
-- Reconstructed schema and fake claims, not a real Auth/RLS/permissions test.
-- Receipt stores IDs, not another copy of the submitted payload. Retry compares
-- against the existing review snapshots; their integrity and retention must be
-- assured independently. Owner consent, SECURITY DEFINER ownership, input parity,
-- abuse limits and production schema MUST be redesigned/reviewed.
begin;
create table app.experimental_csv_receipts (
 actor uuid not null references auth.users(id), batch_id uuid not null,
 owner_id uuid not null references auth.users(id), submission_ids uuid[] not null default array[]::uuid[],
 imported_count integer not null check(imported_count between 1 and 100),
 check(cardinality(submission_ids) in (0, imported_count)),
 primary key(actor,batch_id)
);
alter table app.experimental_csv_receipts enable row level security;
revoke all on app.experimental_csv_receipts from public,anon,authenticated;


-- Test-only UTF-16 unit count matches JavaScript String.length for valid text.
-- Not a general Unicode security library or proof of production parity.
create function app.experimental_csv_utf16_length(value text) returns integer
language sql immutable strict set search_path='' as $$
 select pg_catalog.char_length(value) + pg_catalog.char_length(value)
  - pg_catalog.char_length(pg_catalog.regexp_replace(value,U&'[\+010000-\+10FFFF]','','g'))
$$;

create function app.experimental_validate_csv_row(item jsonb) returns void
language plpgsql immutable set search_path='' as $$
declare keys text[]; field text; value text; name text; phone text;
 -- ECMAScript whitespace used by trim()/\s, plus C0 control characters.
 ws constant text:=U&'[[:space:]\00A0\1680\2000-\200A\2028\2029\202F\205F\3000\FEFF]';
 name_forbidden constant text:=U&'[\0001-\001F\007F-\009F\2028\2029\202A-\202E\2066-\2069]';
 text_forbidden constant text:=U&'[\0001-\0008\000B\000C\000D\000E-\001F\007F-\009F\202A-\202E\2066-\2069]';
begin
 if pg_catalog.jsonb_typeof(item) is distinct from 'object' then raise exception 'invalid row' using errcode='22023'; end if;
 select pg_catalog.array_agg(key order by key) into keys from pg_catalog.jsonb_object_keys(item) as t(key);
 if keys is distinct from array['address','category','description','hours','name','phone']::text[] then raise exception 'invalid columns' using errcode='22023'; end if;
 foreach field in array keys loop
  if pg_catalog.jsonb_typeof(item->field) is distinct from 'string' then raise exception 'invalid type' using errcode='22023'; end if;
  value:=item->>field;
  -- The application sends normalized data. Reject a bypass that is not NFC;
  -- provider/PostgreSQL Unicode version differences still require review.
  if value is distinct from pg_catalog.normalize(value,'NFC') then raise exception 'not normalized' using errcode='22023'; end if;
 end loop;
 name:=item->>'name';phone:=item->>'phone';
 if name='' or app.experimental_csv_utf16_length(name)>80 or
    name ~ name_forbidden or name ~ '^[=+@-]' or
    name is distinct from pg_catalog.btrim(pg_catalog.regexp_replace(name,ws||'+',' ','g')) or
    name !~ '[[:alnum:]ء-ي٠-٩۰-۹]' then
  raise exception 'invalid name' using errcode='22023';
 end if;
 if (item->>'category') not in ('restaurant','cafe','entertainment') then raise exception 'invalid category' using errcode='22023'; end if;
 foreach field in array array['address','hours','description'] loop
  value:=item->>field;
  if app.experimental_csv_utf16_length(value)>(case when field='description' then 1000 else 500 end) or
     value ~ text_forbidden or value ~ ('^'||ws||'|'||ws||'$') or value ~ '^[=+@-]' then
   raise exception 'invalid text' using errcode='22023';
  end if;
 end loop;
 if app.experimental_csv_utf16_length(phone)>30 or phone is distinct from pg_catalog.btrim(phone) or
    (phone<>'' and phone !~ '^\+?[0-9٠-٩۰-۹ ()-]+$') then
  raise exception 'invalid phone' using errcode='22023';
 end if;
end $$;
revoke all on function app.experimental_csv_utf16_length(text),app.experimental_validate_csv_row(jsonb) from public,anon,authenticated;

create function public.experimental_csv_import(p_batch uuid,p_owner uuid,p_rows jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=app.gate('admin'); inserted boolean; receipt app.experimental_csv_receipts%rowtype;
 item jsonb; place_id uuid; submission_id uuid; place app.places%rowtype;
 ids uuid[]:=array[]::uuid[]; existing_rows jsonb; found_count bigint; unique_count bigint;
begin
 if p_batch is null or p_owner is null or p_owner=actor_id or
    p_rows is null or jsonb_typeof(p_rows) is distinct from 'array' then
  raise exception 'invalid batch' using errcode='22023';
 end if;
 if pg_catalog.jsonb_array_length(p_rows) not between 1 and 100 or pg_catalog.octet_length(p_rows::text)>1048576 then
  raise exception 'invalid batch size' using errcode='22023';
 end if;
 if not exists(select 1 from app.accounts where user_id=p_owner and role='owner') then
  raise exception 'owner unavailable' using errcode='42501';
 end if;
 -- The unique index serializes concurrent retries. The receipt and every row
 -- commit together; a conflicting payload is never treated as a retry.
 insert into app.experimental_csv_receipts(actor,batch_id,owner_id,imported_count)
 values(actor_id,p_batch,p_owner,pg_catalog.jsonb_array_length(p_rows))
 on conflict(actor,batch_id) do nothing returning true into inserted;
 if not coalesce(inserted,false) then
  select * into receipt from app.experimental_csv_receipts where actor=actor_id and batch_id=p_batch;
  if not found or pg_catalog.cardinality(receipt.submission_ids)<>receipt.imported_count then
   raise exception 'receipt unavailable' using errcode='P0001';
  end if;
  select pg_catalog.count(*),pg_catalog.count(distinct s.id),pg_catalog.jsonb_agg(s.snapshot order by r.ord)
   into found_count,unique_count,existing_rows
   from pg_catalog.unnest(receipt.submission_ids) with ordinality as r(id,ord)
   join app.submissions s on s.id=r.id;
  if found_count<>receipt.imported_count or unique_count<>receipt.imported_count then
   raise exception 'receipt unavailable' using errcode='P0001';
  end if;
  if receipt.owner_id<>p_owner or existing_rows is distinct from p_rows then
   raise exception 'batch conflict' using errcode='23505';
  end if;
  return receipt.imported_count;
 end if;
 for item in select value from pg_catalog.jsonb_array_elements(p_rows) loop
  perform app.experimental_validate_csv_row(item);
  insert into app.places(owner_id,name,category,address,phone,hours,description)
   values(p_owner,pg_catalog.btrim(item->>'name'),item->>'category',item->>'address',item->>'phone',item->>'hours',item->>'description') returning id into place_id;
  select * into place from app.places where id=place_id;
  insert into app.submissions(place_id,snapshot) values(place_id,pg_catalog.jsonb_build_object(
   'name',place.name,'category',place.category,'address',place.address,'phone',place.phone,'hours',place.hours,'description',place.description)) returning id into submission_id;
  ids:=pg_catalog.array_append(ids,submission_id);
 end loop;
 update app.experimental_csv_receipts set submission_ids=ids where actor=actor_id and batch_id=p_batch;
 if not found then raise exception 'receipt unavailable' using errcode='P0001'; end if;
 insert into app.audit(actor,action,target) values(actor_id,'csv_import',p_batch);
 return pg_catalog.jsonb_array_length(p_rows);
end $$;
revoke all on function public.experimental_csv_import(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.experimental_csv_import(uuid,uuid,jsonb) to authenticated;
commit;
