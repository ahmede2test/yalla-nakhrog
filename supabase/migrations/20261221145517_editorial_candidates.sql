-- Pre-launch, locally tested foundation only. No public read, workflow, or publication.
-- No real records until authentication, security, and human review are tested.
begin;
create table app_private.editorial_place_candidates (
 id uuid primary key default gen_random_uuid(),
 name text not null check (char_length(trim(name)) between 1 and 120),
 category text not null check (category in ('restaurant','cafe','entertainment')),
 address text not null default '' check (char_length(address) <= 300),
 description text not null default '' check (char_length(description) <= 3000),
 source_note text not null default '' check (char_length(source_note) <= 1000),
 status text not null default 'draft' check (status = 'draft'),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table app_private.editorial_place_candidates enable row level security;
alter table app_private.editorial_place_candidates force row level security;
revoke all on table app_private.editorial_place_candidates from public, anon, authenticated;
commit;
