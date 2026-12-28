// QA: install from the website, then open the app with no internet (cold start), iPhone tags, and Meta Pixel events.
//   BASE_URL=http://localhost ENV_FILE=.env node tests/e2e/offline-install.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = (process.env.BASE_URL || 'http://localhost').replace(/\/$/, '');
const ENV = Object.fromEntries(fs.readFileSync(process.env.ENV_FILE || '.env', 'utf8').split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const SHOTS = process.env.SHOTS_DIR || path.join(here, 'shots', 'offline');
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, x); } };
const step = async (n, f) => { try { await f(); } catch (e) { ok(false, `${n} (threw)`, String(e?.message || e).split('\n')[0]); } };
const svc = { apikey: ENV.SERVICE_ROLE_KEY, Authorization: `Bearer ${ENV.SERVICE_ROLE_KEY}`, 'content-type': 'application/json', Prefer: 'return=representation' };
const rest = async (m, p, b) => { const r = await fetch(`${BASE}/rest/v1/${p}`, { method: m, headers: svc, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); return t ? JSON.parse(t) : null; };
const UA = 'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const PW = 'Darzi-Test-2026';
const browser = await chromium.launch();

await step('iphone tags', async () => {
  const h = await (await fetch(`${BASE}/`)).text();
  ok(/name="apple-mobile-web-app-capable" content="yes"|name="mobile-web-app-capable" content="yes"/.test(h), 'opens full screen when added to the iPhone home screen');
  ok(/rel="apple-touch-icon"/.test(h), 'iPhone home screen icon');
  ok(/apple-mobile-web-app-title" content="FitNStyle"/.test(h), 'iPhone home screen name');
});

await step('install from the website, then open with no internet', async () => {
  const email = `off.${Date.now().toString(36)}@x.pk`;
  const s = await fetch(`${BASE}/auth/v1/signup`, { method: 'POST', headers: { apikey: ENV.ANON_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PW }) }).then((r) => r.json());
  const H = { apikey: ENV.ANON_KEY, Authorization: `Bearer ${s.access_token}`, 'content-type': 'application/json' };
  const shop = await fetch(`${BASE}/rest/v1/rpc/create_shop`, { method: 'POST', headers: H, body: JSON.stringify({ p_name: 'Offline Tailors', p_phone: '0300-1', p_city: 'Lahore', p_settings: {} }) }).then((r) => r.json());
  await fetch(`${BASE}/rest/v1/customers`, { method: 'POST', headers: H, body: JSON.stringify({ shop_id: shop, name: 'Saved Before Offline' }) });

  const ctx = await browser.newContext({ viewport: { width: 390, height: 820 }, isMobile: true, hasTouch: true, userAgent: UA });
  const p = await ctx.newPage();
  // 1. visit the website only (as when installing from the banner)
  await p.goto(`${BASE}/`); await p.waitForFunction(() => navigator.serviceWorker?.controller || navigator.serviceWorker?.ready, null, { timeout: 15000 });
  await p.waitForTimeout(6000);
  const cached = await p.evaluate(async () => { const ks = await caches.keys(); const c = await caches.open(ks[0]); return (await c.keys()).map((r) => new URL(r.url).pathname); });
  ok(cached.includes('/app') && cached.includes('/app/orders') && cached.filter((u) => u.startsWith('/_next/static/')).length > 10, 'app pages and their files are saved on the phone right after visiting the website', `${cached.length} files`);
  // 2. sign in once with internet (the app keeps a copy of the shop)
  await p.goto(`${BASE}/login`); await p.click('.authtabs [role=tab]:nth-child(2)');
  await p.fill('#l-e', email); await p.fill('#l-p', PW); await p.click('form button');
  await p.waitForURL(/\/app$/); await p.waitForSelector('.page-head'); await p.waitForTimeout(2500);
  // 3. no internet, fresh start of the installed app
  await ctx.setOffline(true);
  const p2 = await ctx.newPage();
  await p2.goto(`${BASE}/app?source=pwa`).catch(() => {});
  await p2.waitForSelector('.page-head', { timeout: 20000 });
  ok(true, 'installed app opens with no internet (cold start)');
  ok(await p2.locator('.banner.offline').isVisible(), 'shows it is offline');
  await p2.goto(`${BASE}/app/customers`).catch(() => {});
  await p2.waitForSelector('.card:has-text("Saved Before Offline")', { timeout: 15000 });
  ok(true, 'customers open offline with the saved data');
  await p2.screenshot({ path: path.join(SHOTS, 'offline-customers.png') });
  // 4. expired sign-in while offline must not throw the user to the login page
  await p2.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.includes('auth-token')) { const v = JSON.parse(localStorage.getItem(k)); v.expires_at = 1; v.expires_in = -1; localStorage.setItem(k, JSON.stringify(v)); } });
  await p2.goto(`${BASE}/app`).catch(() => {});
  await p2.waitForSelector('.page-head', { timeout: 20000 });
  ok(!p2.url().includes('/login'), 'old sign-in offline still opens the app', p2.url());
  await ctx.setOffline(false);
  await ctx.close();
});

await step('meta pixel events', async () => {
  const ps = (await rest('GET', 'platform_settings?id=eq.1&select=data'))[0]?.data || {};
  await rest('PATCH', 'platform_settings?id=eq.1', { data: { ...ps, marketing: { ...(ps.marketing || {}), meta_pixel_id: '1234567890123456', meta_domain_verification: 'qa-verify-code' } } });
  await new Promise((r) => setTimeout(r, 1500));
  const ctx = await browser.newContext({ viewport: { width: 390, height: 820 }, isMobile: true, userAgent: UA });
  const fb = [], ours = [];
  await ctx.route('https://connect.facebook.net/**', (r) => r.fulfill({ contentType: 'application/javascript', body: 'window.__fbcalls=[];' }));
  const p = await ctx.newPage();
  p.on('request', (r) => { if (r.url().includes('/api/track')) ours.push(JSON.parse(r.postData() || '{}').event); });
  await p.addInitScript(() => { const q = []; window.__q = q; Object.defineProperty(window, 'fbq', { configurable: true, set(v) { this._f = v; }, get() { return this._f && ((...a) => { q.push(a); return this._f(...a); }); } }); });
  await p.goto(`${BASE}/start?utm_source=facebook&utm_campaign=qa-test&fbclid=QA123`);
  await p.waitForTimeout(2500);
  let seen = false;
  for (let i = 0; i < 16 && !seen; i++) { seen = (await (await fetch(`${BASE}/`)).text()).includes('qa-verify-code'); if (!seen) await new Promise((r) => setTimeout(r, 5000)); }
  ok(seen, 'Meta domain verification tag on the page (within a minute of saving)');
  const calls = await p.evaluate(() => (window.__q || []).map((a) => a.slice(0, 2).join(':')));
  ok(calls.includes('init:1234567890123456') && calls.includes('track:PageView'), 'Pixel starts and sends PageView', calls.join(','));
  ok(ours.includes('PageView'), 'server copy of the event sent (Conversions API)');
  const ck = (await ctx.cookies()).map((c) => c.name);
  ok(ck.includes('fns_src') && ck.includes('_fbc'), 'remembers the ad the visitor came from');
  await p.locator('#pricing').scrollIntoViewIfNeeded(); await p.waitForTimeout(800);
  await p.locator('.lp-sticky a').click({ trial: true }).catch(() => {});
  await p.evaluate(() => document.querySelector('.lp-ctas a[href="/signup"]').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
  await p.waitForTimeout(500);
  const calls2 = await p.evaluate(() => (window.__q || []).map((a) => `${a[0]}:${a[1]}`));
  ok(calls2.includes('track:ViewContent') && calls2.includes('track:Lead'), 'pricing seen and sign-up click sent', calls2.join(','));
  await p.screenshot({ path: path.join(SHOTS, 'lp-top.png') });
  // sign up from the ad: the shop remembers the campaign
  await p.goto(`${BASE}/signup`); await p.click('.authtabs [role=tab]:nth-child(2)');
  const email = `ad.${Date.now().toString(36)}@x.pk`;
  await p.fill('#s-n', 'Ad Visitor'); await p.fill('#s-e', email); await p.fill('#s-p', PW);
  await p.click('button:has-text("Create account")'); await p.waitForURL(/\/setup/);
  await p.fill('#su-n', 'Ad Tailors'); await p.fill('#su-p', '0300-2'); await p.fill('#su-c', 'Lahore');
  await p.click('button:has-text("Create shop")'); await p.waitForURL(/\/app$/);
  const calls3 = await p.evaluate(() => (window.__q || []).map((a) => `${a[0]}:${a[1]}`)).catch(() => []);
  const sh = (await rest('GET', `shops?select=signup_source&name=eq.Ad%20Tailors&order=created_at.desc&limit=1`))[0];
  ok(sh?.signup_source?.utm_campaign === 'qa-test' && sh.signup_source.fbclid === 'QA123', 'new shop saved with its ad campaign', JSON.stringify(sh?.signup_source));
  ok(ours.includes('CompleteRegistration') && ours.includes('StartTrial'), 'sign-up and trial events sent', ours.join(','));
  await rest('PATCH', 'platform_settings?id=eq.1', { data: ps });
  await ctx.close();
});

await step('ads page on phones', async () => {
  for (const [w, lang] of [[360, 'ur'], [390, 'en']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: UA });
    await ctx.addCookies([{ name: 'fns-lang', value: lang, url: BASE }]);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/start`); await p.waitForSelector('.lp-hero');
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    ok(sw <= w, `ads page fits a ${w}px phone (${lang})`, String(sw));
    ok(await p.locator('.wa-float').isVisible() && await p.locator('.lp-sticky .btn').isVisible(), `WhatsApp and sticky sign-up buttons (${lang})`);
    await p.screenshot({ path: path.join(SHOTS, `lp-${w}-${lang}.png`), fullPage: true });
    await ctx.close();
  }
});

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
