# FitNStyle Docker par chalana (apna server)

Poora system aik command se chalta hai: website, SaaS app, login, database, tasveerein aur HTTPS. Sara data Docker **volumes** mein disk par mehfooz rehta hai. Restart, server reboot, `docker compose down` aur naya version lagane par bhi data nahi mit-ta.

## Kya kya chalta hai

| Container | Kaam | Data kahan |
| --- | --- | --- |
| `db` | Postgres 17 (Supabase) | volume `fns_db_data` |
| `auth` | Login / signup (GoTrue) | database |
| `rest` | Database API (PostgREST) | database |
| `storage` | Kapre/design ki tasveerein | volume `fns_storage` |
| `migrate` | Har `up` par naye database changes lagata hai, phir band ho jata hai | — |
| `web` | Website + app + payment routes (Next.js) | — |
| `gateway` | Caddy: aik hi darwaza, HTTPS certificate khud leta aur renew karta hai | volumes `fns_caddy_data`, `fns_caddy_config` |

Database aur andar ki services internet par khuli nahi hain. Bahar sirf port **80** aur **443** khulte hain.

## Server

- Ubuntu 22.04 ya 24.04, kam az kam **2 GB RAM** (4 GB behtar), 2 CPU, 30 GB disk
- Port 80 aur 443 khule hon
- Domain ke DNS mein `A` record: `fitnstyle.fit` aur `www.fitnstyle.fit` → server ka IP

## Server par pehle se Nginx chal raha hai? (doosri websites ke saath)

To neeche wale "Pehli dafa" ki jagah sirf ye karein. Aik command sab kuch kar deti hai:

```bash
curl -fsSL https://get.docker.com | sh          # agar Docker pehle se nahi
apt install -y certbot python3-certbot-nginx     # agar certbot pehle se nahi
git clone https://github.com/hamzaraza2612/fitnstyle.git && cd fitnstyle
./scripts/install-behind-nginx.sh fitnstyle.fit aap-ki-email@gmail.com
```

Ye script:
1. `.env` banati hai (secrets, domain, aur ek **khaali local port** khud dhoondti hai, 8081 se aagay)
2. FitNStyle ko sirf `127.0.0.1:<port>` par chalati hai. Port 80/443 aur aap ki doosri sites ko haath nahi lagati
3. Nginx mein `fitnstyle.fit` (aur `www`, agar us ka DNS bana ho) ki site banati hai, `nginx -t` se check karke reload karti hai
4. DNS sahi ho to certbot se HTTPS lagati hai. DNS abhi na bana ho to batati hai, baad mein script dobara chala dein

Dobara chalana mehfooz hai: port, secrets aur pehle se laga SSL waisa hi rehta hai. Phir signup karke `./scripts/make-admin.sh aap-ki-email@gmail.com`.

Is mode mein bhi baqi saare commands (backup, restore, logs, update) bilkul wahi hain, kyunki `.env` mein `COMPOSE_FILE` ye mode khud yaad rakhta hai.

## Pehli dafa (takreeban 15 minute)

```bash
# 1. Docker install
curl -fsSL https://get.docker.com | sh

# 2. Code
git clone https://github.com/hamzaraza2612/fitnstyle.git /opt/fitnstyle
cd /opt/fitnstyle

# 3. Secrets ke saath .env banayein (har cheez khud random banti hai)
./scripts/setup.sh
nano .env
```

`.env` mein sirf ye badlein:

```
PUBLIC_URL=https://fitnstyle.fit
SITE_ADDRESS=fitnstyle.fit, www.fitnstyle.fit
ACME_EMAIL=aap-ki-email@example.com
SUPPORT_WHATSAPP=923001234567
```

```bash
# 4. Chalayein (pehli dafa images aur build mein 5-10 minute)
docker compose up -d --build

# 5. Halat dekhein: sab "healthy" hone chahiyein
docker compose ps
```

Ab `https://fitnstyle.fit` khulega. Signup karke apni dukaan banayein, phir khud ko admin banayein:

```bash
./scripts/make-admin.sh aap-ki-email@example.com
```

`https://fitnstyle.fit/admin` par saari dukaanen nazar aayengi.

## Owner console (`/admin`)

`https://fitnstyle.fit/admin` par admin account se login karein. Is mein yeh hisse hain:

- **Overview:** dukaanen (paying, trial, expired, suspended), users, customers, orders, kamai, har mahine ki pakki aamdani (MRR), 30 din ke naye signups, aur haal ki payments.
- **Shops:** har dukaan ka plan, status, users, customers, orders, aakhri order aur kamai. **Open** se poori tafseel khulti hai:
  - members aur invites
  - customers aur un ke naap
  - orders: total, wusool shuda aur baqi raqam
  - karigar, kharche aur subscription payments
  - dukaan ki maloomat edit karna, trial ya paid ki tareekh badalna, suspend karna, aur apne private notes likhna

  **Manage** se jaldi plan badal sakte hain ya din badha sakte hain.
- **Users:** har account ki email, naam, dukaanen aur role, signup ki tareekh aur aakhri login. Wahin se password set karna, admin banana ya hatana, aur block ya unblock karna (block karne par user har jagah se logout ho jata hai).
- **Payments:** saari JazzCash, Easypaisa aur manual payments. Pending payment ko **Mark paid** se pakka kar sakte hain, jab paisa aa chuka ho lekin gateway ka jawab na aaya ho.
- **Settings:**
  - plans ki monthly aur yearly qeemat
  - har plan ke users aur orders ki had
  - trial ke din aur trial mein users ki had
  - naye signup band ya chalu
  - saari dukaanon ke liye announcement (English aur Urdu)
  - support WhatsApp number

  Website, billing aur app foran naye settings istemal karte hain.
- **Activity log:** admin ne kab kaun si dukaan kholi aur kya badla, sab ka record.

Har table **Export CSV** se Excel mein download ho sakta hai.

**Password bhool gaye?** Server par naya password set karein (`--admin` se account admin bhi ban jata hai):

```bash
./scripts/reset-password.sh aap-ki-email@example.com --admin            # naya password khud ban jayega
./scripts/reset-password.sh aap-ki-email@example.com 'NayaPassword123'  # ya apna password dein
./scripts/list-accounts.sh                                              # email yaad nahi? saare accounts dekhein
```

**`.env` ki copy kisi mehfooz jagah rakhein.** Is ke baghair database nahi khulega.

## Roz ke kaam

| Kaam | Command |
| --- | --- |
| Halat dekhna | `docker compose ps` |
| Logs | `docker compose logs -f web` (ya `auth`, `storage`, `db`) |
| Restart | `docker compose restart` |
| Band karna (data rehta hai) | `docker compose down` |
| Naya version lagana | `git pull && docker compose up -d --build` |
| Backup | `./scripts/backup.sh` |
| Backup se wapas | `./scripts/restore.sh backups/<folder>` |

**Sirf `docker compose down -v` data mita deta hai.** Ye kabhi na chalayein jab tak poora data mitana na ho.

### Roz ka automatic backup

```bash
crontab -e
# ye line daalein (raat 3:15 baje):
15 3 * * * cd /opt/fitnstyle && ./scripts/backup.sh >> backups/backup.log 2>&1
```

Backup `backups/<tareekh>/` mein banta hai: `database.dump`, `storage.tar.gz` (tasveerein) aur `env.backup`. Aakhri 14 backups rakhe jate hain. Behtar hai ke `backups/` folder kabhi kabhi server se bahar bhi copy kar lein (Google Drive, apna computer).

## Tez update (build ki zaroorat nahi)

Har push par GitHub khud web image bana deta hai (`.github/workflows/web-image.yml`). Server par build ki jagah sirf download:

1. GitHub → Settings → Developer settings → *Personal access tokens (classic)* → `read:packages` wala token banayein.
2. Server par aik dafa:
   ```sh
   echo TOKEN | docker login ghcr.io -u hamzaraza2612 --password-stdin
   ```
3. `.env` mein:
   ```
   WEB_IMAGE=ghcr.io/hamzaraza2612/fitnstyle-web:latest
   ```
4. Ab har update:
   ```sh
   git pull
   docker compose run --rm migrate
   docker compose pull web && docker compose up -d web
   ```
   (GitHub → Actions mein "web image" green ho jaye, phir pull karein. Is mein ~1 minute lagta hai.)

Agar server par hi build karna ho to bhi ab tez hai: npm downloads aur Next.js build cache ab yaad rehte hain. Pehla build pehle jitna, baad wale build kuch second mein (jab sirf code badla ho).

## Workshop update (December 2026) — server par kya karna hai

```sh
git pull
docker compose run --rm migrate      # nayi tables: karigar ledger, stock, sales, free plan
docker compose up -d --build web
```

- **Mobile + PIN login**: `.env` mein `PIN_SECRET=` ek dafa lambi random value daal dein (`openssl rand -hex 32`), pehle PIN account se **pehle**, aur phir kabhi na badlein. Khali chhorein to `SERVICE_ROLE_KEY` istemal hota hai.
- **PIN bhool gaya**: `./scripts/reset-pin.sh 03001234567 482916` (PIN na dein to khud ban jata hai).
- **5 ghalat PIN** par us number ka login 15 minute ke liye band hota hai (web server restart par yeh ginti saaf ho jati hai).
- **Customer ko order email**: neeche wala SMTP bhar dein, phir dukaan Settings → "Email customers" on kare.
- **Free plan**: Owner console → Settings → Free plan (30 customers / 30 orders, aap badal sakte hain ya band kar sakte hain).
- **Offline**: app ek dafa internet par khulne ke baad us device par bina internet ke bhi khulti hai; naye customer, order, payment, status, kharcha aur karigar advance save hote hain aur internet aate hi server par chale jate hain. Delete, settings, stock aur backup ke liye internet chahiye.
- **Features on/off**: Owner console → Settings → Features. 17 switches (scan, barcode, 58 mm, A4, family, history, rush, cash drawer, karigar wages/logins, stock, branches, offline, PIN login, emails, import, backup). Band karne par woh hissa har dukaan se chhup jata hai; stock, karigar invite, restore, PIN login aur emails server bhi rok deta hai.
- **Slip scan**: Dashboard ya Orders par "Scan slip" → phone ka camera barcode ya QR padh kar order khol deta hai. Camera sirf HTTPS par chalta hai. USB scanner bhi: Orders ke search mein scan karein, order khud khul jata hai.
- **Karigar login**: Karigar page → karigar kholein → "Login for this karigar" mein us ki email → woh usi email se signup kare.

## Email (signup confirm, password reset)

Shuru mein `ENABLE_EMAIL_AUTOCONFIRM=true` hai, yani signup par email confirm nahi hoti. Jab SMTP mil jaye (jaise Brevo, Resend, Zoho ya Gmail app password), `.env` mein `SMTP_*` bharein, `ENABLE_EMAIL_AUTOCONFIRM=false` karein, aur `docker compose up -d` chalayein.

## JazzCash / Easypaisa

`.env` mein `JAZZCASH_*` aur `EASYPAISA_*` bharein, phir `docker compose up -d`. Merchant portal mein return addresses:

- JazzCash: `https://fitnstyle.fit/api/pay/jazzcash/return`
- Easypaisa: `https://fitnstyle.fit/api/pay/easypaisa/return`

Tafseel `docs/SETUP.md` mein hai.

## Mobile app ko apne server se jorna

`apps/mobile/app.json` mein:

```json
"extra": {
  "supabaseUrl": "https://fitnstyle.fit",
  "supabaseAnonKey": "<.env wali ANON_KEY>",
  "siteUrl": "https://fitnstyle.fit"
}
```

`ANON_KEY` public key hai, app mein daalna theek hai. `SERVICE_ROLE_KEY` **kabhi** app mein na daalein.

## Test (QA) apne server par

```bash
npm install && npx playwright install --with-deps chromium
BASE_URL=https://fitnstyle.fit ENV_FILE=.env npm run test:e2e   # 84 checks, test accounts banata hai
docker compose restart
BASE_URL=https://fitnstyle.fit ENV_FILE=.env npm run test:persist  # data bacha raha?
npm run test:db                                                    # database security ke 25 checks
```

`test:e2e` asli dukaanen aur accounts banata hai, is liye isay live server par customers aane se pehle chalayein, ya kisi test server par.

## Masla ho to

- **HTTPS nahi aa raha:** DNS ka A record server ke IP par hona chahiye aur port 80/443 khule hon. `docker compose logs gateway` dekhein.
- **Koi container "unhealthy":** `docker compose logs <naam>`. Aksar `.env` mein ghalat value hoti hai.
- **`.env` mein POSTGRES_PASSWORD badal diya:** database pehli dafa banne par password le leta hai. Purana password wapas karein, ya backup le kar naye volume par restore karein.
