-- LOCAL EXPERIMENT ONLY: do not deploy or apply to shared databases.
-- Requires 001-012, a new disposable candidate DB with no batch markers.
-- A non-login role owns one carefully scoped security-definer function. It
-- inherits authenticated (never the inverse), so FORCE RLS still applies.
-- Auth claims in local tests are simulated; real JWT verification, role
-- membership review, concurrent calls and production deployment are unproven.
begin;
do $$ begin
 if exists(select 1 from yn_owner_candidate.csv_import_batches) then
  raise exception 'candidate requires an empty marker table';
 end if;
end $$;
alter table yn_owner_candidate.csv_import_batches add column imported_count integer not null check(imported_count between 1 and 500);
revoke insert on yn_owner_candidate.csv_import_batches from authenticated;
-- Column grants are separate from table grants in PostgreSQL.
revoke insert (batch_id) on yn_owner_candidate.csv_import_batches from authenticated;
grant select (imported_count) on yn_owner_candidate.csv_import_batches to authenticated;
create role yn_candidate_csv_writer nologin nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
-- NOINHERIT would suppress the RLS privileges needed for this definer; enable
-- inheritance only on the isolated role, with no reverse membership.
alter role yn_candidate_csv_writer inherit;
grant authenticated to yn_candidate_csv_writer;
grant insert (batch_id,imported_count) on yn_owner_candidate.csv_import_batches to yn_candidate_csv_writer;
create or replace function yn_owner_candidate.candidate_csv_import(p_batch uuid,p_rows jsonb) returns integer
 language plpgsql security definer set search_path=pg_catalog as $$
declare item jsonb; keys text[]; field text; new_draft uuid; count_rows integer:=0;
begin
 if auth.uid() is null or (auth.jwt()->>'aal') is distinct from 'aal2'
  or not exists(select 1 from yn_owner_candidate.csv_importers a where a.user_id=auth.uid())
  or not exists(select 1 from yn_owner_candidate.password_gate g where g.user_id=auth.uid() and not g.must_change)
 then raise exception 'not authorized' using errcode='42501'; end if;
 if p_batch is null or p_rows is null or jsonb_typeof(p_rows)<>'array' then
  raise exception 'invalid batch' using errcode='22023';
 end if;
 if octet_length(p_rows::text)>1048576 or jsonb_array_length(p_rows) not between 1 and 500 then
  raise exception 'invalid batch size' using errcode='22023';
 end if;
 -- Unique per authenticated importer; transaction rollback removes marker too.
 insert into yn_owner_candidate.csv_import_batches(batch_id, imported_count) values(p_batch, jsonb_array_length(p_rows));
 for item in select value from jsonb_array_elements(p_rows) loop
  if jsonb_typeof(item)<>'object' then raise exception 'invalid row' using errcode='22023'; end if;
  select array_agg(key order by key) into keys from jsonb_object_keys(item) as t(key);
  if keys is distinct from array['address','category','description','hours','name','phone']::text[] then
   raise exception 'invalid row columns' using errcode='22023';
  end if;
  foreach field in array keys loop
   if jsonb_typeof(item->field) is distinct from 'string' then raise exception 'invalid row type' using errcode='22023'; end if;
  end loop;
  if length(item->>'address')>500 or length(item->>'hours')>500
    or length(item->>'description')>1000 or length(item->>'phone')>30
    or (item->>'name') !~ '[[:alnum:]]'
    or (item->>'name') ~ '^[[:space:]]*[=+@-]'
    or (item->>'address') ~ '^[[:space:]]*[=+@-]'
    or (item->>'hours') ~ '^[[:space:]]*[=+@-]'
    or (item->>'description') ~ '^[[:space:]]*[=+@-]'
  then raise exception 'invalid row value' using errcode='22023'; end if;
  insert into yn_owner_candidate.drafts(name,category,address,phone,hours,description)
   values(item->>'name',item->>'category',item->>'address',item->>'phone',item->>'hours',item->>'description')
   returning id into new_draft;
  insert into yn_owner_candidate.submissions(draft_id) values(new_draft);
  count_rows:=count_rows+1;
 end loop;
 return count_rows;
end $$;

-- PostgreSQL requires the new function owner to have CREATE on its schema;
-- remove it immediately after ownership transfer, all within this transaction.
grant create on schema yn_owner_candidate to yn_candidate_csv_writer;
alter function yn_owner_candidate.candidate_csv_import(uuid,jsonb) owner to yn_candidate_csv_writer;
revoke create on schema yn_owner_candidate from yn_candidate_csv_writer;
revoke all on function yn_owner_candidate.candidate_csv_import(uuid,jsonb) from public,anon,authenticated;
grant execute on function yn_owner_candidate.candidate_csv_import(uuid,jsonb) to authenticated;
create function yn_owner_candidate.candidate_csv_receipt(p_batch uuid)
 returns table(state text, imported_count integer)
 language plpgsql stable security invoker set search_path=pg_catalog as $$
begin
 if auth.uid() is null or (auth.jwt()->>'aal') is distinct from 'aal2'
  or not yn_owner_candidate.candidate_session_password_ready()
  or not exists(select 1 from yn_owner_candidate.csv_importers a where a.user_id=auth.uid())
 then raise exception 'not authorized' using errcode='42501'; end if;
 if p_batch is null then raise exception 'invalid batch' using errcode='22023'; end if;
 return query select 'committed'::text,b.imported_count from yn_owner_candidate.csv_import_batches b
  where b.owner_id=auth.uid() and b.batch_id=p_batch;
 if not found then return query select 'unresolved'::text,null::integer; end if;
end $$;
revoke all on function yn_owner_candidate.candidate_csv_receipt(uuid) from public,anon,authenticated;
grant execute on function yn_owner_candidate.candidate_csv_receipt(uuid) to authenticated;
commit;
