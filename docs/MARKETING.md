# Meta ads (Facebook + Instagram) — FitNStyle

Website ab ads ke liye tayyar hai. Ads **khud nahi chalte**: Meta Ads Manager mein campaign banana aur budget dena aap ka kaam hai. Website ka kaam hai ke har aane wale ko pehchane, sign-up / trial / payment Meta ko bataye, taake Meta khud seekhe ke kis tarah ke log dukaan banate aur pay karte hain, aur aap ko wahi log dikhaye.

## Website mein kya laga hai

| Cheez | Kahan |
|---|---|
| Ads ka landing page (phone ke liye, Urdu/English) | `https://fitnstyle.fit/start` |
| Meta Pixel (browser se events) | Owner console → **Marketing** → Pixel ID |
| Conversions API (server se events, ad-blocker ke bawajood) | `.env` → `META_CAPI_TOKEN` |
| Domain verification | Owner console → Marketing → Domain verification code |
| WhatsApp ka hara button | Website aur `/start` par (Owner console → Marketing se on/off, pehla message bhi) |
| Kaunsa ad kitni dukaanein / kitni kamai | Owner console → Marketing → "Where new shops came from" |

Events jo Meta ko jaate hain:

| Event | Kab |
|---|---|
| PageView | har website page |
| ViewContent | pricing dekhi, demo khola |
| Lead | "Start free / Sign up" dabaya |
| Contact | WhatsApp button dabaya |
| CompleteRegistration | account bana (email ya mobile + PIN) |
| StartTrial | dukaan bani (trial shuru) |
| InitiateCheckout | JazzCash / Easypaisa se pay shuru kiya |
| Purchase | payment kamyab (asal raqam PKR mein, server se) |

App ke andar (orders, customers) ka koi data Meta ko **nahi** jaata. Email aur phone hamesha hash (SHA-256) ho kar jaate hain.

## Set-up (aik dafa, ~20 minute)

1. **Business account**: business.facebook.com par Business Portfolio banayein, apna Facebook Page aur Instagram us mein add karein.
2. **Pixel**: Events Manager → *Connect data* → *Web* → naam "FitNStyle" → Pixel ID copy karein → Owner console → Marketing → **Meta Pixel ID** → Save.
3. **Domain verify**: Business settings → Brand safety → **Domains** → Add `fitnstyle.fit` → *Meta-tag* option → `content="..."` ke andar wala code copy karein → Owner console → Marketing → **Domain verification code** → Save → aik minute baad Meta mein *Verify* dabayein.
4. **Conversions API token**: Events Manager → apna Pixel → Settings → *Conversions API* → **Generate access token** → server ki `.env` mein:
   ```
   META_CAPI_TOKEN=EAAB....
   ```
   phir `docker compose up -d web`.
5. **Test**: Events Manager → *Test events* → code copy karein → `.env` mein `META_TEST_EVENT_CODE=TEST1234` → `docker compose up -d web` → phone se website kholein, sign-up karein → Test events mein PageView, Lead, CompleteRegistration nazar aayenge. Test ke baad `META_TEST_EVENT_CODE` khali kar dein.
6. **Aggregated events (iPhone ke liye)**: Events Manager → *Aggregated Event Measurement* → `fitnstyle.fit` → events ki tarteeb: Purchase, StartTrial, CompleteRegistration, Lead, Contact.

## Har ad ka link

Owner console → Marketing mein tayyar link milta hai:

```
https://fitnstyle.fit/start?utm_source=facebook&utm_medium=paid&utm_campaign=CAMPAIGN_NAME&utm_content={{ad.name}}
```

`CAMPAIGN_NAME` ki jagah campaign ka naam likhein (jaise `eid-lahore`). Phir Owner console → Marketing mein har campaign ki dukaanein, paying dukaanein aur kamai alag nazar aayegi.

## Pehla campaign (mashwara)

- **Objective**: *Leads* nahi, **Sales** (ya *Engagement → Conversions*) aur conversion event **CompleteRegistration** se shuru karein. 50+ sign-ups ke baad event **StartTrial**, aur jab payments aane lagein to **Purchase**.
- **Jagah**: Pakistan, umar 20–55, interests: Tailor, Sewing, Fashion design, Boutique, Small business. Ya *Advantage+ audience* chhor dein, Pixel khud seekhega.
- **Budget**: shuru mein Rs 1,500–3,000 roz, 7 din bina chheray chalayein.
- **Placements**: Advantage+ (Facebook, Instagram Reels, Stories).
- **Zabaan**: Urdu ads alag, English alag. Link par `?lang=ur` bhi laga sakte hain: `https://fitnstyle.fit/start?lang=ur&utm_source=facebook...`
- **WhatsApp ad** bhi chala sakte hain (*Click to WhatsApp*), number Settings wala.

## Ad ke liye tayyar text

**Urdu 1**
> ناپ کے رجسٹر، بار بار فون، اور ایڈوانس کا حساب… اب سب آپ کے فون میں۔
> FitNStyle: آرڈر، ناپ، کاریگر، سلپ اور واٹس ایپ اپڈیٹ، ایک ایپ میں۔ مفت شروع کریں۔

**Urdu 2**
> عید کا رش؟ ہر سوٹ کی ڈیلیوری وقت پر۔ کسٹمر کو ایک کلک میں "آپ کا سوٹ تیار ہے"۔
> FitNStyle مفت آزمائیں — کارڈ کی ضرورت نہیں۔

**Roman Urdu**
> Darzi bhai, naap ka register gum? Customer ka bar bar phone? FitNStyle mein orders, naap, karigar aur slip sab aik jagah. Muft shuru karein.

**English**
> Run your whole tailor shop from your phone: orders, measurements, karigar, slips and WhatsApp updates. Start free — no card needed.

Headline: *Muft shuru karein* / *Start free*. Button: **Sign up**.

Video: `apps/web/public/media/fitnstyle-demo.mp4` (85 s) ya `craft-clip.mp4` Reels ke liye use kar sakte hain. Sirf apni ya license wali tasveerein / video lagayein. Doosri company ka naam ya "No. 1" jaisa dawa na likhein (Meta aise ads rok deta hai).

## Kya na karein

- Jhooti reviews ya testimonials na lagayein.
- "Guaranteed" kamai jaise dawe na karein.
- Pixel ID / token kisi ko na dein; token sirf server ki `.env` mein rahe.
