// FitNStyle end-to-end QA against a running stack (Docker or otherwise).
//
//   BASE_URL=http://localhost ENV_FILE=.env node tests/e2e/qa.mjs
//
// Needs: a fresh database (it creates its own accounts), Playwright with Chromium
// (npm i -D playwright && npx playwright install chromium), and the .env used by the stack
// (for ANON_KEY, SERVICE_ROLE_KEY and the JazzCash salt used to simulate the gateway).
// Writes tests/e2e/.state.json so persist.mjs can check the same data after a restart.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// Works with a project-local playwright or a globally installed one (NODE_PATH).
const { chromium } = createRequire(import.meta.url)('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = (process.env.BASE_URL || 'http://localhost').replace(/\/$/, '');
const ENV = Object.fromEntries(fs.readFileSync(process.env.ENV_FILE || '.env', 'utf8').split('\n')
  .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const SHOTS = process.env.SHOTS_DIR || path.join(here, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

const PW = 'Darzi-Test-2026';
const stamp = Date.now().toString(36);
const SHOP1 = `Al-Noor Tailors ${stamp}`, SHOP2 = `Bilal Tailors ${stamp}`;
const OWNER = `owner.${stamp}@alnoor.pk`, STAFF = `staff.${stamp}@alnoor.pk`, OTHER = `other.${stamp}@bilal.pk`;

let pass = 0, fail = 0;
const results = [];
const ok = (cond, msg, extra = '') => {
  results.push({ ok: !!cond, msg, extra });
  if (cond) { pass++; console.log('PASS', msg); } else { fail++; console.log('FAIL', msg, extra); }
};
const step = async (name, fn) => {
  try { await fn(); } catch (e) { ok(false, `${name} (threw)`, String(e?.message || e).split('\n')[0]); }
};

/* ---------- REST helpers with the service key (acts like the admin/database) ---------- */
const svc = { apikey: ENV.SERVICE_ROLE_KEY, Authorization: `Bearer ${ENV.SERVICE_ROLE_KEY}`, 'content-type': 'application/json' };
async function rest(method, p, body, headers = svc) {
  const r = await fetch(`${BASE}/rest/v1/${p}`, { method, headers: { ...headers, Prefer: 'return=representation' }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  return { status: r.status, data: t ? JSON.parse(t) : null };
}
async function tokenFor(email) {
  const r = await fetch(`${BASE}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ENV.ANON_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PW }) });
  return (await r.json()).access_token;
}
const asUser = (tok) => ({ apikey: ENV.ANON_KEY, Authorization: `Bearer ${tok}`, 'content-type': 'application/json' });

/* ---------- browser ---------- */
const browser = await chromium.launch();
const consoleErrors = [];
async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true, ...opts });
  if (opts.lang) await ctx.addCookies([{ name: 'fns-lang', value: opts.lang, url: BASE }]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => consoleErrors.push(`${page.url()}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource: the server responded with a status of (400|401|403|404|406)/.test(m.text())) consoleErrors.push(`${page.url()}: ${m.text()}`); });
  return { ctx, page };
}
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
const toastText = async (page) => (await page.locator('.toast').allInnerTexts()).join(' | ');

async function signupAndSetup(page, email, name, shop) {
  await page.goto(`${BASE}/signup`); await page.click('.authtabs [role=tab]:nth-child(2)');
  await page.fill('#s-n', name); await page.fill('#s-e', email); await page.fill('#s-p', PW);
  await page.click('button:has-text("Create account")');
  await page.waitForURL(/\/(setup|app)/, { timeout: 20000 });
  if (shop) {
    await page.waitForURL(/\/setup/);
    await page.fill('#su-n', shop); await page.fill('#su-p', '0300-1112223'); await page.fill('#su-c', 'Lahore');
    await page.click('button:has-text("Create shop")');
  }
  await page.waitForURL(/\/app$/, { timeout: 20000 });
  await page.waitForSelector('.page-head h1');
}

const state = { owner: OWNER, staff: STAFF, other: OTHER, password: PW };

/* ===================================================================== 1. website */
await step('website', async () => {
  const { page, ctx } = await newPage();
  const r = await page.goto(BASE + '/');
  ok(r.status() === 200, 'website home loads');
  ok(await page.locator('.s-hero h1').isVisible(), 'hero headline visible');
  await page.waitForTimeout(7500);
  ok(await page.locator('.live-slip.on').count() === 1, 'live demo animation prints the slip');
  const vid = await page.request.get(BASE + '/media/fitnstyle-demo.mp4');
  ok(vid.status() === 200 && (await vid.body()).length > 500000, 'demo video is served');
  await page.click('.s-head .langswitch button[lang="ur"]');
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => document.documentElement.dir) === 'rtl', 'Urdu switch makes the page right-to-left');
  await shot(page, '01-website-urdu');
  for (const p of ['/privacy', '/terms', '/login', '/signup', '/demo']) ok((await page.request.get(BASE + p)).status() === 200, `page ${p} returns 200`);
  const html = await (await page.request.get(BASE + '/login')).text();
  ok(!html.includes(ENV.SERVICE_ROLE_KEY) && !html.includes(ENV.JWT_SECRET) && !html.includes(ENV.POSTGRES_PASSWORD), 'no server secret appears in page HTML');
  ok(html.includes(ENV.ANON_KEY), 'public anon key is delivered at runtime');
  await ctx.close();
});

/* ===================================================================== 2. owner signs up and works */
const { page: P, ctx: PC } = await newPage();
await step('owner signup', async () => {
  await P.goto(`${BASE}/signup`); await P.click('.authtabs [role=tab]:nth-child(2)');
  await P.fill('#s-n', 'Ali'); await P.fill('#s-e', OWNER); await P.fill('#s-p', 'short');
  await P.click('button:has-text("Create account")');
  ok(await P.locator('.err').isVisible(), 'short password is rejected with a message');
  await signupAndSetup(P, OWNER, 'Ali Raza', SHOP1);
  ok((await P.locator('.page-head h1').innerText()).includes(SHOP1), 'owner lands on dashboard of the new shop');
  ok(await P.locator('.banner.demo').count() === 0, 'real mode (no demo banner)');
});

await step('settings', async () => {
  await P.goto(`${BASE}/app/settings`);
  await P.fill('#s-a', 'Shop 4, Main Bazaar');
  await P.click('.page-head button:has-text("Save")');
  await P.waitForTimeout(700);
  await P.reload(); await P.waitForSelector('html[data-fresh="1"] #s-a');
  ok(await P.inputValue('#s-a') === 'Shop 4, Main Bazaar', 'shop address saved to the database');
  ok(await P.locator('.garm').count() >= 6, 'default garments are present');
});

await step('customer', async () => {
  await P.goto(`${BASE}/app/customers`);
  await P.click('.page-head button:has-text("New customer")');
  await P.fill('#cf-n', 'Kamran Akhtar'); await P.fill('#cf-p', '0300-7788990');
  for (const [k, v] of [['k_len', '41'], ['teera', '18'], ['bazu', '24.5'], ['chest', '43'], ['kamar', '39'], ['gala', '16']]) await P.fill(`#m-sk-${k}`, v);
  await P.click('.sheet-foot button:has-text("Save")');
  await P.waitForTimeout(800);
  await P.keyboard.press('Escape');
  await P.reload(); await P.waitForSelector('.card');
  ok(await P.locator('.card:has-text("Kamran Akhtar")').count() === 1, 'customer saved and visible after reload');
  await P.click('.card:has-text("Kamran Akhtar")');
  ok(await P.inputValue('#m-sk-chest') === '43', 'measurements saved to the database');
  await P.keyboard.press('Escape');
});

await step('karigar', async () => {
  await P.goto(`${BASE}/app/karigar`);
  await P.click('.page-head button:has-text("New karigar")');
  await P.fill('#kf-n', 'Ustad Rafiq'); await P.fill('#kr-sk', '700');
  await P.click('.sheet-foot button:has-text("Save")');
  await P.waitForTimeout(700);
  await P.reload(); await P.waitForSelector('.card');
  ok(await P.locator('.card:has-text("Ustad Rafiq")').count() === 1, 'karigar saved');
});

await step('order', async () => {
  await P.goto(`${BASE}/app`);
  await P.click('.page-head button:has-text("New order")');
  await P.fill('#of-q', 'Kamran');
  await P.click('.custpick button:has-text("Kamran Akhtar")');
  await P.locator('.itemrow input').nth(0).fill('2');
  await P.click('.chip:has-text("Ban collar")');
  await P.click('.chip:has-text("Round cuff")');
  const [chooser] = await Promise.all([P.waitForEvent('filechooser'), P.click('.chip.cam')]);
  await chooser.setFiles(path.join(here, 'fabric.png'));
  await P.waitForSelector('.photo-row img', { timeout: 15000 });
  await P.click('button:has-text("Add another item")');
  await P.locator('.itemrow').nth(1).locator('select').selectOption('wc');
  await P.fill('#of-adv', '2000');
  await P.selectOption('#of-k', { label: 'Ustad Rafiq' });
  await P.click('button:has-text("Book order")');
  await P.waitForSelector('.steps', { timeout: 15000 });
  const kicker = await P.locator('.sheet .kicker').innerText();
  ok(kicker.includes('#1001'), 'first order gets number #1001', kicker);
  ok((await P.locator('.money .ln.big').innerText()).includes('7,100'), 'balance = 2x2800 + 3500 - 2000 advance');
  const img = await P.locator('.design-photo').first().getAttribute('src');
  ok(img && img.includes('/storage/v1/object/public/designs/'), 'design photo stored in storage bucket');
  const ir = await P.request.get(img); ok(ir.status() === 200 && ir.headers()['content-type'].includes('image'), 'design photo is served back');
  state.photo = img;
  await shot(P, '02-order-detail');

  for (const s of ['Cutting', 'Stitching', 'Ready']) { await P.click(`.steps button:has-text("${s}")`); await P.waitForTimeout(500); }
  ok((await P.locator('.steps button.cur').innerText()).trim() === 'Ready', 'status moved to Ready');
  await P.fill('.payadd input', '1000');
  await P.selectOption('.payadd select', 'jazzcash');
  await P.click('button:has-text("Take payment")');
  await P.waitForTimeout(800);
  ok((await P.locator('.money .ln.big').innerText()).includes('6,100'), 'payment reduces the balance');
  ok((await P.locator('.paylist').innerText()).includes('JazzCash'), 'payment method recorded');
  const wa = await P.locator('.sheet-foot a.btn.wa').getAttribute('href');
  ok(wa.startsWith('https://wa.me/923007788990?text=') && decodeURIComponent(wa).includes('#1001') && decodeURIComponent(wa).includes('tayyar'), 'WhatsApp link has the right number and ready message');

  await P.click('.sheet-foot button:has-text("Receipt slip")');
  await P.waitForSelector('.slip .qr');
  const slip = await P.locator('.slip').innerText();
  ok(slip.includes('#1001') && slip.includes('Rs 6,100'), 'receipt slip shows order and balance');
  ok(slip.toLowerCase().includes('karigar copy') && slip.includes('43') && slip.includes('Ustad Rafiq'), 'karigar copy carries measurements and karigar');
  await shot(P, '03-receipt-slip');
  await P.click('.sheet-foot button:has-text("Back")');
  await P.click('.sheet-foot button:has-text("Measurement slip")');
  ok((await P.locator('.slip').innerText()).includes('Measurement slip'), 'measurement slip opens');
  await P.keyboard.press('Escape');

  const tok = await tokenFor(OWNER);
  const o = (await rest('GET', 'orders?select=*&no=eq.1001', null, asUser(tok))).data[0];
  state.shopId = o.shop_id; state.orderId = o.id; state.track = o.track_code;
  ok(o.status === 'ready' && o.ready_at && o.karigar_id, 'database row has status, ready date and karigar');
});

await step('tracking page', async () => {
  const { page, ctx } = await newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${BASE}/t/${state.track}`);
  await page.waitForSelector('.tsteps');
  const t = await page.locator('.auth-in').innerText();
  ok(t.includes('#1001') && t.includes('Kamran') && t.includes('Rs 6,100'), 'public QR tracking page shows status and balance');
  const body = t.replace(SHOP1, ''); // the shop name carries a random stamp that can contain digits
  ok(!t.includes('0300-7788990') && !/\b43\b/.test(body) && !/\b(chest|waist|collar)\b/i.test(body), 'tracking page hides phone and measurements');
  await shot(page, '04-tracking');
  await page.goto(`${BASE}/t/doesnotexist`);
  await page.waitForTimeout(1500);
  ok((await page.locator('.auth-in').innerText()).includes('not found'), 'unknown tracking code shows not found');
  // A slip printed from /demo must also open its tracking page on a live server (same browser).
  await page.goto(`${BASE}/demo`); await page.waitForURL(/\/app$/); await page.waitForSelector('.row');
  const demoCode = await page.evaluate(() => JSON.parse(localStorage.getItem('fns-demo-v1')).orders.find((o) => o.status === 'ready').track_code);
  await page.goto(`${BASE}/t/${demoCode}`); await page.waitForSelector('.tsteps', { timeout: 15000 });
  ok((await page.locator('.auth-in').innerText()).includes('Al-Noor Tailors'), 'demo order QR opens its tracking page on a live server');
  // ...and on the customer's phone, which has never opened the demo: the QR link carries the details.
  await page.goto(`${BASE}/app`); await page.waitForSelector('.row');
  await page.locator('.row').first().click(); await page.waitForSelector('.sheet');
  await page.locator('.sheet button:has-text("Receipt")').first().click(); await page.waitForSelector('.slip .qr');
  const link = await page.locator('.slip .qr').first().getAttribute('data-qr');
  ok(/\/t\/[a-z0-9]+#d=/.test(link || ''), 'demo slip QR carries the order details', link || '');
  const phone = await newPage({ viewport: { width: 390, height: 844 } });
  await phone.page.goto(link); await phone.page.waitForSelector('.tsteps', { timeout: 15000 });
  ok((await phone.page.locator('.auth-in').innerText()).includes('Al-Noor Tailors'), 'demo slip QR opens on another phone');
  await phone.ctx.close();
  await ctx.close();
});

await step('expenses and reports', async () => {
  await P.goto(`${BASE}/app/expenses`);
  await P.selectOption('#ex-c', 'rent'); await P.fill('#ex-a', '25000');
  await P.click('button:has-text("Add expense")');
  await P.waitForTimeout(700); await P.reload(); await P.waitForSelector('html[data-fresh="1"] .page-head');
  ok((await P.locator('.list').innerText()).includes('25,000'), 'expense saved');
  await P.goto(`${BASE}/app/reports`); await P.waitForSelector('html[data-fresh="1"] .netbar');
  const rep = await P.locator('.netbar').innerText();
  ok(rep.includes('3,000') && rep.includes('25,000'), 'report shows money received and expenses', rep.replace(/\s+/g, ' '));
  const barH = await P.locator('.bar .track').first().evaluate((e) => e.getBoundingClientRect().height);
  ok(barH > 4 && barH < 20, 'report bars are drawn at their normal size', String(barH));
  ok(await P.locator('.bar').count() >= 6, 'report lists every garment type');
  await shot(P, '05-reports');
});

await step('export', async () => {
  await P.goto(`${BASE}/app/settings`); await P.waitForSelector('button:has-text("Orders (CSV)")');
  const [d] = await Promise.all([P.waitForEvent('download'), P.click('button:has-text("Orders (CSV)")')]);
  const f = await d.path(); const csv = fs.readFileSync(f, 'utf8');
  ok(csv.includes('1001') && csv.includes('Kamran Akhtar'), 'orders CSV export contains the order');
});

await step('staff invite', async () => {
  await P.goto(`${BASE}/app/settings`);
  await P.fill('#inv-e', STAFF); await P.selectOption('#inv-r', 'staff');
  await P.click('button:has-text("Invite")');
  await P.waitForTimeout(800);
  ok((await P.locator('.panel:has-text("Staff")').innerText()).includes(STAFF), 'invite listed as waiting');
});

/* ===================================================================== 3. staff */
await step('staff account', async () => {
  const { page, ctx } = await newPage();
  await signupAndSetup(page, STAFF, 'Shakeel', null);
  ok((await page.locator('.page-head h1').innerText()).includes(SHOP1), 'staff joins the owner shop through the invite');
  const nav = await page.locator('.side .nav').innerText();
  ok(!nav.includes('Expenses') && !nav.includes('Reports') && !nav.includes('Plan & billing'), 'staff does not see expenses, reports or billing');
  await page.click('.row:has-text("Kamran")');
  ok(await page.locator('.sheet-foot button:has-text("Delete")').count() === 0, 'staff has no delete button');
  await page.keyboard.press('Escape');
  const tok = await tokenFor(STAFF);
  const del = await rest('DELETE', `orders?id=eq.${state.orderId}`, null, asUser(tok));
  ok(Array.isArray(del.data) && del.data.length === 0, 'staff cannot delete orders through the API either');
  const ex = await rest('GET', 'expenses?select=*', null, asUser(tok));
  ok(Array.isArray(ex.data) && ex.data.length === 0, 'staff cannot read expenses through the API');
  await ctx.close();
});

/* ===================================================================== 4. another shop */
await step('tenant isolation', async () => {
  const { page, ctx } = await newPage();
  await signupAndSetup(page, OTHER, 'Bilal', SHOP2);
  await page.goto(`${BASE}/app/customers`); await page.waitForSelector('.page-head');
  ok(await page.locator('.card').count() === 0, 'a second shop starts empty');
  const tok = await tokenFor(OTHER);
  for (const t of ['customers', 'orders', 'payments', 'karigars']) {
    const r = await rest('GET', `${t}?select=id&shop_id=eq.${state.shopId}`, null, asUser(tok));
    ok(Array.isArray(r.data) && r.data.length === 0, `other shop cannot read ${t} of the first shop`);
  }
  const w = await rest('POST', 'customers', { shop_id: state.shopId, name: 'intruder' }, asUser(tok));
  ok(w.status >= 400, 'other shop cannot write into the first shop');
  const up = await fetch(`${BASE}/storage/v1/object/designs/${state.shopId}/x.jpg`, { method: 'POST', headers: { ...asUser(tok), 'content-type': 'image/jpeg' }, body: Buffer.from([0xff, 0xd8, 0xff]) });
  ok(up.status >= 400, 'other shop cannot upload into the first shop photo folder');
  const anon = await rest('GET', 'customers?select=*', null, { apikey: ENV.ANON_KEY, Authorization: `Bearer ${ENV.ANON_KEY}` });
  ok(Array.isArray(anon.data) && anon.data.length === 0, 'anonymous visitor reads no customers');
  const sp = await rest('GET', 'subscription_payments?select=*', null, { apikey: ENV.ANON_KEY, Authorization: `Bearer ${ENV.ANON_KEY}` });
  ok(Array.isArray(sp.data) && sp.data.length === 0, 'anonymous visitor reads no payments');
  const plan = await rest('PATCH', `shops?id=eq.${(await rest('GET', `shops?select=id&name=eq.${encodeURIComponent(SHOP2)}`)).data[0].id}`, { paid_until: '2099-01-01' }, asUser(tok));
  ok(plan.status >= 400, 'a shop owner cannot give himself a free plan', String(plan.status));
  await ctx.close();
});

/* ===================================================================== 5. payments */
const jcHash = (f, salt) => crypto.createHmac('sha256', salt).update(salt + '&' + Object.keys(f).filter((k) => k.startsWith('pp_') && k !== 'pp_SecureHash' && f[k] !== '').sort().map((k) => f[k]).join('&')).digest('hex').toUpperCase();

await step('jazzcash', async () => {
  await P.goto(`${BASE}/app/billing`);
  await P.waitForSelector('.plan');
  let posted = null;
  await P.route('**/sandbox.jazzcash.com.pk/**', async (route) => { posted = route.request().postData(); await route.fulfill({ status: 200, body: 'mock gateway', contentType: 'text/html' }); });
  await P.locator('.plan.hl button:has-text("Pay with JazzCash")').click();
  await P.waitForTimeout(3000);
  ok(!!posted, 'billing page sends the customer to JazzCash');
  const f = Object.fromEntries(new URLSearchParams(posted || ''));
  ok(f.pp_Amount === '49900' && f.pp_SecureHash === jcHash(f, ENV.JAZZCASH_INTEGRITY_SALT), 'JazzCash request has amount in paisa and a valid secure hash');
  const ret = { ...f, pp_ResponseCode: '000', pp_ResponseMessage: 'Success', pp_RetreivalReferenceNo: '123' };
  delete ret.pp_Password; delete ret.pp_SecureHash; ret.pp_SecureHash = jcHash(ret, ENV.JAZZCASH_INTEGRITY_SALT);

  const bad = { ...ret, pp_SecureHash: 'ABC' };
  let r = await fetch(`${BASE}/api/pay/jazzcash/return`, { method: 'POST', body: new URLSearchParams(bad), redirect: 'manual' });
  ok((r.headers.get('location') || '').includes('pay=failed'), 'forged JazzCash callback is rejected');
  const cheap = { ...ret, pp_Amount: '100' }; cheap.pp_SecureHash = jcHash(cheap, ENV.JAZZCASH_INTEGRITY_SALT);
  r = await fetch(`${BASE}/api/pay/jazzcash/return`, { method: 'POST', body: new URLSearchParams(cheap), redirect: 'manual' });
  ok((r.headers.get('location') || '').includes('pay=failed'), 'JazzCash callback with the wrong amount is rejected');

  // A failed attempt marks that payment failed, so start a fresh one for the success path.
  posted = null;
  await P.goto(`${BASE}/app/billing`); await P.waitForSelector('.plan');
  await P.locator('.plan.hl button:has-text("Pay with JazzCash")').click();
  await P.waitForTimeout(3000);
  const g = Object.fromEntries(new URLSearchParams(posted || ''));
  const good = { ...g, pp_ResponseCode: '000', pp_ResponseMessage: 'Success' }; delete good.pp_Password; delete good.pp_SecureHash;
  good.pp_SecureHash = jcHash(good, ENV.JAZZCASH_INTEGRITY_SALT);
  r = await fetch(`${BASE}/api/pay/jazzcash/return`, { method: 'POST', body: new URLSearchParams(good), redirect: 'manual' });
  ok((r.headers.get('location') || '').includes('pay=ok'), 'genuine JazzCash callback activates the plan');
  r = await fetch(`${BASE}/api/pay/jazzcash/return`, { method: 'POST', body: new URLSearchParams(good), redirect: 'manual' });
  const shop = (await rest('GET', `shops?select=plan,paid_until&id=eq.${state.shopId}`)).data[0];
  const days = (new Date(shop.paid_until) - Date.now()) / 86400000;
  ok(shop.plan === 'basic' && days > 29 && days < 31, 'plan is Basic (Rs 499) for 30 days, and a repeated callback does not add more', `${shop.plan} ${days.toFixed(1)}`);
  await P.unroute('**/sandbox.jazzcash.com.pk/**');
  await P.goto(`${BASE}/app/billing?pay=ok`); await P.waitForSelector('html[data-fresh="1"] .banner.ok');
  ok((await P.locator('.page-head .sub').innerText()).includes('Active until'), 'billing page shows the paid plan');
  ok((await P.locator('.list').innerText()).includes('paid'), 'payment history lists the paid payment');
  await shot(P, '06-billing-paid');
});

await step('easypaisa', async () => {
  let posted = null;
  await P.route('**/easypay/Index.jsf', async (route) => { posted = route.request().postData(); await route.fulfill({ status: 200, body: 'mock', contentType: 'text/html' }); });
  await P.goto(`${BASE}/app/billing`); await P.waitForSelector('.plan');
  await P.locator('.plan:has(h3:text-is("Unlimited")) button:has-text("Pay with Easypaisa")').click();
  await P.waitForTimeout(3000);
  const f = Object.fromEntries(new URLSearchParams(posted || ''));
  ok(f.amount === '999.0' && !!f.merchantHashedReq && f.postBackURL.endsWith('/api/pay/easypaisa/return'), 'Easypaisa request has amount, hash and return address');
  if (ENV.EASYPAISA_HASH_KEY) {
    const d = crypto.createDecipheriv('aes-128-ecb', Buffer.from(ENV.EASYPAISA_HASH_KEY), null);
    const plain = Buffer.concat([d.update(Buffer.from(f.merchantHashedReq, 'base64')), d.final()]).toString();
    ok(plain.startsWith('amount=999.0&autoRedirect=1') && plain.includes(`orderRefNum=${f.orderRefNum}`), 'Easypaisa hash decrypts to the sorted request');
  }
  state.epRef = f.orderRefNum;
  const r = await fetch(`${BASE}/api/pay/easypaisa/return`, { method: 'POST', body: new URLSearchParams({ auth_token: 'tok123' }) });
  const html = await r.text();
  ok(html.includes('Confirm.jsf') && html.includes('tok123') && html.includes('/api/pay/easypaisa/confirm'), 'Easypaisa step 2 forwards the token to Confirm');
  // Step 3 asks Easypaisa's inquiry API; QA_MOCK_EASYPAISA=1 means a mock answers PAID.
  if (process.env.QA_MOCK_EASYPAISA) {
    const c = await fetch(`${BASE}/api/pay/easypaisa/confirm?status=0000&orderRefNumber=${f.orderRefNum}`, { redirect: 'manual' });
    ok((c.headers.get('location') || '').includes('pay=ok'), 'Easypaisa payment confirmed through the inquiry API');
    const sp = (await rest('GET', `subscription_payments?select=status&txn_ref=eq.${f.orderRefNum}`)).data[0];
    ok(sp.status === 'paid', 'Easypaisa payment row marked paid');
    const fake = await fetch(`${BASE}/api/pay/easypaisa/confirm?status=0000&orderRefNumber=NOPE`, { redirect: 'manual' });
    ok((fake.headers.get('location') || '').includes('pay=failed'), 'Easypaisa confirm for an unknown order is rejected');
  }
  await P.unroute('**/easypay/Index.jsf');
});

/* ===================================================================== 6. admin */
await step('admin', async () => {
  const me = (await rest('PATCH', `profiles?email=eq.${encodeURIComponent(OWNER)}`, { is_admin: true })).data;
  ok(me?.length === 1, 'admin flag can be set for the owner');
  await P.goto(`${BASE}/admin`); await P.waitForSelector('.astats .stat');
  ok((await P.locator('.astats').innerText()).includes('Paying now'), 'owner console opens on the overview');
  await P.click('.atabs button:has-text("Shops")'); await P.waitForSelector('.atable');
  const t = await P.locator('.atable').innerText();
  ok(t.includes(SHOP1) && t.includes(SHOP2), 'admin sees every shop');
  // One shop in full: customers with measurements, orders with balances, members.
  await P.locator(`tr:has-text("${SHOP1}") button:has-text("Open")`).click();
  await P.waitForSelector('.sheet .astats');
  await P.click('.sheet .tabs button:has-text("Customers")');
  await P.locator('.sheet tr:has-text("Kamran Akhtar") button:has-text("Measurements")').click();
  ok((await P.locator('.sheet .ameas').first().innerText()).includes('43'), 'admin sees a customer and their measurements');
  await P.click('.sheet .tabs button:has-text("Orders")');
  ok((await P.locator('.sheet .atable').innerText()).includes('Kamran Akhtar'), 'admin sees the shop orders');
  await P.click('.sheet .tabs button:has-text("Members")');
  const mtxt = await P.locator('.sheet .atable').innerText();
  ok(mtxt.includes(OWNER) && mtxt.includes(STAFF), 'admin sees the shop members');
  await P.click('.sheet .tabs button:has-text("Details")');
  await P.fill('#es-no', 'Called the owner, happy with the app'); await P.click('.sheet button:has-text("Save changes")');
  await P.waitForSelector('.sheet .banner.ok');
  ok(true, 'admin saves private notes on a shop');
  await P.click('.sheet .x');
  await P.locator(`tr:has-text("${SHOP2}") button:has-text("Manage")`).click();
  await P.selectOption('.sheet select', 'starter'); await P.fill('.sheet input >> nth=0', '30'); await P.fill('.sheet input >> nth=1', '999');
  await P.click('.sheet-foot button:has-text("Save")');
  await P.waitForTimeout(1200);
  ok((await P.locator(`tr:has-text("${SHOP2}")`).innerText()).includes('Paid'), 'admin activates a shop by hand');
  await shot(P, '07-admin');
  // Users: every account with its shops; block and unblock.
  await P.click('.atabs button:has-text("Users")'); await P.waitForSelector('.atable');
  const urow = P.locator(`tr:has-text("${STAFF}")`);
  ok((await urow.innerText()).includes(SHOP1), 'admin sees every user with their shop and role');
  await urow.locator('button:has-text("Block")').click(); await P.waitForSelector('.banner.ok');
  const blocked = await fetch(`${BASE}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ENV.ANON_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email: STAFF, password: PW }) });
  ok(blocked.status >= 400, 'a blocked user cannot sign in');
  await P.locator(`tr:has-text("${STAFF}") button:has-text("Unblock")`).click(); await P.waitForTimeout(800);
  ok(!!(await tokenFor(STAFF)), 'an unblocked user can sign in again');
  // Settings: a new price shows on the website at once; then put it back.
  await P.click('.atabs button:has-text("Settings")'); await P.waitForSelector('[aria-label="Basic monthly price"]');
  await P.fill('[aria-label="Basic monthly price"]', '2222'); await P.click('button:has-text("Save settings")'); await P.waitForSelector('.banner.ok');
  const pub = await (await fetch(`${BASE}/rest/v1/rpc/get_platform_settings`, { method: 'POST', headers: { apikey: ENV.ANON_KEY, 'content-type': 'application/json' }, body: '{}' })).json();
  ok(pub.plans.basic.monthly === 2222, 'owner changes a plan price in Settings');
  ok(pub.plans.basic.yearly === 22220, 'yearly price is worked out by itself (10 months)', String(pub.plans.basic.yearly));
  const site = await newPage(); await site.page.goto(`${BASE}/#pricing`); await site.page.waitForSelector('.plan.hl');
  const shown = await site.page.waitForFunction(() => document.querySelector('.plan.hl')?.textContent?.includes('2,222'), null, { timeout: 10000 }).then(() => true, () => false);
  if (!shown) console.log('   pro card shows:', (await site.page.locator('.plan.hl').innerText()).replace(/\n/g, ' | '));
  ok(shown, 'the website shows the new price');
  await site.ctx.close();
  await P.fill('[aria-label="Basic monthly price"]', '499'); await P.click('button:has-text("Save settings")'); await P.waitForTimeout(800);
  // Payments and the activity log.
  await P.click('.atabs button:has-text("Payments")'); await P.waitForSelector('.atable');
  ok((await P.locator('.atable').innerText()).includes(SHOP2), 'admin sees every subscription payment');
  await P.click('.atabs button:has-text("Activity log")'); await P.waitForSelector('.atable');
  const act = await P.locator('.atable').innerText();
  ok(act.includes('Opened shop') && act.includes('Saved settings') && act.includes('Changed user'), 'every admin action is in the activity log');
  // Opening /admin while signed out shows a sign-in form, not a "not an admin" error.
  const fresh = await newPage();
  await fresh.page.goto(`${BASE}/admin`); await fresh.page.waitForSelector('.admin-login');
  ok(!(await fresh.page.locator('.banner.bad').count()), 'signed-out /admin shows the admin sign-in form');
  await fresh.page.fill('#a-e', OWNER); await fresh.page.fill('#a-p', PW); await fresh.page.click('.admin-login button');
  await fresh.page.waitForSelector('.astats .stat');
  ok((await fresh.page.locator('.admin-who').innerText()).includes(OWNER), 'admin signs in on /admin and sees the console');
  await fresh.ctx.close();
});

/* ===================================================================== 7. read-only after expiry */
await step('expiry', async () => {
  const bilal = (await rest('GET', `shops?select=id&name=eq.${encodeURIComponent(SHOP2)}`)).data[0].id;
  await rest('PATCH', `shops?id=eq.${bilal}`, { trial_ends_at: '2020-01-01T00:00:00Z', paid_until: null });
  // With the free plan on, an ended trial drops to the free plan instead of read-only.
  const ps0 = (await rest('GET', 'platform_settings?id=eq.1&select=data')).data[0].data;
  {
    const { page, ctx } = await newPage();
    await page.goto(`${BASE}/login`); await page.click('.authtabs [role=tab]:nth-child(2)'); await page.fill('#l-e', OTHER); await page.fill('#l-p', PW);
    await page.click('button:has-text("Log in")'); await page.waitForURL(/\/app$/); await page.waitForSelector('html[data-fresh="1"] .page-head');
    ok((await page.locator('.banner.notice').allInnerTexts()).join(' ').includes('Free plan'), 'ended trial moves to the free plan banner');
    const tokF = await tokenFor(OTHER);
    const wf = await rest('POST', 'customers', { shop_id: bilal, name: 'free plan write' }, asUser(tokF));
    ok(wf.status < 300, 'free plan shop can still add a customer', wf.status);
    await ctx.close();
  }
  await rest('PATCH', 'platform_settings?id=eq.1', { data: { ...ps0, free_plan: { on: false } } });
  const { page, ctx } = await newPage();
  await page.goto(`${BASE}/login`); await page.click('.authtabs [role=tab]:nth-child(2)'); await page.fill('#l-e', OTHER); await page.fill('#l-p', PW);
  await page.click('button:has-text("Log in")'); await page.waitForURL(/\/app$/); await page.waitForSelector('.page-head');
  ok(await page.locator('.banner.bad').isVisible(), 'expired shop sees the renew banner');
  await page.click('.page-head button:has-text("New customer")');
  await page.fill('#cf-n', 'Should Fail');
  await page.click('.sheet-foot button:has-text("Save")');
  await page.waitForTimeout(800);
  ok((await toastText(page)).includes('plan has ended'), 'expired shop cannot add data', await toastText(page));
  const tok = await tokenFor(OTHER);
  const w = await rest('POST', 'customers', { shop_id: bilal, name: 'api write' }, asUser(tok));
  ok(w.status >= 400, 'database also blocks writes for an expired shop');
  await rest('PATCH', 'platform_settings?id=eq.1', { data: ps0 });
  await ctx.close();
});

/* ===================================================================== 8. login errors, Urdu, mobile */
await step('login and language', async () => {
  const { page, ctx } = await newPage({ lang: 'ur' });
  await page.goto(`${BASE}/login`); await page.click('.authtabs [role=tab]:nth-child(2)');
  await page.fill('#l-e', OWNER); await page.fill('#l-p', 'wrong-password');
  await page.click('form button');
  await page.waitForSelector('.err');
  ok((await page.locator('.err').innerText()).length > 3, 'wrong password shows an error (in Urdu)');
  await page.fill('#l-p', PW); await page.click('form button');
  await page.waitForURL(/\/app$/); await page.waitForSelector('.page-head');
  ok(await page.evaluate(() => document.documentElement.dir) === 'rtl', 'app opens right-to-left in Urdu');
  ok((await page.locator('.side .nav').innerText()).includes('آرڈرز'), 'navigation is in Urdu');
  await shot(page, '08-app-urdu');
  await ctx.close();
  const m = await newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await m.page.goto(`${BASE}/login`); await m.page.click('.authtabs [role=tab]:nth-child(2)'); await m.page.fill('#l-e', OWNER); await m.page.fill('#l-p', PW);
  await m.page.click('form button'); await m.page.waitForURL(/\/app$/); await m.page.waitForSelector('.bottomnav');
  ok(await m.page.locator('.bottomnav').isVisible(), 'phone layout shows the bottom navigation');
  const overflow = await m.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  ok(!overflow, 'no sideways scrolling on a phone');
  await m.page.click('.row >> nth=0'); await m.page.waitForSelector('.sheet');
  await shot(m.page, '09-phone-order');
  await m.ctx.close();
});

/* ===================================================================== 9. sessions */
await step('logout', async () => {
  await P.goto(`${BASE}/app/settings`); await P.waitForSelector('.side-logout');
  await P.click('.side-logout'); await P.waitForURL(BASE + '/');
  await P.goto(`${BASE}/app`); await P.waitForURL(/\/login/, { timeout: 15000 });
  ok(true, 'after logout the app sends you to login');
});

ok(consoleErrors.length === 0, 'no JavaScript errors in the browser', consoleErrors.slice(0, 5).join(' || '));
await browser.close();
fs.writeFileSync(path.join(here, '.state.json'), JSON.stringify(state, null, 1));
fs.writeFileSync(path.join(here, 'qa-results.json'), JSON.stringify({ base: BASE, pass, fail, results }, null, 1));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
