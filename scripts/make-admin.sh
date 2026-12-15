#!/bin/sh
# Gives an existing account access to /admin:  ./scripts/make-admin.sh you@example.com
set -eu
cd "$(dirname "$0")/.."
email="${1:?usage: make-admin.sh email}"
echo "update public.profiles set is_admin = true where lower(email) = lower(:'email') returning email;" |
  docker compose exec -T db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -v email="$email"
