// QA for "install the app" on phones.
//   BASE_URL=http://localhost node tests/e2e/install.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = (process.env.BASE_URL || 'http://localhost').replace(/\/$/, '');
const SHOTS = process.env.SHOTS_DIR || path.join(here, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, x); } };
const step = async (n, f) => { try { await f(); } catch (e) { ok(false, `${n} (threw)`, String(e?.message || e).split('\n')[0]); } };

const UA = {
  android: 'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  tiktok: 'Mozilla/5.0 (Linux; Android 14; SM-A546E Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 musical_ly_2023 BytedanceWebview/d8a21c6',
};
const browser = await chromium.launch();
const errors = [];
const phone = async (ua, lang = 'en') => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: ua });
  await ctx.addCookies([{ name: 'fns-lang', value: lang, url: BASE }]);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  return { ctx, p };
};

await step('manifest', async () => {
  const m = await (await fetch(`${BASE}/manifest.webmanifest`)).json();
  ok(m.display === 'standalone' && m.start_url.startsWith('/app') && m.icons.some((i) => i.purpose === 'maskable'), 'manifest: standalone, starts in the app, maskable icon');
  for (const i of m.icons) ok((await fetch(BASE + i.src)).status === 200, `icon ${i.src} served`);
});

await step('chrome says the site is installable', async () => {
  const { ctx, p } = await phone(UA.android);
  await p.goto(BASE + '/'); await p.waitForTimeout(2500);
  await p.reload(); await p.waitForTimeout(2500);
  const cdp = await ctx.newCDPSession(p);
  const r = await cdp.send('Page.getInstallabilityErrors');
  ok(r.installabilityErrors.length === 0, 'no installability errors', JSON.stringify(r.installabilityErrors));
  const sw = await p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()));
  ok(sw, 'offline/install helper registered on the website');
  await ctx.close();
});

await step('android banner', async () => {
  const { ctx, p } = await phone(UA.android);
  await p.goto(BASE + '/'); await p.waitForSelector('.inst-bar');
  ok((await p.locator('.inst-bar').innerText()).includes('FitNStyle app'), 'install bar on Android');
  await p.screenshot({ path: path.join(SHOTS, 'i1-android-banner.png') });
  await p.click('.inst-x');
  ok(await p.locator('.inst-bar').count() === 0, 'Not now hides it');
  await p.reload(); await p.waitForTimeout(800);
  ok(await p.locator('.inst-bar').count() === 0, 'stays hidden after Not now');
  await ctx.close();
});

await step('android urdu', async () => {
  const { ctx, p } = await phone(UA.android, 'ur');
  await p.goto(BASE + '/'); await p.waitForSelector('.inst-bar');
  await p.screenshot({ path: path.join(SHOTS, 'i2-android-banner-urdu.png') });
  await ctx.close();
});

await step('iphone steps', async () => {
  const { ctx, p } = await phone(UA.iphone);
  await p.goto(BASE + '/'); await p.waitForSelector('.inst-bar');
  await p.click('.inst-bar .btn');
  ok((await p.locator('.inst-bar').innerText()).includes('Add to Home Screen'), 'iPhone gets the Add to Home Screen steps');
  await p.screenshot({ path: path.join(SHOTS, 'i3-iphone-steps.png') });
  await ctx.close();
});

await step('tiktok browser', async () => {
  const { ctx, p } = await phone(UA.tiktok);
  await p.goto(BASE + '/download'); await p.waitForSelector('.dl-page');
  ok((await p.locator('.dl-page').innerText()).includes('TikTok'), 'TikTok in-app browser is told to open in Chrome');
  await p.screenshot({ path: path.join(SHOTS, 'i4-tiktok-download.png'), fullPage: false });
  await ctx.close();
});

await step('download page on a phone and on a computer', async () => {
  const { ctx, p } = await phone(UA.android);
  await p.goto(BASE + '/download'); await p.waitForSelector('.dl-btn');
  ok(true, 'download page shows the install button on Android');
  await p.screenshot({ path: path.join(SHOTS, 'i5-download-android.png'), fullPage: true });
  await ctx.close();
  const d = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const q = await d.newPage();
  await q.goto(BASE + '/download'); await q.waitForSelector('.dl-qr-img svg');
  ok(true, 'computer gets a QR code to open the page on the phone');
  ok(await q.locator('.inst-bar').count() === 0, 'no install bar on computers');
  await q.screenshot({ path: path.join(SHOTS, 'i6-download-desktop.png') });
  ok(await q.locator('.s-head a[href="/download"]').count() >= 1, '"Get the app" in the website menu');
  await d.close();
});

ok(errors.length === 0, 'no JavaScript errors', errors.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
