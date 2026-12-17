#!/bin/sh
# Sets a new 6-digit PIN for a mobile number login, for when it has been forgotten. Run on the server:
#   ./scripts/reset-pin.sh 03001234567 482916
#   ./scripts/reset-pin.sh 03001234567            (a PIN is made for you)
# Tell the shop owner the new PIN in person or on a call.
set -eu
cd "$(dirname "$0")/.."

phone="$(printf %s "${1:-}" | tr -cd '0-9')"
case "$phone" in
  0092*) phone="0${phone#0092}" ;;
  92*) phone="0${phone#92}" ;;
  3*) phone="0$phone" ;;
esac
if ! printf %s "$phone" | grep -Eq '^03[0-9]{9}$'; then
  echo "usage: ./scripts/reset-pin.sh 03XXXXXXXXX [6-digit-pin]" >&2
  exit 1
fi
pin="${2:-}"
if [ -z "$pin" ]; then pin="$(tr -dc '0-9' </dev/urandom | head -c 6)"; fi
if ! printf %s "$pin" | grep -Eq '^[0-9]{6}$'; then
  echo "The PIN must be exactly 6 digits." >&2
  exit 1
fi

val() { grep -E "^$1=" .env 2>/dev/null | tail -n1 | cut -d= -f2-; }
key="$(val PIN_SECRET)"
[ -n "$key" ] || key="$(val SERVICE_ROLE_KEY)"
if [ -z "$key" ]; then echo "PIN_SECRET or SERVICE_ROLE_KEY missing in .env" >&2; exit 1; fi

# Same keyed hash the web server uses for PIN logins (see apps/web/src/lib/pin-server.ts).
hash="$(printf '%s' "$phone:$pin" | openssl dgst -sha256 -hmac "$key" -binary | openssl base64 -A | tr '+/' '-_' | tr -d '=')"
./scripts/reset-password.sh "$phone@phone.fitnstyle.fit" "fnspin.$hash" >/dev/null
echo "New PIN for $phone: $pin"
