# Google mein FitNStyle ko upar laana

Website mein SEO pehle se laga hai: title, description, keywords, `robots.txt`, `sitemap.xml`, Urdu page (`/?lang=ur`), share image aur structured data (software, qeematein, FAQ). Lighthouse score: SEO 100, accessibility 100, best practices 100, speed computer 99 / phone 82.

Neeche ke kaam aap ke apne Google account se hote hain, is liye yeh aap ko khud karne hon ge.

## 1. Google Search Console (sab se zaroori)

1. https://search.google.com/search-console kholein aur Gmail se login karein.
2. **Add property** dabayein, phir **URL prefix** chunein aur `https://fitnstyle.fit` likhein.
3. Verification mein **HTML tag** chunein. Aap ko aisa tag milega: `<meta name="google-site-verification" content="ABC123..." />`
4. Sirf `content` wali value (`ABC123...`) copy karein. Server par `.env` file kholein aur yeh line likhein:
   ```
   GOOGLE_SITE_VERIFICATION=ABC123...
   ```
5. Server par chalayen:
   ```
   docker compose up -d web
   ```
6. Search Console mein **Verify** dabayein.
7. Baen menu se **Sitemaps** kholein, `sitemap.xml` likhein aur **Submit** dabayein.
8. **URL inspection** mein yeh dono link baari baari daalein aur har ek par **Request indexing** dabayein:
   - `https://fitnstyle.fit/`
   - `https://fitnstyle.fit/?lang=ur`

Google ko website index karne mein aam tor par kuch din se do hafte lagte hain.

## 2. Google Business Profile

1. https://business.google.com kholein.
2. Business ka naam **FitNStyle** likhein. Category "Software company" chunein. Website `https://fitnstyle.fit` aur apna WhatsApp number daalein.
3. Logo aur kuch screenshots upload karein.
4. Is se Google Maps aur "near me" search mein naam aata hai, aur reviews jama hote hain.

## 3. Links aur logon tak pahunch

Google un websites ko upar rakhta hai jin ke baare mein doosri jagah baat hoti ho aur jin ke links hon. Link daalne ki jagahen:

- Facebook page, Instagram bio, YouTube channel aur TikTok bio. Demo video `apps/web/public/media/fitnstyle-demo.mp4` har jagah upload karein, description mein website ka link ke saath.
- Darziyon ke WhatsApp aur Facebook groups.
- Pakistani business directories aur software listing sites.

Har customer se Google Business Profile par review likhwayen.

## 4. Ranking ko check karte rehna

Search Console mein **Performance** dekhein: kin lafzon par log aa rahe hain aur kitni baar website dikhi. Jo lafz aa rahe hon (jaise "tailor software Pakistan" ya "darzi app"), unhi par Facebook posts aur video banayen.

Koi bhi Google mein pehle number ki guarantee nahi de sakta. Ranking aap ke content, links, reviews aur waqt se banti hai. Upar ke qadam sab se taiz aur mehfooz raasta hain.
