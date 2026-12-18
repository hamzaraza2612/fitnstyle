// Phone and laptop layout QA on every app screen (demo shop): nothing may stick out of the screen,
// in light and dark mode, English and Urdu, from 320 px phones up to a 1366 px laptop.
// Also catches text squeezed out of its box and neighbours drawn on top of each other.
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
  ['newcustomer', async (p) => { await p.goto(BASE + '/app/customers'); await p.click('.page-head .btn.primary'); }],
  ['newcustomer-suit', async (p) => { await p.goto(BASE + '/app/customers'); await p.click('.page-head .btn.primary'); await p.locator('.mtabs button').last().click(); }],
  ['family', async (p) => { await p.goto(BASE + '/app/customers'); await p.click('.card >> nth=0'); await p.click('.family button.add'); }],
  ['newkarigar', async (p) => { await p.goto(BASE + '/app/karigar'); await p.click('.page-head .btn.primary'); }],
  ['newitem', async (p) => { await p.goto(BASE + '/app/stock'); await p.locator('.page-head .btn').filter({ hasNotText: /sale|سیل/i }).first().click(); }],
  ['measureslip', async (p) => { await p.goto(BASE + '/app/customers'); await p.click('.card >> nth=0'); await p.locator('.sheet-foot .btn').filter({ hasText: /slip|سلپ/i }).first().click(); }],
  ['invoice', async (p) => { await p.goto(BASE + '/app/orders'); await p.click('.list .row >> nth=0'); await p.locator('.sheet-foot .btn').filter({ hasText: /A4/ }).click(); }],
  ['scan', async (p) => { await p.goto(BASE + '/app'); await p.locator('.page-head .btn').filter({ hasText: /scan|اسکین/i }).click(); }],
  ['payment', async (p) => { await p.goto(BASE + '/app/orders'); await p.click('.list .row >> nth=0'); }],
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
  // text squeezed out of its own box (squashed buttons, tabs, labels)
  const vis = (el) => { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getClientRects().length > 0; };
  for (const el of document.querySelectorAll('button, a, label, .pill, .stage, th, td, .kv, .ln, h1, h2, h3')) {
    if (!vis(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.textOverflow === 'ellipsis' || /(auto|scroll|hidden|clip)/.test(cs.overflowX)) continue;
    if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) bad.push(`cut: ${(el.textContent || '').trim().slice(0, 24)}`);
  }
  // neighbours drawn on top of each other
  const boxes = (el) => [...el.children].filter((c) => { const cs = getComputedStyle(c); return vis(c) && !/(absolute|fixed|sticky)/.test(cs.position) && cs.display !== 'inline' && (c.textContent || '').trim(); });
  for (const parent of document.querySelectorAll('.sheet *, .main *')) {
    const kids = boxes(parent);
    if (kids.length < 2 || kids.length > 40) continue;
    const rs = kids.map((k) => k.getBoundingClientRect());
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
      const a = rs[i], c = rs[j];
      const ox = Math.min(a.right, c.right) - Math.max(a.left, c.left), oy = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
      if (ox > 3 && oy > 3) bad.push(`overlap: "${(kids[i].textContent || '').trim().slice(0, 16)}" / "${(kids[j].textContent || '').trim().slice(0, 16)}"`);
    }
  }
  return { sw: document.documentElement.scrollWidth, vw, bad: bad.slice(0, 6) };
});

const browser = await chromium.launch();
const errors = [];
// 320 small Android / old iPhone SE, 360 most Androids, 375 iPhone SE / mini, 390 iPhone 12-16, 412 Samsung / Pixel, 430 Pro Max, 768 tablet, 1366 laptop
const RUNS = [[320, 'en', 'light'], [320, 'ur', 'dark'], [360, 'en', 'light'], [360, 'en', 'dark'], [360, 'ur', 'light'], [375, 'en', 'dark'], [390, 'ur', 'light'],
  [412, 'en', 'light'], [412, 'ur', 'dark'], [430, 'en', 'dark'], [768, 'ur', 'light'], [1366, 'en', 'dark'], [1366, 'ur', 'light']];
for (const [w, lang, theme] of RUNS) {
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
    if (w === 320 || w === 360) await p.screenshot({ path: path.join(SHOTS, `${tag}-sheet-${n}.png`) });
    await p.keyboard.press('Escape');
  }
  await ctx.close();
}
ok(errors.length === 0, 'no JavaScript errors', errors.slice(0, 3).join(' || '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
