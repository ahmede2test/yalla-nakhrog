-- Proposed for the shared preview only, after local testing and authorized cleanup.
-- NOT VALID preserves existing rows, but all new and updated rows must comply.
begin;
alter table app_private.place_drafts
  add constraint place_drafts_name_single_line_limit check (
    char_length(name) between 1 and 80 and char_length(btrim(name)) >= 1
    and strpos(name, chr(10)) = 0 and strpos(name, chr(13)) = 0
    and strpos(name, chr(8232)) = 0 and strpos(name, chr(8233)) = 0
  ) not valid,
  add constraint place_drafts_description_limit check (
    char_length(description) <= 1000
  ) not valid;
commit;
