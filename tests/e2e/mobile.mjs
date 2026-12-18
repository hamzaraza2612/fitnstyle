// Phone and laptop layout QA on every app screen (demo shop): nothing may stick out of the screen,
// in light and dark mode, English and Urdu, at 360 px (small Android), 412 px (large Android) and 1366 px (laptop).
//   BASE_URL=http://localhost node tests/e2e/mobile.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = (process.env.BASE_URL || 'http://localhost').replace(/\/$/, '');
const SHOTS = process.env.SHOTS_DIR || path.join(here, 'shots', 'mobile');
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, x); } };

const PAGES = [['dash', '/app'], ['orders', '/app/orders'], ['customers', '/app/customers'], ['karigar', '/app/karigar'], ['stock', '/app/stock'],
  ['expenses', '/app/expenses'], ['reports', '/app/reports'], ['branches', '/app/branches'], ['settings', '/app/settings'], ['billing', '/app/billing']];
const SHEETS = [
  ['order', async (p) => { await p.goto(BASE + '/app/orders'); await p.click('.list .row >> nth=0'); }],
  ['neworder', async (p) => { await p.goto(BASE + '/app'); await p.click('.page-head .btn.primary'); }],
  ['customer', async (p) => { await p.goto(BASE + '/app/customers'); await p.click('.card >> nth=0'); }],
  ['karigar', async (p) => { await p.goto(BASE + '/app/karigar'); await p.click('.card >> nth=0'); }],
  ['slip', async (p) => { await p.goto(BASE + '/app/orders'); await p.click('.list .row >> nth=0'); await p.locator('.sheet-foot .btn', { hasText: /slip|سلپ/i }).last().click(); }],
  ['sale', async (p) => { await p.goto(BASE + '/app/stock'); await p.click('.page-head .btn.primary'); }],
];

const overflow = (p) => p.evaluate(() => {
  const vw = document.documentElement.clientWidth, bad = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    let a = el.parentElement, clipped = false;
    while (a && a !== document.body) { if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(a).overflowX)) { clipped = true; break; } a = a.parentElement; }
    if (!clipped && (r.right > vw + 1 || r.left < -1)) bad.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.textContent || '').trim().slice(0, 24)}"`);
  }
  // text that overlaps the next element in the same row (squashed buttons)
  for (const b of document.querySelectorAll('.btn, .tabs button, .stage, .pill')) {
    if (b.scrollWidth > b.clientWidth + 2 && getComputedStyle(b).textOverflow !== 'ellipsis') bad.push(`cut: ${(b.textContent || '').trim().slice(0, 24)}`);
  }
  return { sw: document.documentElement.scrollWidth, vw, bad: bad.slice(0, 6) };
});

const browser = await chromium.launch();
const errors = [];
for (const [w, lang, theme] of [[360, 'en', 'light'], [360, 'en', 'dark'], [360, 'ur', 'light'], [412, 'ur', 'dark'], [412, 'en', 'light'], [1366, 'en', 'dark'], [1366, 'ur', 'light']]) {
  const mobile = w < 800;
  const ctx = await browser.newContext({ viewport: { width: w, height: mobile ? 800 : 900 }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, colorScheme: theme });
  await ctx.addCookies([{ name: 'fns-lang', value: lang, url: BASE }]);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${w}/${lang}/${theme} ${p.url()}: ${e.message}`));
  await p.goto(BASE + '/demo'); await p.waitForURL(/\/app/); await p.waitForSelector('.page-head');
  await p.evaluate(() => localStorage.setItem('fns-install-hide', String(Date.now() + 9e9)));
  const tag = `${w}-${lang}-${theme}`;
  for (const [n, u] of PAGES) {
    await p.goto(BASE + u); await p.waitForSelector('.page-head'); await p.waitForTimeout(250);
    const t = await p.evaluate(() => document.documentElement.dataset.theme);
    const o = await overflow(p);
    ok(o.sw <= o.vw && !o.bad.length && t === theme, `${tag} ${n}`, `${o.sw}/${o.vw} theme=${t} ${o.bad.join(' | ')}`);
    if (n === 'dash' || n === 'orders' || (w === 360 && lang === 'en')) await p.screenshot({ path: path.join(SHOTS, `${tag}-${n}.png`) });
  }
  for (const [n, open] of SHEETS) {
    await open(p); await p.waitForSelector('.sheet'); await p.waitForTimeout(350);
    const o = await overflow(p);
    ok(o.sw <= o.vw && !o.bad.length, `${tag} sheet ${n}`, `${o.sw}/${o.vw} ${o.bad.join(' | ')}`);
    if (w === 360) await p.screenshot({ path: path.join(SHOTS, `${tag}-sheet-${n}.png`) });
    await p.keyboard.press('Escape');
  }
  await ctx.close();
}
ok(errors.length === 0, 'no JavaScript errors', errors.slice(0, 3).join(' || '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
