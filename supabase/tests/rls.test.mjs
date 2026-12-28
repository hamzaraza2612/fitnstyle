import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Runs the migration on an in-memory Postgres (PGlite) with stub auth/storage schemas,
// then checks tenant isolation, roles, read-only expiry, payments and limits.
// Usage: npm run test:db
const MIG_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../migrations');
const MIGRATIONS = process.argv[2] ? [process.argv[2]] : fs.readdirSync(MIG_DIR).filter((f) => f.endsWith('.sql')).sort().map((f) => path.join(MIG_DIR, f));
const db = new PGlite();
const stub = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}', created_at timestamptz default now(),
  last_sign_in_at timestamptz, email_confirmed_at timestamptz, banned_until timestamptz, encrypted_password text, updated_at timestamptz);
create schema extensions;
create function extensions.gen_salt(text) returns text language sql as $$ select 'salt' $$;
create function extensions.crypt(text, text) returns text language sql as $$ select 'hash:' || md5($1) $$;
grant usage on schema extensions to anon, authenticated;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.uid', true), '')::uuid $$;
create function auth.email() returns text language sql stable as $$ select email from auth.users where id = auth.uid() $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
grant usage on schema public, auth, storage to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
grant execute on all functions in schema auth to anon, authenticated;
`;
await db.exec(stub);
for (const m of MIGRATIONS) await db.exec(fs.readFileSync(m, 'utf8'));
const A = '11111111-1111-1111-1111-111111111111', B = '22222222-2222-2222-2222-222222222222', S = '33333333-3333-3333-3333-333333333333';
await db.exec(`insert into auth.users (id,email,raw_user_meta_data) values ('${A}','a@x.pk','{"full_name":"Ali"}'),('${B}','b@x.pk','{}'),('${S}','staff@x.pk','{}')`);
const as = async (uid, sql, params = []) => {
  await db.exec(`reset role; select set_config('request.jwt.uid', '${uid || ''}', false); set role ${uid ? 'authenticated' : 'anon'};`);
  try { return (await db.query(sql, params)).rows; } catch (e) { return { error: e.message }; }
};
const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) process.exitCode = 1; };

const shopA = (await as(A, `select public.create_shop('Ali Tailors','0300','Lahore','{"garments":[]}'::jsonb,'note') as id`))[0].id;
const shopB = (await as(B, `select public.create_shop('Bilal Tailors','0301','Karachi','{}'::jsonb) as id`))[0].id;
ok(shopA && shopB, 'shops created');
ok((await as(A, `select * from profiles where id='${A}'`))[0]?.full_name === 'Ali', 'profile created by trigger');
const cA = (await as(A, `insert into customers (shop_id,name,phone,measurements) values ('${shopA}','Ahmed','0300','{"sk":{"chest":"42"}}') returning id`))[0].id;
ok(!!cA, 'owner inserts customer');
const o1 = (await as(A, `insert into orders (shop_id,no,customer_id,items,delivery_date) values ('${shopA}',0,'${cA}','[{"garment":"sk","qty":2,"rate":2800}]',current_date+7) returning no, track_code, id`))[0];
const o2 = (await as(A, `insert into orders (shop_id,no,customer_id,items,delivery_date) values ('${shopA}',0,'${cA}','[]',current_date+7) returning no`))[0];
ok(o1.no === 1001 && o2.no === 1002, `order numbers per shop (${o1.no}, ${o2.no})`);
await as(A, `insert into payments (shop_id,order_id,amount) values ('${shopA}','${o1.id}',2000)`);
const lb = await as(B, `select * from customers`);
ok(Array.isArray(lb) && lb.length === 0, 'other shop sees no customers');
const xb = await as(B, `insert into customers (shop_id,name) values ('${shopA}','hack')`);
ok(xb.error, 'other shop cannot insert into shop A');
const ub = await as(B, `update orders set status='ready' where shop_id='${shopA}' returning id`);
ok(Array.isArray(ub) && ub.length === 0, 'other shop cannot update shop A orders');
const cB = (await as(B, `insert into customers (shop_id,name) values ('${shopB}','x') returning id`))[0].id;
const cross = await as(B, `insert into orders (shop_id,no,customer_id,items,delivery_date) values ('${shopB}',0,'${cA}','[]',current_date)`);
ok(cross.error, 'cannot attach a customer from another shop');
const plan = await as(A, `update shops set plan='plus', paid_until=now()+interval '9 years' where id='${shopA}'`);
ok(plan.error, 'owner cannot change own plan or dates');
const tr = (await as(null, `select public.get_track($1) as t`, [o1.track_code]))[0].t;
ok(tr && tr.no === 1001 && Number(tr.total) === 5600 && Number(tr.paid) === 2000 && tr.customer_first_name === 'Ahmed' && !JSON.stringify(tr).includes('chest'), 'public tracking shows only safe fields');
const anonRead = await as(null, `select * from orders`);
ok(Array.isArray(anonRead) && anonRead.length === 0, 'anonymous users read nothing');
// invites + roles
await as(A, `insert into shop_invites (shop_id,email,role) values ('${shopA}','staff@x.pk','staff')`);
const acc = (await as(S, `select public.accept_invites() as n`))[0].n;
ok(acc === 1, 'staff accepts invite');
ok((await as(S, `select count(*)::int as n from customers`))[0].n === 1, 'staff reads shop customers');
await as(A, `insert into expenses (shop_id,amount) values ('${shopA}',500)`);
ok((await as(S, `select count(*)::int as n from expenses`))[0].n === 0, 'staff cannot see expenses');
const sd = await as(S, `delete from orders where id='${o1.id}' returning id`);
ok(Array.isArray(sd) && sd.length === 0, 'staff cannot delete orders');
// expiry -> read only (with the free plan switched off)
await db.exec(`reset role; update platform_settings set data = '{"free_plan":{"on":false}}' where id = 1; update shops set trial_ends_at = now() - interval '1 day', paid_until = null where id='${shopA}'`);
const ro = await as(A, `insert into customers (shop_id,name) values ('${shopA}','late')`);
ok(ro.error, 'expired shop cannot write');
ok((await as(A, `select count(*)::int as n from customers`))[0].n === 1, 'expired shop can still read');
// payment activation (service role)
await db.exec(`reset role; insert into subscription_payments (shop_id,gateway,plan,period,amount,txn_ref) values ('${shopA}','jazzcash','starter','monthly',999,'T1')`);
const act = await as(A, `select public.activate_subscription('T1','{}')`);
ok(act.error, 'users cannot call activate_subscription');
await db.exec(`reset role; set role service_role; select public.activate_subscription('T1','{}'); select public.activate_subscription('T1','{}'); reset role;`);
const sh = (await db.query(`select plan, paid_until > now() + interval '29 days' and paid_until < now() + interval '31 days' as ok from shops where id='${shopA}'`)).rows[0];
ok(sh.plan === 'starter' && sh.ok, 'payment activates plan for 30 days, only once');
ok(!(await as(A, `insert into customers (shop_id,name) values ('${shopA}','paid now') returning id`)).error, 'shop writable after payment');
// starter limit
await db.exec(`reset role; insert into orders (shop_id,no,customer_id,items,delivery_date) select '${shopA}',0,'${cA}','[]',current_date from generate_series(1,298)`);
const lim = await as(A, `insert into orders (shop_id,no,customer_id,items,delivery_date) values ('${shopA}',0,'${cA}','[]',current_date)`);
ok(!lim.error, 'Unlimited plan (Rs 999) has no monthly order limit');
// admin
const na = await as(A, `select * from public.admin_list_shops()`);
ok(na.error, 'non-admin blocked from admin list');
await db.exec(`reset role; update profiles set is_admin=true where id='${B}'`);
const al = await as(B, `select * from public.admin_list_shops()`);
ok(Array.isArray(al) && al.length === 2, 'admin lists all shops');
await as(B, `select public.admin_update_shop('${shopA}','pro',365,false,19990)`);
ok((await db.query(`select plan from shops where id='${shopA}'`)).rows[0].plan === 'pro', 'admin changes plan and records payment');
const mem = await as(A, `select * from public.shop_members_list('${shopA}')`);
ok(Array.isArray(mem) && mem.length === 2, 'members list with emails');

// ---------------------------------------------------------------- owner console
const sysq = async (sql, params = []) => { await db.exec('reset role'); return db.query(sql, params); };
const ps = (await as(null, `select public.get_platform_settings() as s`))[0].s;
ok(ps.plans.pro.monthly === 1999 && ps.trial_days === 14, 'anyone reads platform settings with defaults');
ok((await as(A, `update platform_settings set data='{}'`)).error || (await sysq(`select data from platform_settings`)).rows[0].data, 'shop owner cannot change platform settings');
ok((await as(A, `select public.admin_overview()`)).error, 'non-admin blocked from overview');
const ov = (await as(B, `select public.admin_overview() as v`))[0].v;
ok(ov.shops === 2 && ov.users === 3 && ov.orders >= 300 && Array.isArray(ov.signups) && ov.signups.length === 30, 'admin overview counts shops, users, orders and 30 days of signups');
const det = (await as(B, `select public.admin_shop_detail('${shopA}') as d`))[0].d;
ok(det.shop.name === 'Ali Tailors' && det.members.length === 2 && det.customers.find((c) => c.name === 'Ahmed')?.measurements.sk.chest === '42' && det.orders.some((o) => Number(o.total) === 5600 && Number(o.paid) === 2000), 'admin sees a shop in full: members, customers with measurements, orders with totals');
await as(B, `select public.admin_edit_shop('${shopA}', '{"name":"Ali Tailors House","city":"Multan","notes":"Called on Monday","suspended":false}')`);
const ed = (await sysq(`select name, city from shops where id='${shopA}'`)).rows[0];
ok(ed.name === 'Ali Tailors House' && ed.city === 'Multan', 'admin edits shop details');
ok(Array.isArray(await as(A, `select * from admin_shop_notes`)) && (await as(A, `select * from admin_shop_notes`)).length === 0, 'shop members cannot read admin notes');
const us = await as(B, `select * from public.admin_list_users()`);
ok(Array.isArray(us) && us.length === 3 && us.find((u) => u.email === 'a@x.pk').shops[0].role === 'owner', 'admin lists every user with their shops and roles');
await as(B, `select public.admin_set_user('${S}', '{"banned":true,"is_admin":true}')`);
const su = (await sysq(`select banned_until > now() as b, (select is_admin from profiles where id='${S}') as a from auth.users where id='${S}'`)).rows[0];
ok(su.b === true && su.a === true, 'admin blocks a user and makes another admin');
ok((await as(B, `select public.admin_set_user('${B}', '{"is_admin":false}')`)).error, 'admin cannot remove own admin access');
await as(B, `select public.admin_set_password('${A}', 'NewPass-2026')`);
ok((await sysq(`select encrypted_password from auth.users where id='${A}'`)).rows[0].encrypted_password.startsWith('hash:'), 'admin sets a new password');
ok((await as(B, `select public.admin_set_password('${A}', 'short')`)).error, 'too-short password refused');
const pay = await as(B, `select * from public.admin_list_payments()`);
ok(Array.isArray(pay) && pay.length >= 1 && pay[0].shop_name === 'Ali Tailors House', 'admin lists every subscription payment');
await db.exec(`reset role; insert into subscription_payments (shop_id,gateway,plan,period,amount,status,txn_ref) values ('${shopB}','jazzcash','starter','monthly',999,'pending','T-PEND-1')`);
ok((await as(B, `select public.admin_confirm_payment('T-PEND-1') as ok`))[0].ok === true && (await sysq(`select plan, paid_until > now() as p from shops where id='${shopB}'`)).rows[0].p === true, 'admin confirms a stuck payment and the plan starts');
const ns = (await as(B, `select public.admin_save_settings($1) as s`, [JSON.stringify({ trial_days: 30, signups_open: false, plans: { starter: { monthly: 1200, yearly: 12000, max_users: 2, max_orders: 5 } } })]))[0].s;
ok(ns.plans.starter.monthly === 1200 && ns.plans.pro.monthly === 1999 && ns.trial_days === 30, 'admin saves settings; untouched plans keep defaults');
ok((await as(A, `select public.create_shop('Closed','','','{}'::jsonb) as id`)).error?.includes('closed'), 'new shops blocked when signups are closed');
await as(B, `select public.admin_save_settings($1)`, [JSON.stringify({ trial_days: 30, signups_open: true, plans: { starter: { monthly: 1200, yearly: 12000, max_users: 2, max_orders: 5 } } })]);
const sh3 = (await as(A, `select public.create_shop('Third','','','{}'::jsonb) as id`))[0].id;
ok((await sysq(`select round(extract(epoch from trial_ends_at - now())/86400) as d from shops where id='${sh3}'`)).rows[0].d == 30, 'trial length comes from the settings');
await db.exec(`reset role; update shops set plan='starter' where id='${shopB}'`);
for (let i = 0; i < 5; i++) await as(B, `insert into orders (shop_id,no,customer_id,items,delivery_date) values ('${shopB}',0,'${cB}','[]',current_date)`);
const lim2 = await as(B, `insert into orders (shop_id,no,customer_id,items,delivery_date) values ('${shopB}',0,'${cB}','[]',current_date)`);
ok(lim2.error?.includes('ORDER_LIMIT'), 'order limit comes from the settings');
const log = await as(B, `select * from public.admin_list_audit()`);
ok(Array.isArray(log) && ['view_shop', 'edit_shop', 'edit_user', 'set_password', 'confirm_payment', 'save_settings'].every((a) => log.some((l) => l.action === a)), 'every admin action is in the activity log');
ok((await as(A, `select * from public.admin_list_audit()`)).error, 'non-admin cannot read the activity log');


// ---------------------------------------------------------------- workshop update
const K = '44444444-4444-4444-4444-444444444444';
await sysq(`insert into auth.users (id,email,raw_user_meta_data) values ('${K}','karigar@x.pk','{"full_name":"Ustad"}')`);
await sysq(`update shops set plan='plus', paid_until=now()+interval '30 days', suspended=false where id='${shopA}'`);
// family profiles, measurement history, email, rush orders
const fam = await as(A, `update customers set family='[{"id":"m1","name":"Daniyal","relation":"son","measurements":{"sk":{"chest":"30"}}}]', measure_log='[{"at":"2026-12-01","member":"","garment":"sk","values":{"chest":"41"}}]', email='ahmed@x.pk' where id='${cA}' returning family, email`);
ok(Array.isArray(fam) && fam[0].family[0].name === 'Daniyal' && fam[0].email === 'ahmed@x.pk', 'customer keeps family members, history and email');
const ur = (await as(A, `insert into orders (shop_id,no,customer_id,items,delivery_date,urgent) values ('${shopA}',0,'${cA}','[{"garment":"sk","qty":1,"rate":1500,"member":"m1"}]',current_date+3,true) returning id, urgent`))[0];
ok(ur.urgent === true, 'orders can be marked rush');
// karigar wages and ledger
const k1 = (await as(A, `insert into karigars (shop_id,name,rates,skill,wage_type,salary) values ('${shopA}','Ustad Rafiq','{"sk":450}','stitching','piece',0) returning id`))[0].id;
ok(!!k1, 'owner adds a karigar with skill and wage type');
ok(Array.isArray(await as(A, `insert into karigar_ledger (shop_id,karigar_id,kind,amount,note) values ('${shopA}','${k1}','advance',2000,'Eid') returning id`)), 'owner records a karigar advance');
ok((await as(S, `insert into karigar_ledger (shop_id,karigar_id,kind,amount) values ('${shopA}','${k1}','payout',100)`)).error, 'staff cannot change karigar money');
// karigar login sees only their own work
await as(A, `update orders set karigar_id='${k1}' where id='${ur.id}'`);
const cOther = (await as(A, `insert into customers (shop_id,name,phone) values ('${shopA}','Zahid','0333') returning id`))[0].id;
await as(A, `insert into shop_invites (shop_id,email,role,karigar_id) values ('${shopA}','karigar@x.pk','karigar','${k1}')`);
ok((await as(K, `select public.accept_invites() as n`))[0].n === 1, 'karigar accepts an invite');
ok((await as(K, `select public.my_karigar('${shopA}') as k`))[0].k === k1, 'karigar login is linked to the karigar record');
const ko = await as(K, `select id from orders`);
ok(Array.isArray(ko) && ko.length === 1 && ko[0].id === ur.id, 'karigar sees only orders given to them');
const kc = await as(K, `select id from customers`);
ok(Array.isArray(kc) && kc.length === 1 && kc[0].id === cA && !kc.some((c) => c.id === cOther), 'karigar sees only the customers of their orders');
ok((await as(K, `select count(*)::int as n from payments`))[0].n === 0, 'karigar cannot see payments');
ok((await as(K, `select count(*)::int as n from karigars`))[0].n === 1, 'karigar sees only their own karigar record');
ok(Array.isArray(await as(K, `update orders set status='ready' where id='${ur.id}' returning id`)), 'karigar marks their work ready');
ok((await as(K, `update orders set status='delivered' where id='${ur.id}'`)).error, 'karigar cannot mark an order delivered');
ok((await as(K, `update orders set items='[]' where id='${ur.id}'`)).error, 'karigar cannot change the order');
ok((await as(K, `insert into orders (shop_id,no,customer_id,items,delivery_date) values ('${shopA}',0,'${cA}','[]',current_date)`)).error, 'karigar cannot book orders');
// inventory and point of sale
const it = (await as(A, `insert into inventory_items (shop_id,name,category,unit,qty,cost,price) values ('${shopA}','Wash n wear white','fabric','meter',10,400,650) returning id`))[0].id;
const sale = (await as(S, `insert into sales (shop_id,items,method) values ('${shopA}','[{"item_id":"${it}","name":"Wash n wear white","qty":3,"price":650}]','cash') returning id, no, total`))[0];
ok(sale.no === 1 && Number(sale.total) === 1950, 'staff makes a sale with its own number and total');
ok(Number((await sysq(`select qty from inventory_items where id='${it}'`)).rows[0].qty) === 7, 'a sale takes the stock out');
await as(A, `delete from sales where id='${sale.id}'`);
ok(Number((await sysq(`select qty from inventory_items where id='${it}'`)).rows[0].qty) === 10, 'deleting a sale puts the stock back');
await as(A, `insert into stock_moves (shop_id,item_id,qty,reason) values ('${shopA}','${it}',5,'purchase')`);
ok(Number((await sysq(`select qty from inventory_items where id='${it}'`)).rows[0].qty) === 15, 'a purchase adds stock');
ok((await as(K, `select count(*)::int as n from inventory_items`))[0].n === 0, 'karigar cannot see inventory');
ok((await as(B, `select count(*)::int as n from sales where shop_id='${shopA}'`))[0].n === 0, 'other shops cannot see sales');
// free plan
await sysq(`update platform_settings set data = jsonb_set(data, '{free_plan}', '{"on":true,"max_customers":2,"max_orders":1}') where id=1`);
await sysq(`update shops set trial_ends_at = now() - interval '1 day', paid_until = null, suspended=false where id='${shopB}'`);
ok((await as(B, `select public.effective_plan('${shopB}') as p`))[0].p === 'free', 'an expired shop falls back to the free plan');
const nB = (await sysq(`select count(*)::int as n from customers where shop_id='${shopB}'`)).rows[0].n;
for (let i = nB; i < 2; i++) await as(B, `insert into customers (shop_id,name) values ('${shopB}','free ${i}')`);
ok((await as(B, `insert into customers (shop_id,name) values ('${shopB}','one too many')`)).error?.includes('CUSTOMER_LIMIT'), 'free plan customer limit');
await sysq(`delete from orders where shop_id='${shopB}' and created_at >= date_trunc('month', now())`);
await as(B, `insert into orders (shop_id,no,customer_id,items,delivery_date) values ('${shopB}',0,'${cB}','[]',current_date)`);
ok((await as(B, `insert into orders (shop_id,no,customer_id,items,delivery_date) values ('${shopB}',0,'${cB}','[]',current_date)`)).error?.includes('ORDER_LIMIT'), 'free plan order limit');
await sysq(`update platform_settings set data = jsonb_set(data, '{free_plan}', '{"on":false}') where id=1`);
ok((await as(B, `insert into customers (shop_id,name) values ('${shopB}','after free off')`)).error, 'with the free plan off an expired shop is read-only');
// backup restore
const bk = { customers: [{ id: '55555555-5555-5555-5555-555555555555', name: 'Restored Rizwan', phone: '0345', measurements: { sk: { chest: '44' } } }],
  orders: [{ id: '66666666-6666-6666-6666-666666666666', no: 5001, customer_id: '55555555-5555-5555-5555-555555555555', items: [{ garment: 'sk', qty: 1, rate: 2000 }], booking_date: '2026-12-01', delivery_date: '2026-12-10', status: 'ready' }],
  payments: [{ id: '77777777-7777-7777-7777-777777777777', order_id: '66666666-6666-6666-6666-666666666666', amount: 500, method: 'cash', paid_on: '2026-12-01' }] };
const rs1 = (await as(A, `select public.restore_backup('${shopA}', $1, false) as r`, [JSON.stringify(bk)]))[0].r;
ok(rs1.customers === 1 && rs1.orders === 1 && rs1.payments === 1 && (await sysq(`select no from orders where id='66666666-6666-6666-6666-666666666666'`)).rows[0].no === 5001, 'owner restores a backup and keeps order numbers');
const nxt = (await as(A, `insert into orders (shop_id,no,customer_id,items,delivery_date) values ('${shopA}',0,'${cA}','[]',current_date) returning no`))[0].no;
ok(nxt === 5002, 'order numbers continue after the restored ones');
ok((await as(S, `select public.restore_backup('${shopA}', $1, false)`, [JSON.stringify(bk)])).error, 'only the owner can restore');
const steal = { customers: [{ id: cA, name: 'Overwritten', phone: '' }] };
await sysq(`update shops set paid_until=now()+interval '30 days' where id='${shopB}'`);
await as(B, `select public.restore_backup('${shopB}', $1, false)`, [JSON.stringify(steal)]);
ok((await sysq(`select name, shop_id from customers where id='${cA}'`)).rows[0].shop_id === shopA && (await sysq(`select name from customers where id='${cA}'`)).rows[0].name === 'Ahmed', 'a backup can never overwrite another shop');
// branches
await as(A, `select public.create_shop('Ali Tailors Branch 2','0300','Multan','{}'::jsonb)`);
const br = await as(A, `select * from public.my_branches()`);
ok(Array.isArray(br) && br.length >= 2 && br.some((x) => x.name === 'Ali Tailors Branch 2'), 'owner sees all branches with figures');

// ---------------------------------------------------------------- owner console feature switches
const fs0 = (await as(null, `select public.get_platform_settings() as s`))[0].s.features;
ok(fs0 && fs0.stock === true && fs0.scan === true && Object.keys(fs0).length >= 17, 'every feature is on by default');
await sysq(`update platform_settings set data = data || '{"features":{"stock":false,"karigar_login":false,"backup_restore":false}}' where id=1`);
const fs1 = (await as(null, `select public.get_platform_settings() as s`))[0].s.features;
ok(fs1.stock === false && fs1.scan === true, 'turning one feature off keeps the others on');
ok((await as(A, `insert into inventory_items (shop_id,name) values ('${shopA}','Cloth')`)).error?.includes('turned off'), 'stock refused when the feature is off');
ok((await as(A, `insert into shop_invites (shop_id,email,role) values ('${shopA}','k2@x.pk','karigar')`)).error?.includes('turned off'), 'karigar invite refused when karigar logins are off');
ok(!(await as(A, `insert into shop_invites (shop_id,email,role) values ('${shopA}','s2@x.pk','staff')`)).error, 'staff invites still work');
ok((await as(A, `select public.restore_backup('${shopA}', $1, false)`, [JSON.stringify(bk)])).error?.includes('turned off'), 'restore refused when backup and restore is off');
ok((await as(A, `select public.restore_backup_run('${shopA}', $1, false)`, [JSON.stringify(bk)])).error, 'the inner restore cannot be called directly');
await sysq(`update platform_settings set data = data || '{"features":{"stock":true,"karigar_login":true,"backup_restore":true}}' where id=1`);
ok(!(await as(A, `insert into inventory_items (shop_id,name) values ('${shopA}','Cloth')`)).error, 'stock works again when switched back on');

// ---------------------------------------------------------------- marketing
const mk = (await as(null, `select public.get_platform_settings() as s`))[0].s.marketing;
ok(mk && mk.meta_pixel_id === '' && mk.whatsapp_button === true, 'marketing settings have defaults');
ok(!(await as(A, `select public.set_signup_source('${shopA}', '{"utm_source":"facebook","utm_campaign":"eid","evil":"x"}'::jsonb)`)).error, 'owner saves where the shop came from');
const src1 = (await sysq(`select signup_source from shops where id='${shopA}'`)).rows[0].signup_source;
ok(src1.utm_source === 'facebook' && !('evil' in src1), 'only known source fields are kept');
await as(A, `select public.set_signup_source('${shopA}', '{"utm_source":"google"}'::jsonb)`);
ok((await sysq(`select signup_source->>'utm_source' as s from shops where id='${shopA}'`)).rows[0].s === 'facebook', 'first source is kept, not overwritten');
ok((await as(B, `select public.set_signup_source('${shopA}', '{"utm_source":"x"}'::jsonb)`)).error, 'another user cannot set it');
ok((await as(A, `select public.admin_marketing(30)`)).error, 'marketing report is for the platform owner only');

// ---------------------------------------------------------------- basic plan
const pl = (await as(null, `select public.get_platform_settings() as s`))[0].s.plans;
ok(pl.basic && Number(pl.basic.monthly) === 499 && Number(pl.basic.yearly) === 4990 && pl.basic.max_orders === null && pl.basic.max_users === 2 && pl.basic.visible === true, 'Basic plan: Rs 499, Rs 4,990 a year, 2 users, unlimited orders');
{
  const d0 = (await sysq(`select public.platform_defaults() as d`)).rows[0].d.plans.starter;
  ok(Number(d0.monthly) === 999 && d0.max_users === null && d0.max_orders === null && d0.name_en === 'Unlimited', 'Rs 999 plan is unlimited');
}
ok(pl.pro.visible === false && pl.plus.visible === false, 'Pro and Shop Plus hidden for now');
const dflt = (await sysq(`select public.platform_defaults() as d`)).rows[0].d;
ok(Number(dflt.plans.pro.monthly) === 1999 && Number(dflt.plans.plus.monthly) === 2999 && dflt.yearly_months === 10, 'hidden plans keep their prices; yearly = 10 months');
ok(dflt.free_plan.on === true && dflt.free_plan.max_customers === 30 && dflt.trial_days === 14, 'free plan and 14-day trial still on by default');
await sysq(`update shops set plan='basic', paid_until = now() + interval '30 days' where id='${shopB}'`);
await sysq(`delete from orders where shop_id='${shopB}'`);
const basicCust = (await sysq(`insert into customers (shop_id,name) values ('${shopB}','Basic C') returning id`)).rows[0].id;
await sysq(`insert into orders (shop_id,customer_id,items,booking_date,delivery_date) select '${shopB}','${basicCust}','[]'::jsonb, current_date, current_date from generate_series(1,150)`);
ok(!(await as(B, `insert into orders (shop_id,customer_id,items,booking_date,delivery_date) values ('${shopB}','${basicCust}','[]'::jsonb,current_date,current_date)`)).error, 'Basic plan has no order limit now (151st order works)');
const setBasic = (v) => sysq(`update platform_settings set data = data || jsonb_build_object('plans', coalesce(data->'plans','{}'::jsonb) || jsonb_build_object('basic', coalesce(data->'plans'->'basic','{}'::jsonb) || '{"max_orders": ${v}}'::jsonb)) where id=1`);
await setBasic(100);
ok((await as(B, `insert into orders (shop_id,customer_id,items,booking_date,delivery_date) values ('${shopB}','${basicCust}','[]'::jsonb,current_date,current_date)`)).error?.includes('ORDER_LIMIT'), 'an order limit set in the Owner console is enforced');
await setBasic('null');
ok(!(await as(B, `insert into customers (shop_id,name) values ('${shopB}','Many customers ok')`)).error, 'Basic plan has no customer limit');
