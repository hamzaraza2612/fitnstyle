# FitNStyle ko live karne ki guide

> **Apne server par Docker se chalana hai?** To `docs/DOCKER.md` dekhein. Wahan Supabase aur Vercel ke account ki zaroorat nahi, sab kuch aik server par chalta hai. Neeche wale hisse 1 se 3 sirf cloud (Supabase + Vercel) ke liye hain. Hisse 4 se 6 (JazzCash, Easypaisa, mobile app) dono tareeqon mein kaam aate hain.

Ye guide un kaamon ke liye hai jo sirf aap kar sakte hain (accounts banana, keys daalna, domain jorna). Har qadam ke saath likha hai ke kitna waqt lagega. Code mein kuch badalne ki zaroorat nahi.

Poora kaam: takreeban **1 se 2 ghante**, JazzCash/Easypaisa merchant approval ke intezar ke ilawa.

---

## 1. Supabase (database aur login) — 15 minute

1. https://supabase.com par free account banayein aur **New project** banayein. Region: **Singapore** (Pakistan ke qareeb, tez).
2. Project khulne ke baad **SQL Editor** kholein, `supabase/migrations/20261215000001_init.sql` ki poori file copy karke paste karein aur **Run** dabayein. "Success" aana chahiye.
3. **Authentication > URL Configuration** mein:
   - Site URL: `https://fitnstyle.fit`
   - Redirect URLs mein add karein: `https://fitnstyle.fit/setup`
4. **Project Settings > API** se ye teen cheezein note karein:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` `public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (**ye kisi ko na dikhayein**)
5. Apne liye admin access: website par signup karne ke baad SQL Editor mein ye chalayein (apni email likh kar):
   ```sql
   update public.profiles set is_admin = true where email = 'aap-ki-email@example.com';
   ```
   Phir `https://fitnstyle.fit/admin` par saari dukaanen, plan aur payments nazar aayengi.

## 2. Vercel (website + app ki hosting) — 10 minute

1. https://vercel.com par GitHub se login karein.
2. **Add New > Project** → `hamzaraza2612/fitnstyle` repo chunein.
3. **Root Directory**: `apps/web` chunein. Framework khud "Next.js" aa jayega.
4. **Environment Variables** mein `apps/web/.env.example` ki har line daalein (upar wali Supabase keys, aur `NEXT_PUBLIC_SITE_URL=https://fitnstyle.fit`). Ye app ab `ANON_KEY`, `SERVICE_ROLE_KEY` aur `PUBLIC_URL` naam bhi samajhti hai, dono chalenge. Apna WhatsApp support number `NEXT_PUBLIC_SUPPORT_WHATSAPP` mein (jaise `923001234567`).
5. **Deploy** dabayein.

Jab tak Supabase keys nahi daalte, website aur demo (`/demo`) phir bhi chalte rahenge; sirf signup/login band rahega.

## 3. Domain FitNStyle.fit jorna — 10 minute (+ DNS ka intezar)

1. Vercel project mein **Settings > Domains** → `fitnstyle.fit` aur `www.fitnstyle.fit` add karein.
2. Vercel jo DNS records bataye (aam tor par `A` record `76.76.21.21` aur `www` ke liye `CNAME cname.vercel-dns.com`), wo apne domain wali company ke DNS panel mein daal dein.
3. 10 minute se 24 ghante mein domain chalne lagega, SSL (https) Vercel khud lagata hai.

## 4. JazzCash payments

1. JazzCash ki merchant website se **merchant account** apply karein (business ke kaghzaat chahiye). Pehle **sandbox** (test) credentials milte hain.
2. Merchant portal se: **Merchant ID**, **Password**, **Integrity Salt**.
3. Portal mein **Return URL** ye set karein: `https://fitnstyle.fit/api/pay/jazzcash/return`
4. Vercel environment variables:
   ```
   JAZZCASH_ENV=sandbox      # test ke baad: live
   JAZZCASH_MERCHANT_ID=...
   JAZZCASH_PASSWORD=...
   JAZZCASH_INTEGRITY_SALT=...
   ```
5. Sandbox mein test payment karein (app > Plan & billing > Pay with JazzCash). Kamyab hone par plan khud on ho jata hai. Phir JazzCash se **live** credentials le kar `JAZZCASH_ENV=live` kar dein.

## 5. Easypaisa payments

1. Easypaisa (Telenor Microfinance Bank) se **Easypay merchant** account banwayein.
2. Un se ye cheezein milengi: **Store ID**, **Hash Key**, aur transaction inquiry API ke liye **username, password, account number**.
3. Merchant portal mein **Post Back URL**: `https://fitnstyle.fit/api/pay/easypaisa/return`
4. Vercel environment variables:
   ```
   EASYPAISA_ENV=sandbox     # test ke baad: live
   EASYPAISA_STORE_ID=...
   EASYPAISA_HASH_KEY=...
   EASYPAISA_ACCOUNT_NUM=...
   EASYPAISA_API_USERNAME=...
   EASYPAISA_API_PASSWORD=...
   ```

**Zaroori:** dono gateways ka code un ke maloom tareeqe (JazzCash Hosted Checkout v1.1 aur Easypay hosted checkout + inquiry API) par likha hai. Har merchant ko gateway apni integration guide deta hai; live karne se pehle **sandbox mein ek kamyab aur ek nakaam payment** zaroor test karein. Agar un ki guide mein koi field ka naam ya URL alag ho to `apps/web/src/lib/payments.ts` mein sirf wahi line badalni hogi.

Jab tak merchant account nahi milta, aap **admin panel** se haath se plan on kar sakte hain: dukaan wala aap ko JazzCash/Easypaisa par bhej de, aap `/admin` mein "Manage" se plan aur din (30 ya 365) daal kar raqam likh dein.

## 6. Mobile app (Android + iPhone)

App `apps/mobile` mein hai (Expo). Is ke liye computer par Node.js 20+ chahiye.

1. `apps/mobile/app.json` mein `extra` ke andar `supabaseUrl` aur `supabaseAnonKey` daalein (wahi jo website mein hain; anon key public hoti hai, service key **kabhi nahi**).
2. Terminal mein:
   ```bash
   cd apps/mobile
   npm install --legacy-peer-deps
   npx expo start          # phone par "Expo Go" app se QR scan karke test karein
   ```
3. **Android APK (test ke liye, dost ko bhejne layak):**
   ```bash
   npx eas-cli@latest login
   npm run build:apk
   ```
4. **Play Store:** https://play.google.com/console par developer account ($25 aik dafa). Phir `npm run build:android` se `.aab` file banegi; Play Console mein naya app bana kar upload karein. Store listing ke liye `apps/web/public/media` ki screenshots kaam aa sakti hain.
5. **iPhone (App Store):** Apple Developer account ($99 saalana) chahiye, phir `npx eas-cli@latest build -p ios`.

## 7. Roz ke kaam

- **Backup:** Supabase free plan mein bhi roz backup hota hai. Har dukaan wala Settings > Backup se apna data khud bhi download kar sakta hai.
- **Naye kapre/naap:** har dukaan Settings > Garments mein apne kapre aur naap ke khane khud bana sakti hai, aap ko kuch nahi karna.
- **Qeemat badalna:** `packages/core/src/plans.ts` mein rates badlein. Database mein Starter ki 300 orders ki hadd `supabase/migrations/...init.sql` ke `orders_before_insert` mein hai.

## Masla ho to

- Signup ke baad email nahi aayi: Supabase > Authentication > Providers > Email mein "Confirm email" check karein, ya apna SMTP (jaise Resend) jorein. Supabase ki default email ki roz ki hadd kam hoti hai.
- Payment ke baad plan on nahi hua: `/admin` mein us dukaan ki payment history dekhein; `subscription_payments` table mein `gateway_response` mein gateway ka jawab mehfooz hota hai.
