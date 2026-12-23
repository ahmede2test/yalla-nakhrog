-- EXPERIMENT ONLY. NO DEPLOYMENT, UI, PUBLICATION OR REAL SUPABASE APPROVAL.
-- Atomic JSON import of already-previewed text rows to the caller's pending
-- submissions. Requires 001, 002, 003, 004 and 005 candidate experiments.
-- A reviewer distinct from the importing admin is still required. Actual Auth,
-- provider MFA, RPC exposure, text normalization, auditing and rate limits are
-- not implemented or proven. Supabase JWT must be provider-verified.
begin;
create table yn_owner_candidate.csv_importers(user_id uuid primary key references auth.users(id) on delete restrict);
alter table yn_owner_candidate.csv_importers enable row level security;
alter table yn_owner_candidate.csv_importers force row level security;
revoke all on yn_owner_candidate.csv_importers from public, anon, authenticated;
grant select (user_id) on yn_owner_candidate.csv_importers to authenticated;
create policy csv_importer_read_self on yn_owner_candidate.csv_importers for select to authenticated
 using (user_id=(select auth.uid()));
create table yn_owner_candidate.csv_import_batches(
 owner_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
 batch_id uuid not null,
 created_at timestamptz not null default now(),
 primary key(owner_id,batch_id)
);
alter table yn_owner_candidate.csv_import_batches enable row level security;
alter table yn_owner_candidate.csv_import_batches force row level security;
revoke all on yn_owner_candidate.csv_import_batches from public, anon, authenticated;
grant select (owner_id,batch_id) on yn_owner_candidate.csv_import_batches to authenticated;
grant insert (batch_id) on yn_owner_candidate.csv_import_batches to authenticated;
create policy csv_batch_read on yn_owner_candidate.csv_import_batches for select to authenticated
 using (owner_id=(select auth.uid()));
create policy csv_batch_insert on yn_owner_candidate.csv_import_batches for insert to authenticated
 with check (owner_id=(select auth.uid())
  and (select auth.jwt()->>'aal')='aal2'
  and exists(select 1 from yn_owner_candidate.csv_importers a where a.user_id=(select auth.uid()))
  and exists(select 1 from yn_owner_candidate.password_gate g where g.user_id=(select auth.uid()) and not g.must_change));
create function yn_owner_candidate.candidate_csv_import(p_batch uuid,p_rows jsonb) returns integer
 language plpgsql security invoker set search_path=pg_catalog as $$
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
 insert into yn_owner_candidate.csv_import_batches(batch_id) values(p_batch);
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
revoke all on function yn_owner_candidate.candidate_csv_import(uuid,jsonb) from public, anon, authenticated;
grant execute on function yn_owner_candidate.candidate_csv_import(uuid,jsonb) to authenticated;
commit;
