-- Staging-only sessions, never exposed through the client database roles.
begin;
create table app_private.staging_sessions (
 session_hash text primary key check (session_hash ~ '^[a-f0-9]{64}$'),
 access_token text not null check (length(access_token) between 1 and 4096),
 expires_at timestamptz not null
);
create index staging_sessions_expiry on app_private.staging_sessions(expires_at);
alter table app_private.staging_sessions enable row level security;
alter table app_private.staging_sessions force row level security;
revoke all on app_private.staging_sessions from public, anon, authenticated;
commit;
