#!/bin/sh
# Sets a new password for an account, for when it has been forgotten. Run on the server:
#   ./scripts/reset-password.sh you@example.com              (a strong password is made for you)
#   ./scripts/reset-password.sh you@example.com 'MyNewPass1'
#   ./scripts/reset-password.sh you@example.com --admin      (also gives access to /admin)
set -eu
cd "$(dirname "$0")/.."

email="${1:-}"
if [ -z "$email" ]; then
  echo "usage: ./scripts/reset-password.sh email [new-password] [--admin]" >&2
  exit 1
fi
shift
password=""
admin=false
for a in "$@"; do
  case "$a" in
    --admin) admin=true ;;
    *) password="$a" ;;
  esac
done
if [ -z "$password" ]; then
  password="$(tr -dc 'A-HJ-NP-Za-km-z2-9' </dev/urandom | head -c 14)"
fi
if [ "${#password}" -lt 8 ]; then
  echo "The password must have at least 8 characters." >&2
  exit 1
fi

# Values go in on stdin as psql variables, so quotes or spaces in them are safe.
result="$(
  {
    echo "\\set email '$(printf %s "$email" | sed "s/'/''/g")'"
    echo "\\set pw '$(printf %s "$password" | sed "s/'/''/g")'"
    echo "\\set admin $admin"
    cat <<'SQL'
update auth.users
   set encrypted_password = extensions.crypt(:'pw', extensions.gen_salt('bf')),
       email_confirmed_at = coalesce(email_confirmed_at, now()),
       updated_at = now()
 where lower(email) = lower(:'email')
returning email;
update public.profiles set is_admin = true where :admin and lower(email) = lower(:'email');
SQL
  } | docker compose exec -T db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -qAt
)"

if [ -z "$result" ]; then
  echo "No account uses $email. These are the accounts on this server:" >&2
  ./scripts/list-accounts.sh >&2 || true
  echo "Use one of the emails above, or sign up first at /signup and then run this again." >&2
  exit 1
fi

echo "Password changed for $result"
echo "New password: $password"
if [ "$admin" = true ]; then
  echo "This account can now open /admin."
fi
echo "Sign in at /login. You can change the password again at any time by running this script."
