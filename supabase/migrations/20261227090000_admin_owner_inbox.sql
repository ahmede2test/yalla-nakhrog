-- Admin owner-inbox access (2026-12-27): the owner workspace inbox
-- (visitor threads, notifications, analytics) only accepted role
-- 'owner', so the admin account got 42501/403 in the console and an
-- empty inbox. Admins manage every place from the workspace, so the
-- three read RPCs now widen to admins; owner behavior is unchanged.
-- Bodies are patched by exact anchors (prod is ahead of repo files).
do $patch$
declare v_def text;
begin
 -- yn_owner_threads (plpgsql)
 select pg_get_functiondef(p.oid) into v_def from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'yn_owner_threads';
 v_def := replace(v_def, 'declare v_owner uuid;', 'declare v_owner uuid; is_admin boolean;');
 if position('is_admin boolean;' in v_def) = 0 then raise exception 'yn_owner_threads anchor 1 missing'; end if;
 v_def := replace(v_def, 'v_owner := app.fresh_account_id(array[''owner'']);', 'v_owner := app.fresh_account_id(array[''owner'',''admin'']);');
 if position('array[''owner'',''admin'']' in v_def) = 0 then raise exception 'yn_owner_threads anchor 2 missing'; end if;
 v_def := replace(v_def, 'if v_owner is null then raise exception ''Owner login required'' using errcode = ''42501''; end if;', 'if v_owner is null then raise exception ''Owner login required'' using errcode = ''42501''; end if; is_admin := exists(select 1 from app.accounts a where a.user_id = v_owner and a.role = ''admin'');');
 if position('is_admin := exists' in v_def) = 0 then raise exception 'yn_owner_threads anchor 3 missing'; end if;
 v_def := replace(v_def, 'join app.places pl on pl.id = t.place_id and pl.owner_id = v_owner and pl.deleted_at is null', 'join app.places pl on pl.id = t.place_id and (pl.owner_id = v_owner or is_admin) and pl.deleted_at is null');
 if position('(pl.owner_id = v_owner or is_admin)' in v_def) = 0 then raise exception 'yn_owner_threads anchor 4 missing'; end if;
 execute v_def;
 -- yn_owner_notifications (sql)
 select pg_get_functiondef(p.oid) into v_def from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'yn_owner_notifications';
 v_def := replace(v_def, 'where owner_id = auth.uid() and deleted_at is null', 'where (owner_id = auth.uid() or exists(select 1 from app.accounts a where a.user_id = auth.uid() and a.role = ''admin'')) and deleted_at is null');
 if position('exists(select 1 from app.accounts' in v_def) = 0 then raise exception 'yn_owner_notifications anchor missing'; end if;
 execute v_def;
 -- yn_owner_analytics (sql)
 select pg_get_functiondef(p.oid) into v_def from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'yn_owner_analytics';
 v_def := replace(v_def, 'where p.owner_id = auth.uid() and p.deleted_at is null', 'where (p.owner_id = auth.uid() or exists(select 1 from app.accounts a where a.user_id = auth.uid() and a.role = ''admin'')) and p.deleted_at is null');
 if position('exists(select 1 from app.accounts' in v_def) = 0 then raise exception 'yn_owner_analytics anchor missing'; end if;
 execute v_def;
end $patch$;
