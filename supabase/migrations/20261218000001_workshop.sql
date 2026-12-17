-- FitNStyle workshop update: family profiles, measurement history, rush orders, karigar wages and logins,
-- inventory and point of sale, free plan, backups and branches.

-- ---------------------------------------------------------------- customers: family, history, email
alter table public.customers
  add column family jsonb not null default '[]'::jsonb,        -- [{id, name, relation, measurements}]
  add column measure_log jsonb not null default '[]'::jsonb,   -- [{at, member, garment, values}] newest first, max 40
  add column email text not null default '';
create index if not exists customers_shop_phone_idx on public.customers (shop_id, phone);

-- ---------------------------------------------------------------- orders: rush flag
alter table public.orders add column urgent boolean not null default false;

-- ---------------------------------------------------------------- karigar: skill, wages, login
alter table public.karigars
  add column skill text not null default 'stitching' check (skill in ('cutting','stitching','finishing','pressing','embroidery','alteration')),
  add column wage_type text not null default 'piece' check (wage_type in ('piece','monthly')),
  add column salary numeric(12,2) not null default 0,
  add column user_id uuid references auth.users(id) on delete set null;

create table public.karigar_ledger (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  karigar_id uuid not null references public.karigars(id) on delete cascade,
  kind text not null check (kind in ('advance','payout')),
  amount numeric(12,2) not null check (amount > 0),
  on_date date not null default current_date,
  note text not null default '',
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
create index on public.karigar_ledger (shop_id, karigar_id);

alter table public.shop_members drop constraint if exists shop_members_role_check;
alter table public.shop_members add constraint shop_members_role_check check (role in ('owner','manager','staff','karigar'));
alter table public.shop_invites drop constraint if exists shop_invites_role_check;
alter table public.shop_invites add constraint shop_invites_role_check check (role in ('manager','staff','karigar'));
alter table public.shop_invites add column karigar_id uuid references public.karigars(id) on delete cascade;

-- The karigar record linked to the signed-in user in this shop (karigar logins only).
create or replace function public.my_karigar(p_shop uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.karigars where shop_id = p_shop and user_id = auth.uid() limit 1
$$;

create or replace function public.accept_invites() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; v_n integer := 0; v_email text; v_limit integer; v_count integer;
begin
  select lower(email) into v_email from auth.users where id = auth.uid();
  if v_email is null then return 0; end if;
  for r in select i.*, s.plan from public.shop_invites i join public.shops s on s.id = i.shop_id where lower(i.email) = v_email loop
    v_limit := public.plan_user_limit(r.plan);
    select count(*) into v_count from public.shop_members where shop_id = r.shop_id;
    if v_limit is null or v_count < v_limit then
      insert into public.shop_members (shop_id, user_id, role) values (r.shop_id, auth.uid(), r.role) on conflict do nothing;
      if r.role = 'karigar' and r.karigar_id is not null then
        update public.karigars set user_id = auth.uid() where id = r.karigar_id and shop_id = r.shop_id;
      end if;
      delete from public.shop_invites where id = r.id;
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;

-- A karigar may only move their own orders forward (not deliver them) and change nothing else.
create or replace function public.orders_karigar_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.member_role(new.shop_id) = 'karigar' then
    if new.status = 'delivered' or new.items is distinct from old.items or new.customer_id is distinct from old.customer_id
       or new.karigar_id is distinct from old.karigar_id or new.delivery_date is distinct from old.delivery_date
       or new.discount is distinct from old.discount or new.notes is distinct from old.notes or new.urgent is distinct from old.urgent then
      raise exception 'Karigar can only change the work status';
    end if;
  end if;
  return new;
end $$;
create trigger orders_karigar_guard before update on public.orders for each row execute function public.orders_karigar_guard();

-- Policies: a karigar login sees only their own work.
drop policy "read" on public.orders;
create policy "read" on public.orders for select using (public.is_member(shop_id) and (public.member_role(shop_id) <> 'karigar' or karigar_id = public.my_karigar(shop_id)));
drop policy "insert" on public.orders;
create policy "insert" on public.orders for insert with check (public.can_write(shop_id) and public.member_role(shop_id) <> 'karigar');
drop policy "update" on public.orders;
create policy "update" on public.orders for update
  using (public.can_write(shop_id) and (public.member_role(shop_id) <> 'karigar' or karigar_id = public.my_karigar(shop_id)))
  with check (public.can_write(shop_id));

drop policy "read" on public.customers;
create policy "read" on public.customers for select using (public.is_member(shop_id) and (public.member_role(shop_id) <> 'karigar'
  or exists (select 1 from public.orders o where o.customer_id = customers.id and o.karigar_id = public.my_karigar(customers.shop_id))));
drop policy "insert" on public.customers;
create policy "insert" on public.customers for insert with check (public.can_write(shop_id) and public.member_role(shop_id) <> 'karigar');
drop policy "update" on public.customers;
create policy "update" on public.customers for update using (public.can_write(shop_id) and public.member_role(shop_id) <> 'karigar') with check (public.can_write(shop_id));

drop policy "read" on public.payments;
create policy "read" on public.payments for select using (public.is_member(shop_id) and public.member_role(shop_id) <> 'karigar');
drop policy "insert" on public.payments;
create policy "insert" on public.payments for insert with check (public.can_write(shop_id) and public.member_role(shop_id) <> 'karigar');

drop policy "read" on public.karigars;
create policy "read" on public.karigars for select using (public.is_member(shop_id) and (public.member_role(shop_id) <> 'karigar' or id = public.my_karigar(shop_id)));

drop policy "owner changes roles" on public.shop_members;
create policy "owner changes roles" on public.shop_members for update
  using (public.member_role(shop_id) = 'owner' and user_id <> auth.uid()) with check (role in ('manager','staff','karigar'));

alter table public.karigar_ledger enable row level security;
create policy "read" on public.karigar_ledger for select using (public.member_role(shop_id) in ('owner','manager') or karigar_id = public.my_karigar(shop_id));
create policy "insert" on public.karigar_ledger for insert with check (public.can_write(shop_id) and public.member_role(shop_id) in ('owner','manager'));
create policy "delete" on public.karigar_ledger for delete using (public.can_write(shop_id) and public.member_role(shop_id) in ('owner','manager'));

-- ---------------------------------------------------------------- inventory and point of sale
create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  category text not null default 'fabric' check (category in ('fabric','accessory','ready','other')),
  unit text not null default 'meter' check (unit in ('meter','yard','piece','set')),
  sku text not null default '',
  qty numeric(12,2) not null default 0,
  cost numeric(12,2) not null default 0,
  price numeric(12,2) not null default 0,
  low_at numeric(12,2) not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.inventory_items (shop_id);

create table public.stock_moves (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id) on delete cascade,
  qty numeric(12,2) not null check (qty <> 0),
  reason text not null check (reason in ('purchase','sale','use','adjust','return')),
  sale_id uuid,
  note text not null default '',
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
create index on public.stock_moves (shop_id, item_id);

alter table public.shops add column sale_seq integer not null default 0;
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  no integer not null default 0,
  customer_id uuid references public.customers(id) on delete set null,
  items jsonb not null default '[]'::jsonb,        -- [{item_id, name, qty, price}]
  discount numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  method text not null default 'cash' check (method in ('cash','jazzcash','easypaisa','bank')),
  sold_on date not null default current_date,
  note text not null default '',
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
create index on public.sales (shop_id, sold_on);

create or replace function public.restoring() returns boolean language sql stable as $$
  select coalesce(current_setting('fns.restoring', true), '') = 'on'
$$;

create or replace function public.stock_moves_apply() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.restoring() then return coalesce(new, old); end if;
  if tg_op = 'INSERT' then update public.inventory_items set qty = qty + new.qty where id = new.item_id;
  elsif tg_op = 'DELETE' then update public.inventory_items set qty = qty - old.qty where id = old.item_id; end if;
  return coalesce(new, old);
end $$;
create trigger stock_moves_apply after insert or delete on public.stock_moves for each row execute function public.stock_moves_apply();

create or replace function public.sales_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.restoring() then return new; end if;
  update public.shops set sale_seq = sale_seq + 1 where id = new.shop_id returning sale_seq into new.no;
  new.total := greatest(0, (select coalesce(sum((i->>'qty')::numeric * (i->>'price')::numeric), 0) from jsonb_array_elements(new.items) i) - new.discount);
  new.created_by := coalesce(new.created_by, auth.uid());
  return new;
end $$;
create trigger sales_before_insert before insert on public.sales for each row execute function public.sales_before_insert();

-- Selling takes the pieces out of stock; deleting the sale puts them back.
create or replace function public.sales_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.restoring() then return new; end if;
  insert into public.stock_moves (shop_id, item_id, qty, reason, sale_id, note)
  select new.shop_id, (i->>'item_id')::uuid, -((i->>'qty')::numeric), 'sale', new.id, 'Sale #' || new.no
    from jsonb_array_elements(new.items) i
   where i->>'item_id' is not null and (i->>'qty')::numeric > 0
     and exists (select 1 from public.inventory_items x where x.id = (i->>'item_id')::uuid and x.shop_id = new.shop_id);
  return new;
end $$;
create trigger sales_after_insert after insert on public.sales for each row execute function public.sales_after_insert();

create or replace function public.sales_after_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.stock_moves where sale_id = old.id;
  return old;
end $$;
create trigger sales_after_delete after delete on public.sales for each row execute function public.sales_after_delete();

alter table public.inventory_items enable row level security;
alter table public.stock_moves enable row level security;
alter table public.sales enable row level security;
create policy "read" on public.inventory_items for select using (public.is_member(shop_id) and public.member_role(shop_id) <> 'karigar');
create policy "insert" on public.inventory_items for insert with check (public.can_write(shop_id) and public.member_role(shop_id) in ('owner','manager'));
create policy "update" on public.inventory_items for update using (public.can_write(shop_id) and public.member_role(shop_id) in ('owner','manager')) with check (public.can_write(shop_id));
create policy "delete" on public.inventory_items for delete using (public.can_write(shop_id) and public.member_role(shop_id) in ('owner','manager'));
create policy "read" on public.stock_moves for select using (public.is_member(shop_id) and public.member_role(shop_id) <> 'karigar');
create policy "insert" on public.stock_moves for insert with check (public.can_write(shop_id) and public.member_role(shop_id) in ('owner','manager'));
create policy "read" on public.sales for select using (public.is_member(shop_id) and public.member_role(shop_id) <> 'karigar');
create policy "insert" on public.sales for insert with check (public.can_write(shop_id) and public.member_role(shop_id) <> 'karigar');
create policy "delete" on public.sales for delete using (public.can_write(shop_id) and public.member_role(shop_id) in ('owner','manager'));

-- ---------------------------------------------------------------- free plan
create or replace function public.platform_defaults() returns jsonb language sql immutable as $$
  select '{
    "trial_days": 14,
    "trial_max_users": 5,
    "signups_open": true,
    "support_whatsapp": "",
    "announcement": { "on": false, "tone": "info", "en": "", "ur": "" },
    "free_plan": { "on": true, "max_customers": 30, "max_orders": 30 },
    "plans": {
      "starter": { "monthly": 999,  "yearly": 9990,  "max_users": 1,    "max_orders": 300 },
      "pro":     { "monthly": 1999, "yearly": 19990, "max_users": 5,    "max_orders": null },
      "plus":    { "monthly": 2999, "yearly": 29990, "max_users": null, "max_orders": null }
    }
  }'::jsonb
$$;

create or replace function public.platform_setting() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d jsonb := public.platform_defaults(); s jsonb;
begin
  select data into s from public.platform_settings where id = 1;
  s := coalesce(s, '{}'::jsonb);
  return d || s || jsonb_build_object(
    'announcement', (d->'announcement') || coalesce(s->'announcement', '{}'::jsonb),
    'free_plan', (d->'free_plan') || coalesce(s->'free_plan', '{}'::jsonb),
    'plans', jsonb_build_object(
      'starter', (d->'plans'->'starter') || coalesce(s->'plans'->'starter', '{}'::jsonb),
      'pro',     (d->'plans'->'pro')     || coalesce(s->'plans'->'pro', '{}'::jsonb),
      'plus',    (d->'plans'->'plus')    || coalesce(s->'plans'->'plus', '{}'::jsonb)));
end $$;

-- What a shop can use right now: its paid plan, the trial, the free plan, or nothing.
create or replace function public.effective_plan(p_shop uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when s.suspended then 'none'
    when coalesce(s.paid_until, '-infinity') > now() then s.plan
    when coalesce(s.trial_ends_at, '-infinity') > now() then 'trial'
    when coalesce((public.platform_setting()->'free_plan'->>'on')::boolean, false) then 'free'
    else 'none' end
  from public.shops s where s.id = p_shop
$$;

create or replace function public.shop_active(p_shop uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.effective_plan(p_shop), 'none') <> 'none'
$$;

create or replace function public.orders_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_plan text; v_count integer; v_limit integer; v_cfg jsonb;
begin
  if public.restoring() then return new; end if;
  v_plan := public.effective_plan(new.shop_id);
  v_cfg := public.platform_setting();
  v_limit := case when v_plan = 'free' then (v_cfg->'free_plan'->>'max_orders')::integer
                  when v_plan in ('starter','pro','plus') then (v_cfg->'plans'->v_plan->>'max_orders')::integer end;
  if v_limit is not null then
    select count(*) into v_count from public.orders where shop_id = new.shop_id and created_at >= date_trunc('month', now());
    if v_count >= v_limit then
      raise exception 'ORDER_LIMIT' using hint = format('This plan allows %s orders per month', v_limit);
    end if;
  end if;
  update public.shops set order_seq = order_seq + 1 where id = new.shop_id returning order_seq into new.no;
  new.created_by := coalesce(new.created_by, auth.uid());
  return new;
end $$;

create or replace function public.customers_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_limit integer; v_count integer;
begin
  if public.restoring() then return new; end if;
  if public.effective_plan(new.shop_id) = 'free' then
    v_limit := (public.platform_setting()->'free_plan'->>'max_customers')::integer;
    select count(*) into v_count from public.customers where shop_id = new.shop_id;
    if v_limit is not null and v_count >= v_limit then
      raise exception 'CUSTOMER_LIMIT' using hint = format('The free plan allows %s customers', v_limit);
    end if;
  end if;
  return new;
end $$;
create trigger customers_before_insert before insert on public.customers for each row execute function public.customers_before_insert();

-- ---------------------------------------------------------------- backup restore
-- Puts a JSON backup (made by the app) back into a shop. Owner only. Merge keeps existing records and
-- updates matching ones; replace empties the shop first. Rows can never land in, or overwrite, another shop.
create or replace function public.restore_backup(p_shop uuid, p_data jsonb, p_replace boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb := '{}'::jsonb; n integer;
begin
  if public.member_role(p_shop) <> 'owner' then raise exception 'Only the shop owner can restore a backup'; end if;
  if not public.shop_active(p_shop) then raise exception 'This shop cannot be changed right now'; end if;
  perform set_config('fns.restoring', 'on', true);
  if p_replace then
    delete from public.sales where shop_id = p_shop;
    delete from public.inventory_items where shop_id = p_shop;
    delete from public.karigar_ledger where shop_id = p_shop;
    delete from public.payments where shop_id = p_shop;
    delete from public.orders where shop_id = p_shop;
    delete from public.expenses where shop_id = p_shop;
    delete from public.customers where shop_id = p_shop;
    delete from public.karigars where shop_id = p_shop;
  end if;

  insert into public.customers (id, shop_id, name, phone, address, notes, measurements, family, measure_log, email, created_at)
  select x.id, p_shop, x.name, coalesce(x.phone, ''), coalesce(x.address, ''), coalesce(x.notes, ''), coalesce(x.measurements, '{}'),
         coalesce(x.family, '[]'), coalesce(x.measure_log, '[]'), coalesce(x.email, ''), coalesce(x.created_at, now())
    from jsonb_to_recordset(coalesce(p_data->'customers', '[]')) as x(id uuid, name text, phone text, address text, notes text, measurements jsonb, family jsonb, measure_log jsonb, email text, created_at timestamptz)
  on conflict (id) do update set name = excluded.name, phone = excluded.phone, address = excluded.address, notes = excluded.notes,
    measurements = excluded.measurements, family = excluded.family, measure_log = excluded.measure_log, email = excluded.email
    where customers.shop_id = p_shop;
  get diagnostics n = row_count; v := v || jsonb_build_object('customers', n);

  insert into public.karigars (id, shop_id, name, phone, rates, active, skill, wage_type, salary)
  select x.id, p_shop, x.name, coalesce(x.phone, ''), coalesce(x.rates, '{}'), coalesce(x.active, true), coalesce(x.skill, 'stitching'), coalesce(x.wage_type, 'piece'), coalesce(x.salary, 0)
    from jsonb_to_recordset(coalesce(p_data->'karigars', '[]')) as x(id uuid, name text, phone text, rates jsonb, active boolean, skill text, wage_type text, salary numeric)
  on conflict (id) do update set name = excluded.name, phone = excluded.phone, rates = excluded.rates, active = excluded.active,
    skill = excluded.skill, wage_type = excluded.wage_type, salary = excluded.salary where karigars.shop_id = p_shop;
  get diagnostics n = row_count; v := v || jsonb_build_object('karigars', n);

  insert into public.orders (id, shop_id, no, customer_id, items, booking_date, delivery_date, status, karigar_id, notes, discount, ready_at, delivered_at, track_code, urgent)
  select x.id, p_shop, x.no, x.customer_id, coalesce(x.items, '[]'), x.booking_date, x.delivery_date, coalesce(x.status, 'booked'),
         (select k.id from public.karigars k where k.id = x.karigar_id and k.shop_id = p_shop), coalesce(x.notes, ''), coalesce(x.discount, 0), x.ready_at, x.delivered_at,
         coalesce(x.track_code, substr(md5(random()::text), 1, 10)), coalesce(x.urgent, false)
    from jsonb_to_recordset(coalesce(p_data->'orders', '[]')) as x(id uuid, no integer, customer_id uuid, items jsonb, booking_date date, delivery_date date, status text, karigar_id uuid, notes text, discount numeric, ready_at date, delivered_at date, track_code text, urgent boolean)
   where exists (select 1 from public.customers c where c.id = x.customer_id and c.shop_id = p_shop)
  on conflict (id) do update set items = excluded.items, booking_date = excluded.booking_date, delivery_date = excluded.delivery_date, status = excluded.status,
    karigar_id = excluded.karigar_id, notes = excluded.notes, discount = excluded.discount, ready_at = excluded.ready_at, delivered_at = excluded.delivered_at, urgent = excluded.urgent
    where orders.shop_id = p_shop;
  get diagnostics n = row_count; v := v || jsonb_build_object('orders', n);
  update public.shops set order_seq = greatest(order_seq, coalesce((select max(no) from public.orders where shop_id = p_shop), 0)) where id = p_shop;

  insert into public.payments (id, shop_id, order_id, amount, method, paid_on, note)
  select x.id, p_shop, x.order_id, x.amount, coalesce(x.method, 'cash'), coalesce(x.paid_on, current_date), coalesce(x.note, '')
    from jsonb_to_recordset(coalesce(p_data->'payments', '[]')) as x(id uuid, order_id uuid, amount numeric, method text, paid_on date, note text)
   where x.amount > 0 and exists (select 1 from public.orders o where o.id = x.order_id and o.shop_id = p_shop)
  on conflict (id) do nothing;
  get diagnostics n = row_count; v := v || jsonb_build_object('payments', n);

  insert into public.expenses (id, shop_id, category, amount, spent_on, note)
  select x.id, p_shop, x.category, x.amount, coalesce(x.spent_on, current_date), coalesce(x.note, '')
    from jsonb_to_recordset(coalesce(p_data->'expenses', '[]')) as x(id uuid, category text, amount numeric, spent_on date, note text)
   where x.amount > 0
  on conflict (id) do nothing;
  get diagnostics n = row_count; v := v || jsonb_build_object('expenses', n);

  insert into public.karigar_ledger (id, shop_id, karigar_id, kind, amount, on_date, note)
  select x.id, p_shop, x.karigar_id, x.kind, x.amount, coalesce(x.on_date, current_date), coalesce(x.note, '')
    from jsonb_to_recordset(coalesce(p_data->'karigar_ledger', '[]')) as x(id uuid, karigar_id uuid, kind text, amount numeric, on_date date, note text)
   where x.amount > 0 and exists (select 1 from public.karigars k where k.id = x.karigar_id and k.shop_id = p_shop)
  on conflict (id) do nothing;

  insert into public.inventory_items (id, shop_id, name, category, unit, sku, qty, cost, price, low_at, active)
  select x.id, p_shop, x.name, coalesce(x.category, 'fabric'), coalesce(x.unit, 'meter'), coalesce(x.sku, ''), coalesce(x.qty, 0), coalesce(x.cost, 0), coalesce(x.price, 0), coalesce(x.low_at, 0), coalesce(x.active, true)
    from jsonb_to_recordset(coalesce(p_data->'inventory', '[]')) as x(id uuid, name text, category text, unit text, sku text, qty numeric, cost numeric, price numeric, low_at numeric, active boolean)
  on conflict (id) do update set name = excluded.name, qty = excluded.qty, cost = excluded.cost, price = excluded.price, low_at = excluded.low_at, active = excluded.active
    where inventory_items.shop_id = p_shop;

  insert into public.sales (id, shop_id, no, customer_id, items, discount, total, method, sold_on, note)
  select x.id, p_shop, x.no, (select c.id from public.customers c where c.id = x.customer_id and c.shop_id = p_shop), coalesce(x.items, '[]'), coalesce(x.discount, 0), coalesce(x.total, 0),
         coalesce(x.method, 'cash'), coalesce(x.sold_on, current_date), coalesce(x.note, '')
    from jsonb_to_recordset(coalesce(p_data->'sales', '[]')) as x(id uuid, no integer, customer_id uuid, items jsonb, discount numeric, total numeric, method text, sold_on date, note text)
  on conflict (id) do nothing;
  update public.shops set sale_seq = greatest(sale_seq, coalesce((select max(no) from public.sales where shop_id = p_shop), 0)) where id = p_shop;

  perform set_config('fns.restoring', 'off', true);
  return v;
end $$;

-- ---------------------------------------------------------------- branches
-- Every shop the signed-in owner or manager runs, with this month's figures (for the branches report).
create or replace function public.my_branches()
returns table (id uuid, name text, city text, role text, orders_month bigint, open_orders bigint, late bigint, collected_month numeric, due numeric, sales_month numeric)
language sql stable security definer set search_path = public as $$
  select s.id, s.name, s.city, m.role,
    (select count(*) from public.orders o where o.shop_id = s.id and o.booking_date >= date_trunc('month', current_date)),
    (select count(*) from public.orders o where o.shop_id = s.id and o.status <> 'delivered'),
    (select count(*) from public.orders o where o.shop_id = s.id and o.status not in ('ready','delivered') and o.delivery_date < current_date),
    (select coalesce(sum(p.amount), 0) from public.payments p where p.shop_id = s.id and p.paid_on >= date_trunc('month', current_date)),
    (select coalesce(sum(greatest(0, t.total - t.paid)), 0) from (
        select (select coalesce(sum((i->>'qty')::numeric * (i->>'rate')::numeric), 0) from jsonb_array_elements(o.items) i) - o.discount as total,
               (select coalesce(sum(p.amount), 0) from public.payments p where p.order_id = o.id) as paid
          from public.orders o where o.shop_id = s.id) t),
    (select coalesce(sum(x.total), 0) from public.sales x where x.shop_id = s.id and x.sold_on >= date_trunc('month', current_date))
  from public.shop_members m join public.shops s on s.id = m.shop_id
  where m.user_id = auth.uid() and m.role in ('owner','manager')
  order by s.created_at
$$;

-- ---------------------------------------------------------------- access
grant select, insert, update, delete on public.karigar_ledger, public.inventory_items, public.stock_moves, public.sales to authenticated;
grant all on public.karigar_ledger, public.inventory_items, public.stock_moves, public.sales to service_role;
grant execute on function public.my_karigar(uuid), public.effective_plan(uuid), public.restore_backup(uuid, jsonb, boolean), public.my_branches(),
  public.accept_invites(), public.restoring() to authenticated;
grant execute on function public.platform_setting(), public.platform_defaults() to anon, authenticated;
