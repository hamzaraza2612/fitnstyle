# QA report: Docker stack

**Date:** 15 December 2026 · **Commit:** this one · **Stack:** `docker compose up` with the images in `docker-compose.yml` (Postgres 17.6 Supabase image, GoTrue v2.199.0, PostgREST v14.18, storage-api v1.98.7, Caddy 2.10, web built from `apps/web/Dockerfile`)

## Summary

| Suite | Result |
| --- | --- |
| End-to-end, real browser against the Docker stack (`tests/e2e/qa.mjs`) | **83 / 83 passed** |
| Same suite on a brand new install (`docker compose down -v`, then `up`) | **81 / 81 passed** (before the two layout checks were added) |
| Data kept after `docker compose down` + `up` (`tests/e2e/persist.mjs`) | **6 / 6 passed** |
| Data kept after `docker compose restart` | **6 / 6 passed** |
| Data kept after the Docker service itself is stopped and started (like a server reboot); containers came back on their own | **6 / 6 passed** |
| Backup, then delete a customer, orders and photo, then restore | **6 / 6 passed** (5 failed before restore, as expected) |
| Database security (`npm run test:db`) | **25 / 25 passed** |
| Same 83 checks through Nginx in front (behind-Nginx mode, `docker/nginx/site.conf.template`) | **83 / 83 passed** |
| `install-behind-nginx.sh`: picks a free port, writes `.env` and the Nginx site, runs certbot; rerun keeps port and existing HTTPS; clear message when DNS is not pointed yet | **Passed** (with stand-in nginx/certbot) |
| Mobile app (web build) logged in to the Docker backend, read orders and measurements, changed status | **Passed**, change confirmed in the database |

## Bugs found and fixed during this QA

1. **Browser apps on another address could not log in (CORS).** Supabase's own gateway adds CORS headers; the new Caddy gateway did not, so the login and photo endpoints refused calls from other origins (for example the Expo web build). Fixed in `docker/caddy/Caddyfile`; every API response now carries exactly one `Access-Control-Allow-Origin` header and preflight requests get `204`.
2. **Setting `ADMIN_EMAIL` broke startup.** psql does not fill variables inside `-c`, so the admin step failed, the `migrate` container exited with an error and `web` never started. Fixed in `docker/migrate/migrate.sh` and `scripts/make-admin.sh`; also tested with a hostile email value (no effect on the database).
3. **Supabase address and keys were fixed at build time.** One image could not serve different servers. The web app now reads `PUBLIC_URL`, `ANON_KEY` and `SERVICE_ROLE_KEY` when the container starts.
4. **Report chart drew a full-screen block.** The tracking page and the report bars shared the CSS class `track`, so each bar became as tall as the screen. Renamed the tracking page class; the QA suite now measures the bar height.
5. **Backup restore hid errors.** Rewritten to stop the app, restore in a single transaction that stops on the first error, restore photos, then start again.

## Not covered here

- **Real HTTPS certificate:** Caddy gets it from Let's Encrypt, which needs the real domain pointing at the server. Checked only on plain HTTP (`SITE_ADDRESS=:80`).
- **Real JazzCash and Easypaisa:** both were tested with simulated gateway answers: correct and forged signatures, wrong amounts, repeat callbacks, and a mock Easypaisa inquiry API. A sandbox test with real merchant credentials is still needed.
- **Email sending:** signup used auto-confirm. With SMTP filled in, send yourself one signup and one password reset.
- **Mobile app on a real phone:** tested through its web build. Try it once with Expo Go.

## End-to-end checks (Docker run)

| Check | Result |
| --- | --- |
| website home loads | Pass |
| hero headline visible | Pass |
| live demo animation prints the slip | Pass |
| demo video is served | Pass |
| Urdu switch makes the page right-to-left | Pass |
| page /privacy returns 200 | Pass |
| page /terms returns 200 | Pass |
| page /login returns 200 | Pass |
| page /signup returns 200 | Pass |
| page /demo returns 200 | Pass |
| no server secret appears in page HTML | Pass |
| public anon key is delivered at runtime | Pass |
| short password is rejected with a message | Pass |
| owner lands on dashboard of the new shop | Pass |
| real mode (no demo banner) | Pass |
| shop address saved to the database | Pass |
| default garments are present | Pass |
| customer saved and visible after reload | Pass |
| measurements saved to the database | Pass |
| karigar saved | Pass |
| first order gets number #1001 | Pass |
| balance = 2x2800 + 3500 - 2000 advance | Pass |
| design photo stored in storage bucket | Pass |
| design photo is served back | Pass |
| status moved to Ready | Pass |
| payment reduces the balance | Pass |
| payment method recorded | Pass |
| WhatsApp link has the right number and ready message | Pass |
| receipt slip shows order and balance | Pass |
| karigar copy carries measurements and karigar | Pass |
| measurement slip opens | Pass |
| database row has status, ready date and karigar | Pass |
| public QR tracking page shows status and balance | Pass |
| tracking page hides phone and measurements | Pass |
| unknown tracking code shows not found | Pass |
| expense saved | Pass |
| report shows money received and expenses | Pass |
| report bars are drawn at their normal size | Pass |
| report lists every garment type | Pass |
| orders CSV export contains the order | Pass |
| invite listed as waiting | Pass |
| staff joins the owner shop through the invite | Pass |
| staff does not see expenses, reports or billing | Pass |
| staff has no delete button | Pass |
| staff cannot delete orders through the API either | Pass |
| staff cannot read expenses through the API | Pass |
| a second shop starts empty | Pass |
| other shop cannot read customers of the first shop | Pass |
| other shop cannot read orders of the first shop | Pass |
| other shop cannot read payments of the first shop | Pass |
| other shop cannot read karigars of the first shop | Pass |
| other shop cannot write into the first shop | Pass |
| other shop cannot upload into the first shop photo folder | Pass |
| anonymous visitor reads no customers | Pass |
| anonymous visitor reads no payments | Pass |
| a shop owner cannot give himself a free plan | Pass |
| billing page sends the customer to JazzCash | Pass |
| JazzCash request has amount in paisa and a valid secure hash | Pass |
| forged JazzCash callback is rejected | Pass |
| JazzCash callback with the wrong amount is rejected | Pass |
| genuine JazzCash callback activates the plan | Pass |
| plan is Pro for 30 days, and a repeated callback does not add more | Pass |
| billing page shows the paid plan | Pass |
| payment history lists the paid payment | Pass |
| Easypaisa request has amount, hash and return address | Pass |
| Easypaisa hash decrypts to the sorted request | Pass |
| Easypaisa step 2 forwards the token to Confirm | Pass |
| Easypaisa payment confirmed through the inquiry API | Pass |
| Easypaisa payment row marked paid | Pass |
| Easypaisa confirm for an unknown order is rejected | Pass |
| admin flag can be set for the owner | Pass |
| admin sees every shop | Pass |
| admin activates a shop by hand | Pass |
| expired shop sees the renew banner | Pass |
| expired shop cannot add data | Pass |
| database also blocks writes for an expired shop | Pass |
| wrong password shows an error (in Urdu) | Pass |
| app opens right-to-left in Urdu | Pass |
| navigation is in Urdu | Pass |
| phone layout shows the bottom navigation | Pass |
| no sideways scrolling on a phone | Pass |
| after logout the app sends you to login | Pass |
| no JavaScript errors in the browser | Pass |
