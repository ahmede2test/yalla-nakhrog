-- EXPERIMENT ONLY: not a production migration. Test from scratch, never apply
-- to shared/production projects. Application normalization is still required.
begin;
-- PostgreSQL text cannot contain NUL. Reject C0/C1 controls and bidi overrides;
-- multiline fields may contain only tab, newline, and carriage return from C0.
create function yn_owner_candidate.has_forbidden_control(value text, multiline boolean)
 returns boolean language sql immutable strict security invoker set search_path=pg_catalog as $$
 select exists (
  select 1 from generate_series(1,char_length(value)) n
  cross join lateral (select ascii(substr(value,n,1)) as cp) c
  where (c.cp between 0 and 31 and (not multiline or c.cp not in (9,10,13)))
     or c.cp between 127 and 159
     or c.cp between 8234 and 8238
     or c.cp between 8294 and 8297
     or (not multiline and c.cp in (8232,8233))
 );
$$;
revoke all on function yn_owner_candidate.has_forbidden_control(text,boolean) from public, anon, authenticated;
grant execute on function yn_owner_candidate.has_forbidden_control(text,boolean) to authenticated;
alter table yn_owner_candidate.drafts
 add constraint draft_name_control_check check (not yn_owner_candidate.has_forbidden_control(name,false)),
 add constraint draft_address_control_check check (not yn_owner_candidate.has_forbidden_control(address,true)),
 add constraint draft_hours_control_check check (not yn_owner_candidate.has_forbidden_control(hours,true)),
 add constraint draft_description_control_check check (not yn_owner_candidate.has_forbidden_control(description,true)),
 add constraint draft_phone_format_check check (phone='' or phone ~ '^[+]?[0-9٠-٩۰-۹ ()-]+$');
commit;
