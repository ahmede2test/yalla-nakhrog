-- PRE-LAUNCH FOUNDATION ONLY. No API grants, policies, submission or publication.
-- Test and security-review on an isolated Supabase project before deployment.
begin;
create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;

create table app_private.place_drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  name text not null check (char_length(trim(name)) between 1 and 120),
  category text not null check (category in ('restaurant', 'cafe', 'entertainment')),
  description text not null default '' check (char_length(description) <= 3000),
  status text not null default 'draft' check (status = 'draft'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table app_private.place_drafts enable row level security;
alter table app_private.place_drafts force row level security;
revoke all on table app_private.place_drafts from public, anon, authenticated;
create index place_drafts_owner_id_idx on app_private.place_drafts (owner_id);
commit;
