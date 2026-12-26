#!/usr/bin/env bash
# Manual logical exports only; no restores, deletes, production changes or uploads.
# Requires Supabase CLI + Docker, and a read-only-to-the-project export connection.
set -Eeuo pipefail
umask 077
if [[ $# -ne 1 || "$1" != /* || ! -d "$1" ]]; then
  echo 'Usage: manual-supabase-backup.sh /absolute/path/to/existing/private-backup-directory' >&2; exit 2
fi
if [[ -z "${SUPABASE_DB_URL:-}" ]]; then
  echo 'SUPABASE_DB_URL must be set privately in this shell; do not paste it into chat.' >&2; exit 2
fi
command -v supabase >/dev/null || { echo 'Supabase CLI is required.' >&2; exit 2; }
command -v docker >/dev/null || { echo 'Docker is required by the Supabase CLI.' >&2; exit 2; }
base=$(cd -- "$1" && pwd -P)
repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
case "$base/" in "$repo/"*) echo 'Backup directory must be outside the repository.' >&2; exit 2;; esac
out=$(mktemp -d "$base/yalla-backup-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXXXX")
printf '%s\n' 'INCOMPLETE: do not rely on these files; not restore-tested.' > "$out/STATUS.txt"
echo 'Creating a private SQL export. Do not share the output or logs.'
# These are separate snapshots; pause writes during all three commands for consistency.
# --db-url is supplied as a process argument and can be visible to local privileged users.
supabase db dump --db-url "$SUPABASE_DB_URL" -f "$out/roles.sql" --role-only
supabase db dump --db-url "$SUPABASE_DB_URL" -f "$out/schema.sql"
supabase db dump --db-url "$SUPABASE_DB_URL" -f "$out/data.sql" --data-only --use-copy -x storage.buckets_vectors -x storage.vector_indexes
printf '%s\n' 'Exports completed; plaintext sensitive data. Not encrypted, not validated by a restore. See docs/manual-backup-ar.md.' > "$out/STATUS.txt"
# Completion does not mean consistency, encryption, or restore verification.
echo "Export commands completed at: $out"
echo 'Not encrypted or restore-tested. Follow the manual guide before relying on it.'
