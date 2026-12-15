// Run after restarting the stack (docker compose down && docker compose up -d):
//   BASE_URL=http://localhost ENV_FILE=.env node tests/e2e/persist.mjs
// Checks that the accounts, order, payments and photo created by qa.mjs are still there.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = (process.env.BASE_URL || 'http://localhost').replace(/\/$/, '');
const ENV = Object.fromEntries(fs.readFileSync(process.env.ENV_FILE || '.env', 'utf8').split('\n')
  .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const S = JSON.parse(fs.readFileSync(path.join(here, '.state.json'), 'utf8'));
let fail = 0;
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fail++; };

const login = await fetch(`${BASE}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ENV.ANON_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email: S.owner, password: S.password }) });
const tok = (await login.json()).access_token;
ok(!!tok, 'owner can still log in after restart');
const h = { apikey: ENV.ANON_KEY, Authorization: `Bearer ${tok}` };
const o = await (await fetch(`${BASE}/rest/v1/orders?select=no,status,items&id=eq.${S.orderId}`, { headers: h })).json();
ok(o[0]?.no === 1001 && o[0]?.status === 'ready' && o[0]?.items?.length === 2, 'order #1001 is still there with its status and items');
const c = await (await fetch(`${BASE}/rest/v1/customers?select=name,measurements`, { headers: h })).json();
ok(c.some((x) => x.name === 'Kamran Akhtar' && x.measurements?.sk?.chest === '43'), 'customer and measurements are still there');
const p = await (await fetch(`${BASE}/rest/v1/payments?select=amount&order_id=eq.${S.orderId}`, { headers: h })).json();
ok(p.reduce((a, x) => a + Number(x.amount), 0) === 3000, 'payments are still there');
const img = await fetch(S.photo);
ok(img.status === 200, 'uploaded design photo is still there');
const t = await (await fetch(`${BASE}/rest/v1/rpc/get_track`, { method: 'POST', headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify({ p_code: S.track }) })).json();
ok(t?.no === 1001, 'QR tracking still works');
console.log(fail ? `${fail} failed` : 'all persistence checks passed');
process.exit(fail ? 1 : 0);
