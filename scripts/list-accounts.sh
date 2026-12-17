#!/bin/sh
# Lists every account on this server (email, admin or not, created, last login):  ./scripts/list-accounts.sh
set -eu
cd "$(dirname "$0")/.."
echo "select u.email, coalesce(p.is_admin, false) as admin, to_char(u.created_at, 'YYYY-MM-DD') as created,
             coalesce(to_char(u.last_sign_in_at, 'YYYY-MM-DD HH24:MI'), '-') as last_login
        from auth.users u left join public.profiles p on p.id = u.id order by u.created_at;" |
  docker compose exec -T db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1
