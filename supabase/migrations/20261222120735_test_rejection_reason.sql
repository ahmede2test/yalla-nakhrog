-- Test environment. Applies to future writes without modifying historic records.
begin;
alter table app_private.place_submissions add constraint place_rejection_reason_required
 check (status <> 'rejected' or nullif(btrim(decision_note), '') is not null) not valid;
alter table app_private.editorial_submissions add constraint editorial_rejection_reason_required
 check (status <> 'rejected' or nullif(btrim(decision_note), '') is not null) not valid;
commit;
