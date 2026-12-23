-- Local reconstruction ONLY, not a dump. Load after auth-fixture.sql.
create role anon nologin;
create role authenticated nologin;
grant usage on schema public to anon,authenticated;
create table app.places (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id),
 name text not null check(length(btrim(name)) between 1 and 120),
 category text not null check(category in ('restaurant','cafe','entertainment')),
 address text not null default '' check(length(address)<=500),
 phone text not null default '' check(length(phone)<=30),
 hours text not null default '' check(length(hours)<=500),
 description text not null default '' check(length(description)<=3000),
 published jsonb, deleted_at timestamptz
);
create table app.submissions (
 id uuid primary key default gen_random_uuid(), place_id uuid not null references app.places(id),
 snapshot jsonb not null, status text not null default 'pending' check(status in ('pending','approved','rejected','withdrawn')),
 note text not null default '' check(length(note)<=500), created_at timestamptz not null default now()
);
create unique index one_pending on app.submissions(place_id) where status='pending';
create table app.audit (id bigint generated always as identity primary key,actor uuid,action text not null,target uuid,at timestamptz not null default now());
alter table app.places enable row level security; alter table app.submissions enable row level security; alter table app.audit enable row level security;
revoke all on schema app from public,anon,authenticated;
revoke all on all tables in schema app from public,anon,authenticated;
