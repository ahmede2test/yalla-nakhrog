-- STAGING ONLY. Do not expose this schema or enable the API before security review.
begin;
grant usage on schema app_private to authenticated;
grant select, delete on app_private.place_drafts to authenticated;
grant insert (owner_id,name,category,description) on app_private.place_drafts to authenticated;
grant update (name,category,description,updated_at) on app_private.place_drafts to authenticated;
create policy draft_owner_read on app_private.place_drafts for select to authenticated using (owner_id = (select auth.uid()));
create policy draft_owner_create on app_private.place_drafts for insert to authenticated with check (owner_id = (select auth.uid()) and status = 'draft');
create policy draft_owner_update on app_private.place_drafts for update to authenticated using (owner_id = (select auth.uid()) and status = 'draft') with check (owner_id = (select auth.uid()) and status = 'draft');
create policy draft_owner_delete on app_private.place_drafts for delete to authenticated using (owner_id = (select auth.uid()) and status = 'draft');
commit;
