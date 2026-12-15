-- FitNStyle: multi-tenant tailor shop SaaS
-- Every business table carries shop_id. Row Level Security limits each user to the shops they belong to.
-- Writes are blocked when a shop's trial and paid plan have both ended (read-only mode).

-- gen_random_uuid() is built into Postgres 13+, no extension needed.

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text default '',
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- shops
create table public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null default '',
  address text not null default '',
  city text not null default '',
  slip_note text not null default '',
  plan text not null default 'trial' check (plan in ('trial','starter','pro','plus')),
  trial_ends_at timestamptz default (now() + interval '14 days'),
  paid_until timestamptz,
  suspended boolean not null default false,
  settings jsonb not null default '{}'::jsonb,
  order_seq integer not null default 1000,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.shop_members (
  shop_id uuid not null references public.shops(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','manager','staff')),
  created_at timestamptz not null default now(),
  primary key (shop_id, user_id)
);
create index on public.shop_members (user_id);

create table public.shop_invites (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  email text not null,
  role text not null check (role in ('manager','staff')),
  created_at timestamptz not null default now(),
  unique (shop_id, email)
);
create index on public.shop_invites (lower(email));

-- ---------------------------------------------------------------- helpers
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.member_role(p_shop uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from public.shop_members where shop_id = p_shop and user_id = auth.uid()
$$;

create or replace function public.is_member(p_shop uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.shop_members where shop_id = p_shop and user_id = auth.uid())
$$;

create or replace function public.shop_active(p_shop uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select not s.suspended and (coalesce(s.paid_until, '-infinity') > now() or coalesce(s.trial_ends_at, '-infinity') > now())
    from public.shops s where s.id = p_shop), false)
$$;

create or replace function public.can_write(p_shop uuid) returns boolean
language sql stable as $$ select public.is_member(p_shop) and public.shop_active(p_shop) $$;

create or replace function public.plan_user_limit(p_plan text) returns integer
language sql immutable as $$
  select case p_plan when 'starter' then 1 when 'pro' then 5 when 'trial' then 5 else null end
$$;

-- ---------------------------------------------------------------- business tables
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  phone text not null default '',
  address text not null default '',
  notes text not null default '',
  measurements jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.customers (shop_id, name);

create table public.karigars (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  phone text not null default '',
  rates jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.karigars (shop_id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  no integer not null,
  customer_id uuid not null references public.customers(id) on delete cascade,
  items jsonb not null default '[]'::jsonb,
  booking_date date not null default current_date,
  delivery_date date not null,
  status text not null default 'booked' check (status in ('booked','cutting','stitching','ready','delivered')),
  karigar_id uuid references public.karigars(id) on delete set null,
  notes text not null default '',
  discount numeric(12,2) not null default 0,
  ready_at date,
  delivered_at date,
  track_code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (shop_id, no)
);
create index on public.orders (shop_id, status, delivery_date);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'cash' check (method in ('cash','jazzcash','easypaisa','bank')),
  paid_on date not null default current_date,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index on public.payments (shop_id, paid_on);
create index on public.payments (order_id);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  category text not null default 'other',
  amount numeric(12,2) not null check (amount > 0),
  spent_on date not null default current_date,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index on public.expenses (shop_id, spent_on);

-- Subscription payments made through JazzCash / Easypaisa. Only the server (service role) writes here.
create table public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  gateway text not null check (gateway in ('jazzcash','easypaisa','manual')),
  plan text not null check (plan in ('starter','pro','plus')),
  period text not null check (period in ('monthly','yearly')),
  amount numeric(12,2) not null,
  status text not null default 'pending' check (status in ('pending','paid','failed')),
  txn_ref text not null unique,
  gateway_response jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index on public.subscription_payments (shop_id, created_at desc);

-- ---------------------------------------------------------------- triggers
-- Assign the next order number per shop, and enforce the Starter monthly order limit.
create or replace function public.orders_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_plan text; v_count integer;
begin
  select plan into v_plan from public.shops where id = new.shop_id;
  if v_plan = 'starter' then
    select count(*) into v_count from public.orders
      where shop_id = new.shop_id and created_at >= date_trunc('month', now());
    if v_count >= 300 then
      raise exception 'ORDER_LIMIT' using hint = 'Starter plan allows 300 orders per month';
    end if;
  end if;
  update public.shops set order_seq = order_seq + 1 where id = new.shop_id returning order_seq into new.no;
  new.created_by := coalesce(new.created_by, auth.uid());
  return new;
end $$;
create trigger orders_before_insert before insert on public.orders
  for each row execute function public.orders_before_insert();

-- Keep child rows on the same shop as their parent (stops cross-shop references).
create or replace function public.check_same_shop() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'orders' then
    if not exists (select 1 from public.customers where id = new.customer_id and shop_id = new.shop_id) then
      raise exception 'Customer belongs to another shop';
    end if;
    if new.karigar_id is not null and not exists (select 1 from public.karigars where id = new.karigar_id and shop_id = new.shop_id) then
      raise exception 'Karigar belongs to another shop';
    end if;
  elsif tg_table_name = 'payments' then
    if not exists (select 1 from public.orders where id = new.order_id and shop_id = new.shop_id) then
      raise exception 'Order belongs to another shop';
    end if;
  end if;
  return new;
end $$;
create trigger orders_same_shop before insert or update on public.orders for each row execute function public.check_same_shop();
create trigger payments_same_shop before insert or update on public.payments for each row execute function public.check_same_shop();

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger customers_touch before update on public.customers for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------- RPCs
-- Create a shop for the signed-in user and make them the owner.
create or replace function public.create_shop(p_name text, p_phone text, p_city text, p_settings jsonb, p_slip_note text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Shop name required'; end if;
  insert into public.shops (name, phone, city, settings, slip_note, created_by)
    values (trim(p_name), coalesce(p_phone, ''), coalesce(p_city, ''), coalesce(p_settings, '{}'::jsonb), coalesce(p_slip_note, ''), auth.uid())
    returning id into v_id;
  insert into public.shop_members (shop_id, user_id, role) values (v_id, auth.uid(), 'owner');
  return v_id;
end $$;

-- Join every shop that invited the signed-in user's email, within each plan's user limit.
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
      delete from public.shop_invites where id = r.id;
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;

-- Members of a shop with their emails (for the staff page).
create or replace function public.shop_members_list(p_shop uuid)
returns table (user_id uuid, email text, full_name text, role text)
language sql stable security definer set search_path = public as $$
  select m.user_id, p.email, p.full_name, m.role
  from public.shop_members m join public.profiles p on p.id = m.user_id
  where m.shop_id = p_shop and public.is_member(p_shop)
  order by m.created_at
$$;

-- Public order tracking for the QR code on the slip. Reveals only what the customer already knows.
create or replace function public.get_track(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'shop_name', s.name, 'shop_phone', s.phone, 'no', o.no, 'status', o.status,
    'delivery_date', o.delivery_date, 'customer_first_name', split_part(c.name, ' ', 1),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('garment', i->>'garment', 'qty', (i->>'qty')::int)), '[]'::jsonb) from jsonb_array_elements(o.items) i),
    'garments', s.settings->'garments',
    'total', greatest(0, (select coalesce(sum((i->>'qty')::numeric * (i->>'rate')::numeric), 0) from jsonb_array_elements(o.items) i) - o.discount),
    'paid', (select coalesce(sum(amount), 0) from public.payments p where p.order_id = o.id)
  )
  from public.orders o join public.shops s on s.id = o.shop_id join public.customers c on c.id = o.customer_id
  where o.track_code = p_code
$$;
grant execute on function public.get_track(text) to anon, authenticated;

-- Admin: list all shops with usage numbers.
create or replace function public.admin_list_shops()
returns table (id uuid, name text, phone text, city text, plan text, trial_ends_at timestamptz, paid_until timestamptz,
  suspended boolean, created_at timestamptz, owner_email text, members bigint, orders bigint, orders_30d bigint, revenue numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return query
  select s.id, s.name, s.phone, s.city, s.plan, s.trial_ends_at, s.paid_until, s.suspended, s.created_at,
    (select p.email from public.shop_members m join public.profiles p on p.id = m.user_id where m.shop_id = s.id and m.role = 'owner' limit 1),
    (select count(*) from public.shop_members m where m.shop_id = s.id),
    (select count(*) from public.orders o where o.shop_id = s.id),
    (select count(*) from public.orders o where o.shop_id = s.id and o.created_at > now() - interval '30 days'),
    (select coalesce(sum(sp.amount), 0) from public.subscription_payments sp where sp.shop_id = s.id and sp.status = 'paid')
  from public.shops s order by s.created_at desc;
end $$;

-- Admin: change a shop's plan, extend it, or suspend it. Also records a manual payment when an amount is given.
create or replace function public.admin_update_shop(p_shop uuid, p_plan text, p_extend_days integer, p_suspended boolean, p_amount numeric default 0)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  update public.shops set
    plan = coalesce(p_plan, plan),
    suspended = coalesce(p_suspended, suspended),
    paid_until = case when coalesce(p_extend_days, 0) > 0
      then greatest(coalesce(paid_until, now()), now()) + make_interval(days => p_extend_days) else paid_until end
  where id = p_shop;
  if coalesce(p_amount, 0) > 0 and p_plan in ('starter','pro','plus') then
    insert into public.subscription_payments (shop_id, gateway, plan, period, amount, status, txn_ref, paid_at, created_by)
    values (p_shop, 'manual', p_plan, case when p_extend_days >= 300 then 'yearly' else 'monthly' end, p_amount, 'paid',
      'MAN' || to_char(now(), 'YYYYMMDDHH24MISS') || substr(gen_random_uuid()::text, 1, 4), now(), auth.uid());
  end if;
end $$;

-- Called by the payment callback (service role only): mark paid and extend the plan exactly once.
create or replace function public.activate_subscription(p_txn_ref text, p_response jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
declare r public.subscription_payments;
begin
  select * into r from public.subscription_payments where txn_ref = p_txn_ref for update;
  if not found then return false; end if;
  if r.status = 'paid' then return true; end if;
  update public.subscription_payments set status = 'paid', paid_at = now(), gateway_response = p_response where id = r.id;
  update public.shops set plan = r.plan,
    paid_until = greatest(coalesce(paid_until, now()), now()) + (case when r.period = 'yearly' then interval '365 days' else interval '30 days' end)
  where id = r.shop_id;
  return true;
end $$;
revoke execute on function public.activate_subscription(text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------- grants
-- Explicit, so the result is the same whichever role runs this file (Supabase Cloud or self-hosted).
-- Row Level Security below decides which rows each role may actually touch.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant select on all tables in schema public to anon;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;
grant execute on function public.get_track(text) to anon;
revoke execute on function public.activate_subscription(text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------- RLS
alter table public.profiles enable row level security;
alter table public.shops enable row level security;
alter table public.shop_members enable row level security;
alter table public.shop_invites enable row level security;
alter table public.customers enable row level security;
alter table public.karigars enable row level security;
alter table public.orders enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.subscription_payments enable row level security;

create policy "own profile" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "update own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

create policy "members read shop" on public.shops for select using (public.is_member(id) or public.is_admin());
create policy "managers edit shop" on public.shops for update
  using (public.member_role(id) in ('owner','manager')) with check (public.member_role(id) in ('owner','manager'));
-- Members may only change shop details, never plan, dates or suspension.
revoke update on public.shops from authenticated;
grant update (name, phone, address, city, slip_note, settings) on public.shops to authenticated;

create policy "members read members" on public.shop_members for select using (public.is_member(shop_id) or public.is_admin());
create policy "owner removes members" on public.shop_members for delete
  using (public.member_role(shop_id) = 'owner' and user_id <> auth.uid());
create policy "owner changes roles" on public.shop_members for update
  using (public.member_role(shop_id) = 'owner' and user_id <> auth.uid()) with check (role in ('manager','staff'));

create policy "managers read invites" on public.shop_invites for select using (public.member_role(shop_id) in ('owner','manager'));
create policy "managers invite" on public.shop_invites for insert with check (public.member_role(shop_id) in ('owner','manager') and public.shop_active(shop_id));
create policy "managers delete invites" on public.shop_invites for delete using (public.member_role(shop_id) in ('owner','manager'));

-- Customers, karigars, orders: every member reads; members write while the shop is active.
create policy "read" on public.customers for select using (public.is_member(shop_id));
create policy "insert" on public.customers for insert with check (public.can_write(shop_id));
create policy "update" on public.customers for update using (public.can_write(shop_id)) with check (public.can_write(shop_id));
create policy "delete" on public.customers for delete using (public.can_write(shop_id) and public.member_role(shop_id) in ('owner','manager'));

create policy "read" on public.karigars for select using (public.is_member(shop_id));
create policy "write" on public.karigars for insert with check (public.can_write(shop_id) and public.member_role(shop_id) in ('owner','manager'));
create policy "update" on public.karigars for update using (public.can_write(shop_id) and public.member_role(shop_id) in ('owner','manager'));
create policy "delete" on public.karigars for delete using (public.can_write(shop_id) and public.member_role(shop_id) in ('owner','manager'));

create policy "read" on public.orders for select using (public.is_member(shop_id));
create policy "insert" on public.orders for insert with check (public.can_write(shop_id));
create policy "update" on public.orders for update using (public.can_write(shop_id)) with check (public.can_write(shop_id));
create policy "delete" on public.orders for delete using (public.can_write(shop_id) and public.member_role(shop_id) in ('owner','manager'));

create policy "read" on public.payments for select using (public.is_member(shop_id));
create policy "insert" on public.payments for insert with check (public.can_write(shop_id));
create policy "delete" on public.payments for delete using (public.can_write(shop_id) and public.member_role(shop_id) in ('owner','manager'));

-- Expenses are private to owners and managers.
create policy "managers read" on public.expenses for select using (public.member_role(shop_id) in ('owner','manager'));
create policy "managers insert" on public.expenses for insert with check (public.can_write(shop_id) and public.member_role(shop_id) in ('owner','manager'));
create policy "managers delete" on public.expenses for delete using (public.can_write(shop_id) and public.member_role(shop_id) in ('owner','manager'));

create policy "owner reads" on public.subscription_payments for select using (public.member_role(shop_id) = 'owner' or public.is_admin());

-- ---------------------------------------------------------------- storage for design photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('designs', 'designs', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "members upload designs" on storage.objects for insert to authenticated
  with check (bucket_id = 'designs' and public.can_write(((storage.foldername(name))[1])::uuid));
create policy "members delete designs" on storage.objects for delete to authenticated
  using (bucket_id = 'designs' and public.is_member(((storage.foldername(name))[1])::uuid));
