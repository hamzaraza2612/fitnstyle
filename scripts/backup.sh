#!/bin/sh
# Backs up the database and uploaded photos to ./backups/<date>/. Run daily from cron, e.g.
#   15 3 * * * cd /opt/fitnstyle && ./scripts/backup.sh >> backups/backup.log 2>&1
set -eu
cd "$(dirname "$0")/.."
d="backups/$(date +%Y-%m-%d_%H%M)"
mkdir -p "$d"
docker compose exec -T db pg_dump -U supabase_admin -d postgres -Fc -n public -n auth -n storage -n fns_private > "$d/database.dump"
docker compose exec -T storage tar -C /var/lib/storage -czf - . > "$d/storage.tar.gz"
cp .env "$d/env.backup" && chmod 600 "$d/env.backup"
# keep the last 14 backups
ls -1d backups/20* 2>/dev/null | sort | head -n -14 | xargs -r rm -rf
echo "backup written to $d"
