import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Runs the migration on an in-memory Postgres (PGlite) with stub auth/storage schemas,
// then checks tenant isolation, roles, read-only expiry, payments and limits.
// Usage: npm run test:db
const MIGRATION = process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '../migrations/20261215000001_init.sql');
const db = new PGlite();
const stub = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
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
await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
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
// expiry -> read only
await db.exec(`reset role; update shops set trial_ends_at = now() - interval '1 day', paid_until = null where id='${shopA}'`);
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
ok(lim.error && lim.error.includes('ORDER_LIMIT'), 'starter plan stops at 300 orders a month');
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
