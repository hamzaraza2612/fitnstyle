#!/bin/bash
# Applies supabase/migrations/*.sql in name order, each file once, inside a transaction.
set -euo pipefail
export PGPASSWORD="$POSTGRES_PASSWORD"
export PGOPTIONS="-c client_min_messages=warning"
PSQL=(psql -h "${DB_HOST:-db}" -p "${DB_PORT:-5432}" -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q -X)
DIR="${MIGRATIONS_DIR:-/migrations}"

echo "[migrate] waiting for auth and storage to create their tables"
for i in $(seq 1 90); do
  ok=$("${PSQL[@]}" -tAc "select to_regclass('auth.users') is not null and to_regclass('storage.objects') is not null and to_regclass('storage.buckets') is not null" 2>/dev/null || true)
  [ "$ok" = "t" ] && break
  [ "$i" = "90" ] && { echo "[migrate] gave up waiting"; exit 1; }
  sleep 2
done

"${PSQL[@]}" -c "create schema if not exists fns_private; revoke all on schema fns_private from public;
  create table if not exists fns_private.migrations (name text primary key, applied_at timestamptz not null default now());"

for f in "$DIR"/*.sql; do
  n=$(basename "$f")
  done_already=$("${PSQL[@]}" -tAc "select 1 from fns_private.migrations where name = '$n'")
  if [ "$done_already" = "1" ]; then echo "[migrate] already applied: $n"; continue; fi
  echo "[migrate] applying: $n"
  "${PSQL[@]}" --single-transaction -f "$f" -c "insert into fns_private.migrations (name) values ('$n')"
done

if [ -n "${ADMIN_EMAIL:-}" ]; then
  # psql only fills :'email' in input it reads, not in -c, so the query goes through stdin.
  echo "update public.profiles set is_admin = true where lower(email) = lower(:'email');" | "${PSQL[@]}" -v email="$ADMIN_EMAIL"
  echo "[migrate] admin flag set for ${ADMIN_EMAIL} (if that account exists)"
fi
# Tell PostgREST to pick up new tables and functions without a restart.
"${PSQL[@]}" -c "notify pgrst, 'reload schema'" || true
echo "[migrate] done"
