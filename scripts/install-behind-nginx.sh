#!/bin/bash
# For a server that already runs Nginx (other sites on 80/443). One command does everything:
#
#   ./scripts/install-behind-nginx.sh fitnstyle.fit you@example.com
#
# 1. creates/updates .env (secrets, domain, a free local port, behind-nginx mode)
# 2. starts FitNStyle with Docker on 127.0.0.1:<port> only
# 3. adds an Nginx site for the domain (and www if its DNS exists) and reloads Nginx
# 4. gets an HTTPS certificate with certbot, if certbot is installed and DNS points here
# Safe to run again (for example after the DNS starts working).
set -euo pipefail
cd "$(dirname "$0")/.."

DOMAIN="${1:?usage: install-behind-nginx.sh <domain> [email]}"
EMAIL="${2:-}"
DOMAIN="${DOMAIN#http://}"; DOMAIN="${DOMAIN#https://}"; DOMAIN="${DOMAIN%%/*}"

say() { printf '\n\033[1;33m==> %s\033[0m\n' "$*"; }
get() { sed -n "s/^$1=//p" .env | head -n1; }
put() {
  if grep -q "^$1=" .env; then
    tmp=$(mktemp); awk -v k="$1" -v v="$2" 'BEGIN{FS=OFS="="} $1==k{print k"="v; next} {print}' .env > "$tmp" && cat "$tmp" > .env && rm -f "$tmp"
  else echo "$1=$2" >> .env; fi
}
port_free() { ! ss -Htln "sport = :$1" | grep -q .; }

command -v docker >/dev/null || { echo "Docker is not installed: curl -fsSL https://get.docker.com | sh"; exit 1; }
command -v nginx >/dev/null || { echo "Nginx is not installed. Use the normal setup instead (docs/DOCKER.md)."; exit 1; }

say "Preparing .env"
./scripts/setup.sh >/dev/null
put PUBLIC_URL "https://$DOMAIN"
put SITE_ADDRESS ":80"
put COMPOSE_FILE "docker-compose.yml:docker/compose.behind-nginx.yml"
[ -n "$EMAIL" ] && put ADMIN_EMAIL "$EMAIL"

# Keep the port chosen last time; otherwise take the first free one from 8081.
PORT="$(get APP_PORT)"
if [ -z "$PORT" ] || { ! port_free "$PORT" && ! docker compose ps --status running gateway 2>/dev/null | grep -q gateway; }; then
  PORT=8081
  while ! port_free "$PORT"; do PORT=$((PORT + 1)); done
fi
put APP_PORT "$PORT"
echo "FitNStyle will listen on 127.0.0.1:$PORT"

say "Starting FitNStyle (first time: 5-10 minutes)"
if ! docker compose up -d --build; then
  # A slow first start (database tables being created) can outlast a health check. Try once more.
  echo "Some services were slow to start. Waiting 60 seconds and trying again..."
  sleep 60
  docker compose up -d || { echo; echo "Still failing. Send the output of: docker compose ps -a && docker compose logs --tail 80 storage auth db"; exit 1; }
fi
echo -n "waiting for the app"
for i in $(seq 1 90); do
  if curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then echo " ok"; break; fi
  [ "$i" = 90 ] && { echo; echo "The app did not answer. Check: docker compose ps && docker compose logs web migrate"; exit 1; }
  echo -n "."; sleep 3
done

say "Nginx site for $DOMAIN"
NAMES="$DOMAIN"
if getent hosts "www.$DOMAIN" >/dev/null 2>&1; then NAMES="$DOMAIN www.$DOMAIN"; fi
if [ -d /etc/nginx/sites-available ]; then
  CONF=/etc/nginx/sites-available/$DOMAIN; LINK=/etc/nginx/sites-enabled/$DOMAIN
else
  CONF=/etc/nginx/conf.d/$DOMAIN.conf; LINK=""
fi
if [ -f "$CONF" ] && grep -q "managed by Certbot" "$CONF"; then
  # Already has HTTPS from an earlier run: only update the port.
  sed -i -E "s#proxy_pass http://127\.0\.0\.1:[0-9]+;#proxy_pass http://127.0.0.1:$PORT;#" "$CONF"
else
  [ -f "$CONF" ] && cp "$CONF" "$CONF.bak.$(date +%s)"
  sed -e "s/__APP_PORT__/$PORT/g" -e "s/__SERVER_NAMES__/$NAMES/" docker/nginx/site.conf.template > "$CONF"
fi
[ -n "$LINK" ] && ln -sf "$CONF" "$LINK"
nginx -t
systemctl reload nginx 2>/dev/null || nginx -s reload
echo "Nginx: $CONF"

say "HTTPS certificate"
MYIP=$(curl -fsS -4 https://api.ipify.org 2>/dev/null || true)
DNSIP=$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk 'NR==1{print $1}')
if ! command -v certbot >/dev/null; then
  echo "certbot is not installed. Install it (apt install certbot python3-certbot-nginx) and run this script again."
elif [ -n "$MYIP" ] && [ "$DNSIP" != "$MYIP" ]; then
  echo "DNS for $DOMAIN points to '${DNSIP:-nothing}', but this server is $MYIP."
  echo "Add an A record for $DOMAIN (and www) to $MYIP, wait a few minutes, then run this script again."
else
  ARGS=(--nginx --non-interactive --agree-tos --redirect)
  for n in $NAMES; do ARGS+=(-d "$n"); done
  if [ -n "$EMAIL" ]; then ARGS+=(-m "$EMAIL"); else ARGS+=(--register-unsafely-without-email); fi
  certbot "${ARGS[@]}" || echo "certbot failed. The site still works on http://$DOMAIN. Fix the message above and run this script again."
fi

say "Done"
echo "Open:  https://$DOMAIN   (sign up, then: ./scripts/make-admin.sh <your email>)"
echo "Status: docker compose ps     Logs: docker compose logs -f web"
