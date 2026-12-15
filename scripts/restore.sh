#!/bin/sh
# Restores a backup made by backup.sh:  ./scripts/restore.sh backups/2026-12-15_0315
# Replaces ALL current data with the backup. The .env in use must have the same
# POSTGRES_PASSWORD and JWT_SECRET as when the backup was made (a copy is in env.backup).
set -eu
cd "$(dirname "$0")/.."
src="${1:?usage: restore.sh backups/<folder>}"
[ -f "$src/database.dump" ] || { echo "no database.dump in $src"; exit 1; }

echo "Stopping the app while restoring..."
docker compose stop gateway web storage rest auth
docker compose exec -T db sh -c 'cat > /tmp/restore.dump' < "$src/database.dump"
docker compose exec -T db pg_restore -U supabase_admin -d postgres --clean --if-exists --single-transaction --exit-on-error /tmp/restore.dump
docker compose exec -T db rm -f /tmp/restore.dump
if [ -f "$src/storage.tar.gz" ]; then
  docker compose run --rm --no-deps -T --entrypoint sh storage -c 'rm -rf /var/lib/storage/* && tar -C /var/lib/storage -xzf -' < "$src/storage.tar.gz"
fi
docker compose up -d
echo "Restored from $src"
