#!/bin/sh
# Creates .env with strong random secrets. Safe to run again: existing values are kept.
set -eu
cd "$(dirname "$0")/.."
[ -f .env ] || cp .env.example .env

b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }
get() { sed -n "s/^$1=//p" .env | head -n1; }
put() {
  if grep -q "^$1=" .env; then
    tmp=$(mktemp); awk -v k="$1" -v v="$2" 'BEGIN{FS=OFS="="} $1==k{print k"="v; next} {print}' .env > "$tmp" && mv "$tmp" .env
  else echo "$1=$2" >> .env; fi
}
jwt() { # $1=role $2=secret
  now=$(date +%s); exp=$((now + 10 * 365 * 24 * 3600))
  h=$(printf '{"alg":"HS256","typ":"JWT"}' | b64url)
  p=$(printf '{"role":"%s","iss":"supabase","iat":%s,"exp":%s}' "$1" "$now" "$exp" | b64url)
  s=$(printf '%s.%s' "$h" "$p" | openssl dgst -sha256 -hmac "$2" -binary | b64url)
  printf '%s.%s.%s' "$h" "$p" "$s"
}

[ -n "$(get POSTGRES_PASSWORD)" ] || put POSTGRES_PASSWORD "$(openssl rand -hex 24)"
if [ -z "$(get JWT_SECRET)" ]; then
  put JWT_SECRET "$(openssl rand -hex 32)"
  put ANON_KEY ""; put SERVICE_ROLE_KEY ""
fi
secret=$(get JWT_SECRET)
[ -n "$(get ANON_KEY)" ] || put ANON_KEY "$(jwt anon "$secret")"
[ -n "$(get SERVICE_ROLE_KEY)" ] || put SERVICE_ROLE_KEY "$(jwt service_role "$secret")"
chmod 600 .env
echo ".env is ready. Edit PUBLIC_URL, SITE_ADDRESS, ACME_EMAIL and ADMIN_EMAIL, then run: docker compose up -d --build"
