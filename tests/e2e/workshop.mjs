// QA for the workshop update (family, history, rush, dashboard, cash drawer, wages, slips, backup, import,
// stock and sales, branches, karigar login, mobile + PIN, offline, free plan).
//
//   BASE_URL=http://localhost ENV_FILE=.env node tests/e2e/workshop.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = (process.env.BASE_URL || 'http://localhost').replace(/\/$/, '');
const ENV = Object.fromEntries(fs.readFileSync(process.env.ENV_FILE || '.env', 'utf8').split('\n')
  .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const SHOTS = process.env.SHOTS_DIR || path.join(here, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

const PW = 'Darzi-Test-2026';
const stamp = Date.now().toString(36);
const SHOP = `Royal Stitch ${stamp}`, SHOP_B = `Royal Stitch DHA ${stamp}`;
const OWNER = `ws.${stamp}@royal.pk`, KAR = `kar.${stamp}@royal.pk`;
const PHONE = '03' + String(Date.now()).slice(-9);

let pass = 0, fail = 0;
const results = [];
const ok = (c, msg, extra = '') => { results.push({ ok: !!c, msg, extra }); if (c) { pass++; console.log('PASS', msg); } else { fail++; console.log('FAIL', msg, extra); } };
const step = async (name, fn) => { try { await fn(); } catch (e) { ok(false, `${name} (threw)`, String(e?.message || e).split('\n')[0]); } };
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

const browser = await chromium.launch();
const errors = [];
async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true, ...opts });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/favicon|Failed to load resource|net::ERR_INTERNET_DISCONNECTED|Failed to fetch/.test(m.text())) errors.push(`${page.url()}: ${m.text()}`);
  });
  return { ctx, page };
}
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
const toast = async (page) => (await page.locator('.toast').allInnerTexts()).join(' | ');
const emailTab = (page) => page.click('.authtabs [role=tab]:nth-child(2)');
let shopId = '';

const { page: P, ctx: PC } = await newPage();

await step('owner signup', async () => {
  await P.goto(`${BASE}/signup`); await emailTab(P);
  await P.fill('#s-n', 'Waqas'); await P.fill('#s-e', OWNER); await P.fill('#s-p', PW);
  await P.click('button:has-text("Create account")');
  await P.waitForURL(/\/setup/);
  await P.fill('#su-n', SHOP); await P.fill('#su-p', '0300-1112223'); await P.fill('#su-c', 'Lahore');
  await P.click('button:has-text("Create shop")');
  await P.waitForURL(/\/app$/); await P.waitForSelector('.stats.six');
  shopId = (await rest('GET', `shops?select=id&name=eq.${encodeURIComponent(SHOP)}`)).data[0].id;
  ok(!!shopId, 'shop created');
  ok(await P.locator('.stages .stage').count() >= 6, 'dashboard shows clickable stage counters');
});

await step('settings: unit, 58mm, barcode', async () => {
  await P.goto(`${BASE}/app/settings`);
  await P.selectOption('#s-ss', '58');
  await P.click('.setrow .seg button:has-text("cm")');
  await P.click('.page-head button:has-text("Save")'); await P.waitForTimeout(800);
  const s = (await rest('GET', `shops?select=settings&id=eq.${shopId}`)).data[0].settings;
  ok(s.slipSize === '58' && s.unit === 'cm', 'slip size and unit saved', JSON.stringify({ a: s.slipSize, b: s.unit }));
  ok(s.garments.some((g) => g.key === 'suit') && s.garments.find((g) => g.key === 'sk').fields.some((f) => f.key === 'asan'), 'new garment and extra measurement points present');
});

await step('family and measurement history', async () => {
  await P.goto(`${BASE}/app/customers`);
  await P.click('.page-head button:has-text("New customer")');
  await P.fill('#cf-n', 'Naveed Anjum'); await P.fill('#cf-p', '0321-4455667'); await P.fill('#cf-e', 'naveed@example.com');
  // Unit is cm now: 101.6 cm = 40 in
  await P.fill('#m-sk-k_len', '101.6'); await P.fill('#m-sk-chest', '106.7');
  await P.click('.sheet-foot button:has-text("Save")'); await P.waitForTimeout(900);
  await P.click('.famlink, .family button.add');
  await P.fill('#fm-n', 'Hassan'); await P.selectOption('#fm-r', 'son');
  await P.click('.famadd button:has-text("Add")');
  await P.fill('#m-sk-k_len', '81.3');
  await P.click('.sheet-foot button:has-text("Save")'); await P.waitForTimeout(900);
  let c = (await rest('GET', `customers?select=*&shop_id=eq.${shopId}&name=eq.Naveed%20Anjum`)).data[0];
  ok(c.measurements.sk.k_len === '40' && c.email === 'naveed@example.com', 'cm input saved in inches, email saved', c.measurements.sk.k_len);
  ok(c.family.length === 1 && c.family[0].name === 'Hassan' && c.family[0].measurements.sk.k_len === '32.01', 'family member with own measurements', JSON.stringify(c.family[0]?.measurements));
  // change a size -> old one goes to history
  await P.click('.family button:has-text("Naveed")');
  await P.fill('#m-sk-k_len', '104');
  await P.click('.sheet-foot button:has-text("Save")'); await P.waitForTimeout(900);
  c = (await rest('GET', `customers?select=*&id=eq.${c.id}`)).data[0];
  ok(c.measure_log.length === 1 && c.measure_log[0].values.k_len === '40' && c.family.length === 1, 'old measurement kept in history (family still there)', JSON.stringify({ log: c.measure_log.length, fam: c.family.length, t: await toast(P) }));
  await P.click('.mhist .linkbtn');
  ok(await P.locator('.mhist .hrow').count() === 1, 'history shows in the customer form');
  await shot(P, 'w01-family-history');
  await P.keyboard.press('Escape');
  await P.fill('.toolbar input', '4455');
  ok(await P.locator('.card:has-text("Naveed Anjum")').count() === 1, 'search by part of the phone number');
  await P.fill('.toolbar input', '0321445');
  ok(await P.locator('.card:has-text("Naveed Anjum")').count() === 1, 'search by number prefix');
});

let orderNo = 0;
await step('rush order for a family member', async () => {
  await P.goto(`${BASE}/app/karigar`);
  await P.click('.page-head button:has-text("New karigar")');
  await P.fill('#kf-n', 'Ustad Jamil'); await P.fill('#kr-sk', '600');
  await P.click('.sheet-foot button:has-text("Save")'); await P.waitForTimeout(700);
  await P.goto(`${BASE}/app`);
  await P.click('.page-head button:has-text("New order")');
  await P.fill('#of-q', '0321');
  await P.click('.custpick button:has-text("Naveed Anjum")');
  await P.locator('.itemrow select').nth(1).selectOption({ label: 'Hassan (Son)' });
  await P.click('.presets button:has-text("+3")');
  await P.check('.rushcheck input');
  await P.fill('#of-adv', '1000');
  await P.selectOption('#of-m', 'easypaisa');
  await P.selectOption('#of-k', { label: 'Ustad Jamil' });
  await P.click('button:has-text("Book order")');
  await P.waitForSelector('.steps');
  ok(await P.locator('.sheet .pill.rush').count() === 1, 'rush badge on the order');
  ok((await P.locator('.dgrid .section-label').allInnerTexts()).join(' ').includes('Hassan'), 'measurements shown for the family member');
  const o = (await rest('GET', `orders?select=*&shop_id=eq.${shopId}`)).data[0];
  orderNo = o.no;
  const dd = Math.round((new Date(o.delivery_date) - new Date(o.booking_date)) / 864e5);
  ok(o.urgent === true && o.items[0].member && dd === 3, 'order saved as rush, for the member, delivery +3 days', JSON.stringify({ u: o.urgent, dd }));
  await P.click('.sheet-foot button:has-text("Receipt slip")');
  await P.waitForSelector('.slip.w58');
  ok(await P.locator('.slip.w58').count() === 1, '58 mm slip layout');
  ok(await P.locator(`.slip img.barcode[data-barcode="${orderNo}"]`).count() >= 1, 'barcode with the order number on the slip');
  ok((await P.locator('.slip').innerText()).toUpperCase().includes('RUSH'), 'rush mark on the slip');
  await shot(P, 'w02-slip-58-barcode');
  await P.click('.sheet-foot button:has-text("Back")');
  await P.click('.sheet-foot button:has-text("A4 invoice")');
  await P.waitForSelector('.invoice');
  ok((await P.locator('.invoice').innerText()).includes(`#${orderNo}`), 'A4 invoice opens');
  await shot(P, 'w03-invoice-a4');
  await P.keyboard.press('Escape');
});

await step('dashboard and cash drawer', async () => {
  await P.goto(`${BASE}/app`); await P.waitForSelector('.stats.six');
  const st = await P.locator('.stats.six').innerText();
  ok(st.includes('1,000') && /advance\s+Rs\s*1,000/i.test(st), 'collected today shows the advance', st.replace(/\n/g, ' '));
  await shot(P, 'w04-dashboard');
  await P.click('.stage.rush'); await P.waitForURL(/f=rush/);
  ok(await P.locator('.list .row').count() === 1, 'rush counter opens rush orders');
  await P.goto(`${BASE}/app/reports`); await P.waitForSelector('#drawer');
  ok((await P.locator('.dm.m-easypaisa').innerText()).includes('1,000'), 'cash drawer splits by method (Easypaisa)');
  await P.click('#drawer .tabs button:has-text("Dates")');
  ok(await P.locator('#drawer input[type=date]').count() === 2, 'custom date range');
  await P.locator('#drawer').screenshot({ path: path.join(SHOTS, 'w05-cash-drawer.png') });
});

await step('karigar wages', async () => {
  await P.goto(`${BASE}/app/karigar`);
  await P.click('.card:has-text("Ustad Jamil")');
  await P.selectOption('#kf-s', 'cutting');
  await P.click('.money button:has-text("Give advance")');
  await P.fill('.money .payadd input >> nth=0', '1500');
  await P.click('.money .payadd button');
  await P.waitForTimeout(800);
  ok(/Advance still to work off\s+Rs 1,500/.test(await P.locator('.money .ln.big').innerText()), 'advance shows as still to work off', await P.locator('.money .ln.big').innerText());
  await P.click('.sheet-foot button:has-text("Save")'); await P.waitForTimeout(700);
  const k = (await rest('GET', `karigars?select=*&shop_id=eq.${shopId}`)).data[0];
  const l = (await rest('GET', `karigar_ledger?select=*&shop_id=eq.${shopId}`)).data;
  ok(k.skill === 'cutting' && l.length === 1 && Number(l[0].amount) === 1500, 'skill and advance saved');
  ok(await P.locator('#jobsheet .dtable tbody tr').count() >= 1, 'job sheet lists karigar');
  await P.locator('#jobsheet').screenshot({ path: path.join(SHOTS, 'w06-job-sheet.png') });
});

await step('stock and counter sale', async () => {
  await P.goto(`${BASE}/app/stock`);
  await P.click('.page-head button:has-text("New item")');
  await P.fill('#it-n', 'Wash and wear white'); await P.fill('#it-p', '650'); await P.fill('#it-co', '420'); await P.fill('#it-l', '5'); await P.fill('#it-q', '20');
  await P.click('.sheet-foot button:has-text("Save")'); await P.waitForTimeout(800);
  await P.click('.page-head button:has-text("New sale")');
  await P.selectOption('#sl-p', { index: 1 });
  await P.locator('.saleline input').first().fill('4.5');
  await P.click('.sheet-foot button:has-text("Save sale")');
  await P.waitForSelector('.slip:has-text("Receipt")');
  ok((await P.locator('.slip').innerText()).includes('2,925'), 'sale receipt total 4.5 m x 650');
  await shot(P, 'w07-sale-receipt');
  await P.click('.sheet-foot button:has-text("Close")');
  const it = (await rest('GET', `inventory_items?select=qty&shop_id=eq.${shopId}`)).data[0];
  ok(Number(it.qty) === 15.5, 'stock reduced by the sale', it.qty);
  await shot(P, 'w08-stock');
});

await step('backup and import', async () => {
  await P.goto(`${BASE}/app/settings`); await P.waitForSelector('html[data-fresh="1"] #backup');
  const [dl] = await Promise.all([P.waitForEvent('download'), P.click('#backup button:has-text("Download backup")')]);
  const b = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  ok(b.app === 'fitnstyle' && b.customers.length === 1 && b.sales.length === 1 && b.karigar_ledger.length === 1, 'backup has customers, sales and karigar ledger');
  const csv = path.join(SHOTS, 'import.csv');
  fs.writeFileSync(csv, 'Name,Mobile,Address\nAsif Iqbal,0300-1010101,Gulberg\n"Raza, Sr",0300-2020202,\nDup Naveed,0321-4455667,\n');
  const [ch] = await Promise.all([P.waitForEvent('filechooser'), P.click('#import button:has-text("Choose file")')]);
  await ch.setFiles(csv);
  await P.waitForSelector('.sheet:has-text("Import 2 customers")');
  ok((await P.locator('.sheet').innerText()).includes('1 already'), 'import skips a number already in the list');
  await P.click('.sheet-foot button:has-text("Import 2 customers")'); await P.waitForTimeout(1200);
  const n = (await rest('GET', `customers?select=id&shop_id=eq.${shopId}`)).data.length;
  ok(n === 3, 'two customers imported', n);
  // restore (merge) the backup we downloaded: nothing should duplicate
  const [ch2] = await Promise.all([P.waitForEvent('filechooser'), P.click('#backup button:has-text("Restore from file")')]);
  await ch2.setFiles(await dl.path());
  await P.fill('#rs-t', 'RESTORE');
  await P.click('.sheet-foot button:has-text("Restore from file")'); await P.waitForTimeout(1500);
  const after = (await rest('GET', `customers?select=id&shop_id=eq.${shopId}`)).data.length;
  const orders = (await rest('GET', `orders?select=no&shop_id=eq.${shopId}`)).data;
  ok(after === 3 && orders.length === 1 && orders[0].no === orderNo, 'restore (merge) keeps data without duplicates', `${after} ${orders.length}`);
});

await step('branches', async () => {
  await P.goto(`${BASE}/setup?branch=1`);
  await P.fill('#su-n', SHOP_B); await P.fill('#su-p', '0300-3334445'); await P.fill('#su-c', 'Lahore');
  await P.click('button:has-text("Create shop")');
  await P.waitForURL(/\/app$/); await P.waitForSelector('.page-head h1');
  await P.goto(`${BASE}/app/branches`); await P.waitForSelector('.card.branch');
  ok(await P.locator('.card.branch').count() === 2, 'both branches listed');
  ok((await P.locator('.stats').innerText()).includes('All branches'), 'totals for all branches');
  await shot(P, 'w09-branches');
  await Promise.all([P.waitForEvent('load'), P.click(`.card.branch:has-text("${SHOP}") button:has-text("Open")`)]);
  await P.goto(`${BASE}/app`); await P.waitForSelector('.stats.six');
  const h = await P.locator('.page-head h1').innerText();
  ok(h.includes(SHOP) && !h.includes('DHA'), 'switching back to the first branch', h);
});

await step('karigar login', async () => {
  await P.goto(`${BASE}/app/karigar`);
  await P.click('.card:has-text("Ustad Jamil")');
  await P.fill('.karlogin input', KAR);
  await P.click('.karlogin button'); await P.waitForTimeout(800);
  await P.keyboard.press('Escape');
  const { page: K, ctx: KC } = await newPage();
  await K.goto(`${BASE}/signup`); await emailTab(K);
  await K.fill('#s-n', 'Jamil'); await K.fill('#s-e', KAR); await K.fill('#s-p', PW);
  await K.click('button:has-text("Create account")');
  await K.waitForURL(/\/app\/my-work/, { timeout: 25000 });
  await K.waitForSelector('.row.work');
  ok(await K.locator('.row.work').count() === 1, 'karigar sees the one order given to them');
  ok(!(await K.locator('.side .nav').innerText()).includes('Customers'), 'karigar menu has no customers, reports or billing');
  await shot(K, 'w10-karigar-my-work');
  await K.click('.row.work .btn.primary'); await K.waitForTimeout(800);
  const o = (await rest('GET', `orders?select=status&shop_id=eq.${shopId}`)).data[0];
  ok(o.status === 'cutting', 'karigar moves the order to the next stage', o.status);
  const tok = await tokenFor(KAR);
  ok((await rest('GET', `payments?select=id&shop_id=eq.${shopId}`, null, asUser(tok))).data.length === 0, 'karigar cannot read payments');
  const d = await rest('PATCH', `orders?shop_id=eq.${shopId}`, { status: 'delivered' }, asUser(tok));
  ok(d.status >= 400 || !(d.data || []).length, 'karigar cannot mark delivered');
  await KC.close();
});

await step('mobile + PIN login', async () => {
  const { page: M, ctx: MC } = await newPage();
  await M.goto(`${BASE}/signup`);
  ok(await M.locator('#ph-p').isVisible(), 'mobile + PIN is the first sign-up option');
  await M.fill('#ph-n', 'Pin User'); await M.fill('#ph-p', PHONE); await M.fill('#ph-pin', '482916');
  await M.click('form button'); await M.waitForURL(/\/setup/, { timeout: 20000 });
  ok(true, 'PIN sign-up reaches shop setup');
  await M.fill('#su-n', `Pin Tailors ${stamp}`); await M.fill('#su-p', PHONE); await M.fill('#su-c', 'Karachi');
  await M.click('button:has-text("Create shop")'); await M.waitForURL(/\/app$/);
  await MC.clearCookies(); await M.evaluate(() => localStorage.clear());
  await M.goto(`${BASE}/login`);
  await M.fill('#ph-p', PHONE); await M.fill('#ph-pin', '482916'); await M.click('form button');
  await M.waitForURL(/\/app$/, { timeout: 20000 });
  ok(true, 'PIN login works');
  const direct = await fetch(`${BASE}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ENV.ANON_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email: `${PHONE}@phone.fitnstyle.fit`, password: '482916' }) });
  ok(direct.status === 400, 'the PIN alone does not open the account through the auth service');
  let last = 0;
  for (let i = 0; i < 6; i++) {
    const r = await fetch(`${BASE}/api/phone-login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phone: PHONE, pin: '000000' }) });
    last = r.status;
  }
  ok(last === 429, 'too many wrong PINs lock the number', last);
  const good = await fetch(`${BASE}/api/phone-login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phone: PHONE, pin: '482916' }) });
  ok(good.status === 429, 'even the right PIN waits until the lock ends', good.status);
  await MC.close();
});

await step('offline', async () => {
  await P.goto(`${BASE}/app`); await P.waitForSelector('.stats.six'); await P.waitForTimeout(1500);
  await PC.setOffline(true);
  await P.evaluate(() => window.dispatchEvent(new Event('offline')));
  await P.waitForSelector('.banner.offline');
  ok(true, 'offline banner shows');
  await P.click('.page-head button:has-text("New order")');
  await P.fill('#of-q', 'Asif');
  await P.click('.custpick button:has-text("Asif Iqbal")');
  await P.fill('#of-adv', '500');
  await P.click('button:has-text("Book order")');
  await P.waitForTimeout(800);
  ok((await toast(P)).includes('Saved on this device'), 'order saved offline', await toast(P));
  ok((await P.locator('.banner.offline').innerText()).includes('1 changes waiting'), 'pending count shown');
  await shot(P, 'w11-offline');
  await P.keyboard.press('Escape');
  // reload while offline: the app still opens from this device
  await P.reload().catch(() => {});
  await P.waitForSelector('.page-head h1', { timeout: 15000 });
  ok(await P.locator('.banner.offline').isVisible(), 'app opens offline after a reload');
  await PC.setOffline(false);
  await P.evaluate(() => window.dispatchEvent(new Event('online')));
  await P.waitForTimeout(3000);
  const os = (await rest('GET', `orders?select=no,customer_id&shop_id=eq.${shopId}&order=no`)).data;
  ok(os.length === 2 && os[1].no === orderNo + 1, 'offline order reached the server with the next number', JSON.stringify(os.map((x) => x.no)));
  const pays = (await rest('GET', `payments?select=amount&shop_id=eq.${shopId}&amount=eq.500`)).data;
  ok(pays.length === 1, 'its advance payment synced too');
});

await step('free plan limit', async () => {
  await rest('PATCH', `shops?id=eq.${shopId}`, { trial_ends_at: '2020-01-01T00:00:00Z', paid_until: null });
  const ps0 = (await rest('GET', 'platform_settings?id=eq.1&select=data')).data[0].data;
  await rest('PATCH', 'platform_settings?id=eq.1', { data: { ...ps0, free_plan: { on: true, max_customers: 3, max_orders: 30 } } });
  await P.goto(`${BASE}/app/customers`); await P.waitForSelector('html[data-fresh="1"] .page-head');
  ok((await P.locator('.banner.notice').allInnerTexts()).join(' ').includes('Free plan'), 'free plan banner');
  await P.click('.page-head button:has-text("New customer")');
  await P.fill('#cf-n', 'Fourth Customer');
  await P.click('.sheet-foot button:has-text("Save")'); await P.waitForTimeout(900);
  ok((await toast(P)).includes('free plan allows'), 'customer limit message on the free plan', await toast(P));
  await rest('PATCH', 'platform_settings?id=eq.1', { data: ps0 });
});

await step('service worker and pages', async () => {
  const r = await fetch(`${BASE}/sw.js`);
  ok(r.status === 200 && (r.headers.get('cache-control') || '').includes('no-cache'), 'offline helper is served fresh');
  const n = await fetch(`${BASE}/api/notify`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  ok(n.status === 200 || n.status === 400, 'email route answers without SMTP');
});

await step('scan a slip with the camera', async () => {
  // A fake camera shows the slip barcode for the order.
  const y4m = path.join(SHOTS, `cam-${orderNo}.y4m`);
  execFileSync(process.execPath, ['--experimental-strip-types', '--no-warnings', path.join(here, 'make-fake-camera.mjs'), String(orderNo), y4m]);
  const cam = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${y4m}`] });
  const cctx = await cam.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ['camera'] });
  const C = await cctx.newPage();
  C.on('pageerror', (e) => errors.push(`scan: ${e.message}`));
  await C.goto(`${BASE}/login`); await emailTab(C);
  await C.fill('#l-e', OWNER); await C.fill('#l-p', PW); await C.click('form button');
  await C.waitForURL(/\/app$/); await C.waitForSelector('.stats.six');
  await C.click('.page-head button:has-text("Scan slip")');
  await C.waitForSelector('.steps', { timeout: 20000 });
  ok((await C.locator('.sheet .kicker').innerText()).includes(`#${orderNo}`), 'camera scan of the slip barcode opens the order', await C.locator('.sheet .kicker').innerText());
  await shot(C, 'w16-scan-opened');
  await cam.close();
  await P.goto(`${BASE}/app`); await P.waitForSelector('.stats.six');
  await P.click('.page-head button:has-text("Scan slip")');
  await P.fill('.sheet form input', String(orderNo)); await P.press('.sheet form input', 'Enter');
  await P.waitForSelector('.steps');
  ok((await P.locator('.sheet .kicker').innerText()).includes(`#${orderNo}`), 'typed order number in the scan box opens the order');
  await P.keyboard.press('Escape');
  await P.goto(`${BASE}/app/orders`); await P.fill('.toolbar input', String(orderNo)); await P.press('.toolbar input', 'Enter');
  await P.waitForSelector('.steps');
  ok(true, 'USB scanner style entry (number + Enter) opens the order');
  await P.keyboard.press('Escape');
});

await step('owner console feature switches', async () => {
  const owner = (await rest('GET', `shop_members?select=user_id&shop_id=eq.${shopId}&role=eq.owner`)).data[0].user_id;
  await rest('PATCH', `profiles?id=eq.${owner}`, { is_admin: true });
  await P.goto(`${BASE}/admin`); await P.click('.atabs button:has-text("Settings")');
  await P.waitForSelector('#features .featrow');
  ok(await P.locator('#features .featrow').count() === 17, 'owner console lists 17 feature switches');
  await P.locator('#features .featrow:has-text("Scan slips") input').uncheck();
  await P.locator('#features .featrow:has-text("Barcode on slips") input').uncheck();
  await P.locator('#features .featrow:has-text("Stock and counter") input').uncheck();
  await P.locator('#features').screenshot({ path: path.join(SHOTS, 'w17-admin-features.png') });
  await P.click('button:has-text("Save settings")'); await P.waitForTimeout(1000);
  const f = (await rest('GET', 'platform_settings?id=eq.1&select=data')).data[0].data.features;
  ok(f && f.scan === false && f.barcode === false && f.stock === false, 'switches saved', JSON.stringify(f));
  await P.goto(`${BASE}/app`); await P.waitForSelector('.stats.six');
  ok(await P.locator('button:has-text("Scan slip")').count() === 0, 'scan button gone when switched off');
  ok(!(await P.locator('.side .nav').innerText()).includes('Stock'), 'stock menu gone when switched off');
  await P.goto(`${BASE}/app/orders`); await P.click('.list .row >> nth=0'); await P.click('.sheet-foot button:has-text("Receipt slip")');
  await P.waitForSelector('.slip');
  ok(await P.locator('.slip img.barcode').count() === 0, 'no barcode on slips when switched off');
  await P.keyboard.press('Escape');
  await P.goto(`${BASE}/app/settings`); await P.waitForSelector('#s-a');
  ok(await P.locator('text=Barcode on slips').count() === 0, 'shop setting for barcode hidden too');
  const tok = await tokenFor(OWNER);
  const r = await rest('POST', 'inventory_items', { shop_id: shopId, name: 'blocked' }, asUser(tok));
  ok(r.status >= 400, 'database refuses stock while switched off');
  const d = (await rest('GET', 'platform_settings?id=eq.1&select=data')).data[0].data;
  delete d.features;
  await rest('PATCH', 'platform_settings?id=eq.1', { data: d });
  await rest('PATCH', `profiles?id=eq.${owner}`, { is_admin: false });
});

await step('urdu', async () => {
  await PC.addCookies([{ name: 'fns-lang', value: 'ur', url: BASE }]);
  await P.goto(`${BASE}/app`); await P.waitForSelector('.stats.six');
  ok(await P.evaluate(() => document.documentElement.dir) === 'rtl', 'dashboard in Urdu');
  await shot(P, 'w14-dashboard-urdu');
  await P.goto(`${BASE}/app/customers`); await P.click('.card:has-text("Naveed Anjum")'); await P.waitForSelector('.family');
  await P.waitForTimeout(500);
  await shot(P, 'w15-customer-urdu');
  await P.keyboard.press('Escape');
  await PC.addCookies([{ name: 'fns-lang', value: 'en', url: BASE }]);
});

await step('website screenshots', async () => {
  const { page: W, ctx: WC } = await newPage();
  await W.goto(BASE + '/');
  await W.locator('#pricing').scrollIntoViewIfNeeded(); await W.waitForTimeout(600);
  await W.locator('#pricing').screenshot({ path: path.join(SHOTS, 'w13-site-pricing.png') });
  await WC.close();
});

ok(errors.length === 0, 'no JavaScript errors in the browser', errors.slice(0, 5).join(' || '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
