-- DISPOSABLE LOCAL FIXTURE ONLY. Not a migration; never apply to Supabase.
-- Reconstructed schema and fake claims, not a real Auth/RLS/permissions test.
-- Receipt stores the full submitted payload (including phone) for exact equality;
-- retention, sensitive-data handling, owner consent, SECURITY DEFINER ownership,
-- input parity, abuse limits and production schema MUST be redesigned/reviewed.
begin;
create table app.experimental_csv_receipts (
 actor uuid not null references auth.users(id), batch_id uuid not null,
 owner_id uuid not null references auth.users(id), payload jsonb not null,
 imported_count integer not null check(imported_count between 1 and 100),
 primary key(actor,batch_id)
);
alter table app.experimental_csv_receipts enable row level security;
revoke all on app.experimental_csv_receipts from public,anon,authenticated;

create function public.experimental_csv_import(p_batch uuid,p_owner uuid,p_rows jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=app.gate('admin'); inserted boolean; receipt app.experimental_csv_receipts%rowtype;
 item jsonb; field text; keys text[]; place_id uuid; place app.places%rowtype;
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
 insert into app.experimental_csv_receipts(actor,batch_id,owner_id,payload,imported_count)
 values(actor_id,p_batch,p_owner,p_rows,pg_catalog.jsonb_array_length(p_rows))
 on conflict(actor,batch_id) do nothing returning true into inserted;
 if not coalesce(inserted,false) then
  select * into receipt from app.experimental_csv_receipts where actor=actor_id and batch_id=p_batch;
  if not found or receipt.owner_id<>p_owner or receipt.payload is distinct from p_rows then
   raise exception 'batch conflict' using errcode='23505';
  end if;
  return receipt.imported_count;
 end if;
 for item in select value from pg_catalog.jsonb_array_elements(p_rows) loop
  if pg_catalog.jsonb_typeof(item) is distinct from 'object' then raise exception 'invalid row' using errcode='22023'; end if;
  select pg_catalog.array_agg(key order by key) into keys from pg_catalog.jsonb_object_keys(item) as t(key);
  if keys is distinct from array['address','category','description','hours','name','phone']::text[] then raise exception 'invalid columns' using errcode='22023'; end if;
  foreach field in array keys loop
   if pg_catalog.jsonb_typeof(item->field) is distinct from 'string' then raise exception 'invalid type' using errcode='22023'; end if;
  end loop;
  perform app.experimental_validate_place(item->>'name',item->>'category',item->>'address',item->>'phone',item->>'hours',item->>'description');
  if (item->>'name') !~ '[[:alnum:]ء-ي٠-٩۰-۹]' or
     (item->>'name') ~ '^[[:space:]]*[=+@-]' or
     (item->>'address') ~ '^[[:space:]]*[=+@-]' or
     (item->>'hours') ~ '^[[:space:]]*[=+@-]' or
     (item->>'description') ~ '^[[:space:]]*[=+@-]' or
     ((item->>'phone')<>'' and (item->>'phone') !~ '^\+?[0-9٠-٩۰-۹ ()-]+$')
  then raise exception 'invalid value' using errcode='22023'; end if;
  insert into app.places(owner_id,name,category,address,phone,hours,description)
   values(p_owner,pg_catalog.btrim(item->>'name'),item->>'category',item->>'address',item->>'phone',item->>'hours',item->>'description') returning id into place_id;
  select * into place from app.places where id=place_id;
  insert into app.submissions(place_id,snapshot) values(place_id,pg_catalog.jsonb_build_object(
   'name',place.name,'category',place.category,'address',place.address,'phone',place.phone,'hours',place.hours,'description',place.description));
 end loop;
 insert into app.audit(actor,action,target) values(actor_id,'csv_import',p_batch);
 return pg_catalog.jsonb_array_length(p_rows);
end $$;
revoke all on function public.experimental_csv_import(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.experimental_csv_import(uuid,uuid,jsonb) to authenticated;
commit;
