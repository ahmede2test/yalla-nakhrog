-- LOCAL RECONSTRUCTION ONLY: not a database dump or migration. Do not deploy.
-- Reconstructed from redacted function source and metadata observed read-only;
-- role/JWT helpers, session tables, constraints, and error text are fixtures.
-- In particular this is NOT a simulation of the real GoTrue service, refresh,
-- transaction isolation, time precision or the full Supabase auth schema.
create schema auth; create schema app;
create table auth.users(id uuid primary key, encrypted_password text);
create table auth.sessions(id uuid primary key,user_id uuid not null references auth.users(id),created_at timestamptz not null default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('fixture.sub',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('fixture.claims',true),''),'{}')::jsonb $$;
create table app.accounts(user_id uuid primary key references auth.users(id) on delete cascade,role text not null default 'owner' check(role in ('owner','admin')),must_change boolean not null default true,pw_version integer not null default 0,pw_changed_at timestamptz not null default now());
create function app.on_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then insert into app.accounts(user_id) values(new.id);
 elsif new.encrypted_password is distinct from old.encrypted_password then
  update app.accounts set must_change=true,pw_version=pw_version+1,pw_changed_at=clock_timestamp() where user_id=new.id;
  delete from auth.sessions where user_id=new.id;
 end if; return new;
end $$;
create trigger yn_user after insert or update of encrypted_password on auth.users for each row execute function app.on_user();
-- Logic reconstructed from redacted source; error wording/code are fixture-only.
create function app.gate(p_role text) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 perform 1 from app.accounts a join auth.sessions s on s.user_id=a.user_id
  where a.user_id=u and a.role=p_role and not a.must_change and s.id=(auth.jwt()->>'session_id')::uuid and s.created_at>=a.pw_changed_at;
 if not found or (p_role='admin' and coalesce(auth.jwt()->>'aal','')<>'aal2') then raise exception 'fixture denied' using errcode='42501'; end if;
 return u;
end $$;
