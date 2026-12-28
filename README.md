# FitNStyle

Tailor shop management SaaS for Pakistan, in English and Urdu. Website, multi-shop web app, admin panel, JazzCash/Easypaisa subscriptions and an Expo mobile app.

**Live site:** https://fitnstyle.fit · **Try without signup:** https://fitnstyle.fit/demo

## What's inside

| Folder | What it is |
| --- | --- |
| `apps/web` | Next.js 16: marketing website (`/`), SaaS app (`/app`), login/signup, shop setup, QR order tracking (`/t/<code>`), super admin (`/admin`) and payment API routes |
| `apps/mobile` | Expo (SDK 58) app for Android and iPhone: dashboard, orders, customers with measurements, new order, status, payments, WhatsApp, printable/shareable slips |
| `packages/core` | Shared TypeScript: types, default garments and measurement fields, plans and prices, English/Urdu dictionary, calculations, WhatsApp templates, demo data |
| `supabase` | Database migration (tables, Row Level Security, triggers, RPCs, storage) and a test suite |
| `docker-compose.yml`, `docker/`, `scripts/` | Self-hosted stack, Caddy gateway, migration runner, setup/backup/restore/admin scripts |
| `tests/e2e` | End-to-end QA (84 checks) and a persistence check to run after a restart |
| `docs/` | `DOCKER.md` (self-hosting), `SETUP.md` (payments, Play Store, cloud option), `QA-REPORT.md` |

## Features

- Customers with saved measurements for any garment; shops can add their own garment types, fields and design options (English + Urdu names)
- Orders with items, design notes, fabric photos, discount, advance, karigar, delivery date and status (Booked → Cutting → Stitching → Ready → Delivered)
- 80mm receipt slip with QR tracking code, karigar copy with full measurements, separate measurement slip
- WhatsApp messages (booking, ready, delivered, payment reminder) with editable templates
- Payments by cash, JazzCash, Easypaisa or bank; balances everywhere
- Karigar per-piece rates and monthly pay, expenses, monthly reports with net figure
- Staff accounts with roles (owner, manager, staff), invites by email
- English/Urdu switch with full right-to-left layout and Nastaliq font
- Family profiles (son, brother… with their own sizes), measurement history, inch / cm switch, search by any part of the mobile number
- Rush orders, delivery presets (+3 / +7 / +14 days), dashboard with today's bookings and collection (advance vs final), production and market balance
- Cash drawer report by payment method for any dates
- Karigar skills, per-piece or monthly salary, advances and payouts, printable job sheet; karigar logins that see only their own work
- 80mm and 58mm slips with barcode, A4 invoice
- Stock (fabric, accessories, ready items) and counter sales with receipt
- Several branches under one login
- Offline mode: the app opens and keeps working without internet, then syncs
- Light and dark mode (or follow the phone); compact layout tested at 360 px, 412 px and laptop sizes
- New versions reach installed phones and laptops by themselves; changes from other devices show up within a minute
- Install on phones and laptops straight from the website; opens offline right after install
- Ready for Meta ads: Pixel + Conversions API, ad landing page /start, WhatsApp button, campaign tracking ([docs/MARKETING.md](docs/MARKETING.md)) (Android one-tap, iPhone Add to Home Screen, /download page with QR for computers)
- Mobile number + 6-digit PIN login (locks after 5 wrong PINs)
- Full backup and restore, Excel/CSV customer import, CSV export, order emails over SMTP
- Plans: free plan (30 customers / 30 orders a month), 14-day trial, Starter Rs 999, Pro Rs 1,999, Shop Plus Rs 2,999 per month (yearly = 10 months)
- Roadmap and the planned next phase: [docs/ROADMAP.md](docs/ROADMAP.md)
- `/demo`: a sample shop for visitors to try, kept only in their own browser. Real shops are always stored in Postgres.

## Run with Docker (recommended)

Everything (Postgres, login, API, photo storage, website/app, HTTPS) runs on one server with Docker. Data is kept in Docker volumes and survives restarts, reboots and upgrades.

```bash
./scripts/setup.sh            # creates .env with random secrets
nano .env                     # set PUBLIC_URL, SITE_ADDRESS, ACME_EMAIL
docker compose up -d --build
./scripts/make-admin.sh you@example.com   # after you sign up
./scripts/reset-password.sh you@example.com --admin   # forgot the password: sets a new one
```

Server already runs Nginx for other sites? Use `./scripts/install-behind-nginx.sh fitnstyle.fit you@example.com` instead: it binds FitNStyle to a free local port, adds the Nginx site and runs certbot.

Full guide (Roman Urdu): [`docs/DOCKER.md`](docs/DOCKER.md). Test results: [`docs/QA-REPORT.md`](docs/QA-REPORT.md).

## Run locally (development)

```bash
npm install
npm run dev            # http://localhost:3000  (demo mode works without any keys)
npm run test:db        # database security tests (25 checks)
npm run test:e2e       # full end-to-end QA against BASE_URL (needs Playwright)
```

Copy `apps/web/.env.example` to `apps/web/.env.local` and fill in the Supabase keys to use real accounts.

Mobile:

```bash
cd apps/mobile
npm install --legacy-peer-deps
npx expo start
```

## Security model

Every table carries `shop_id` and Row Level Security allows access only to members of that shop. Members cannot change their own plan or dates; only the payment callback (service role, after verifying the gateway's hash or inquiry API) and the admin can. The public tracking page uses a `security definer` function that returns only the order number, status, delivery date, item counts, totals and the customer's first name. See `supabase/tests/rls.test.mjs` for the 25 checks.
