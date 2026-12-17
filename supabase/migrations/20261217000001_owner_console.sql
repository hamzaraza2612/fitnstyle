-- FitNStyle owner console: platform settings, admin notes, an activity log, and admin functions
-- to see and manage every shop, user and payment.

-- ---------------------------------------------------------------- platform settings
-- One row of JSON. Prices and limits here drive the website, billing, invites and the order limit.
create table public.platform_settings (
  id integer primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
insert into public.platform_settings (id, data) values (1, '{}'::jsonb) on conflict do nothing;

create or replace function public.platform_defaults() returns jsonb language sql immutable as $$
  select '{
    "trial_days": 14,
    "trial_max_users": 5,
    "signups_open": true,
    "support_whatsapp": "",
    "announcement": { "on": false, "tone": "info", "en": "", "ur": "" },
    "plans": {
      "starter": { "monthly": 999,  "yearly": 9990,  "max_users": 1,    "max_orders": 300 },
      "pro":     { "monthly": 1999, "yearly": 19990, "max_users": 5,    "max_orders": null },
      "plus":    { "monthly": 2999, "yearly": 29990, "max_users": null, "max_orders": null }
    }
  }'::jsonb
$$;

-- Saved settings laid over the defaults (plans and the announcement are merged key by key).
create or replace function public.platform_setting() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d jsonb := public.platform_defaults(); s jsonb;
begin
  select data into s from public.platform_settings where id = 1;
  s := coalesce(s, '{}'::jsonb);
  return d || s || jsonb_build_object(
    'announcement', (d->'announcement') || coalesce(s->'announcement', '{}'::jsonb),
    'plans', jsonb_build_object(
      'starter', (d->'plans'->'starter') || coalesce(s->'plans'->'starter', '{}'::jsonb),
      'pro',     (d->'plans'->'pro')     || coalesce(s->'plans'->'pro', '{}'::jsonb),
      'plus',    (d->'plans'->'plus')    || coalesce(s->'plans'->'plus', '{}'::jsonb)));
end $$;

-- Public: the website and app read prices, limits, the announcement and the support number.
create or replace function public.get_platform_settings() returns jsonb
language sql stable security definer set search_path = public as $$ select public.platform_setting() $$;

-- ---------------------------------------------------------------- limits now come from the settings
create or replace function public.plan_user_limit(p_plan text) returns integer
language sql stable security definer set search_path = public as $$
  select case when p_plan = 'trial' then (public.platform_setting()->>'trial_max_users')::integer
              else (public.platform_setting()->'plans'->p_plan->>'max_users')::integer end
$$;

create or replace function public.orders_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_plan text; v_count integer; v_limit integer;
begin
  select plan into v_plan from public.shops where id = new.shop_id;
  v_limit := (public.platform_setting()->'plans'->v_plan->>'max_orders')::integer;
  if v_limit is not null then
    select count(*) into v_count from public.orders
      where shop_id = new.shop_id and created_at >= date_trunc('month', now());
    if v_count >= v_limit then
      raise exception 'ORDER_LIMIT' using hint = format('This plan allows %s orders per month', v_limit);
    end if;
  end if;
  update public.shops set order_seq = order_seq + 1 where id = new.shop_id returning order_seq into new.no;
  new.created_by := coalesce(new.created_by, auth.uid());
  return new;
end $$;

-- New shops get the trial length from the settings, and can be switched off.
create or replace function public.create_shop(p_name text, p_phone text, p_city text, p_settings jsonb, p_slip_note text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_cfg jsonb := public.platform_setting();
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Shop name required'; end if;
  if not coalesce((v_cfg->>'signups_open')::boolean, true) and not public.is_admin() then
    raise exception 'New shops are closed right now. Please contact FitNStyle on WhatsApp.';
  end if;
  insert into public.shops (name, phone, city, settings, slip_note, created_by, trial_ends_at)
    values (trim(p_name), coalesce(p_phone, ''), coalesce(p_city, ''), coalesce(p_settings, '{}'::jsonb), coalesce(p_slip_note, ''), auth.uid(),
            now() + make_interval(days => greatest(coalesce((v_cfg->>'trial_days')::integer, 14), 0)))
    returning id into v_id;
  insert into public.shop_members (shop_id, user_id, role) values (v_id, auth.uid(), 'owner');
  return v_id;
end $$;

-- ---------------------------------------------------------------- admin-only notes and activity log
create table public.admin_shop_notes (
  shop_id uuid primary key references public.shops(id) on delete cascade,
  notes text not null default '',
  updated_at timestamptz not null default now()
);

create table public.admin_audit (
  id bigserial primary key,
  at timestamptz not null default now(),
  admin_id uuid,
  admin_email text not null default '',
  action text not null,
  target_type text not null default '',
  target_id text not null default '',
  target_label text not null default '',
  details jsonb not null default '{}'::jsonb
);
create index on public.admin_audit (at desc);

create or replace function public.admin_log(p_action text, p_type text, p_id text, p_label text, p_details jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.admin_audit (admin_id, admin_email, action, target_type, target_id, target_label, details)
  values (auth.uid(), coalesce((select email from auth.users where id = auth.uid()), ''), p_action, p_type, coalesce(p_id, ''), coalesce(p_label, ''), coalesce(p_details, '{}'::jsonb));
$$;

create or replace function public.admin_guard() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
end $$;

-- ---------------------------------------------------------------- overview
create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v jsonb; v_cfg jsonb := public.platform_setting();
begin
  perform public.admin_guard();
  select jsonb_build_object(
    'shops', count(*),
    'paying', count(*) filter (where not suspended and paid_until > now()),
    'trial', count(*) filter (where not suspended and (paid_until is null or paid_until <= now()) and trial_ends_at > now()),
    'expired', count(*) filter (where not suspended and (paid_until is null or paid_until <= now()) and (trial_ends_at is null or trial_ends_at <= now())),
    'suspended', count(*) filter (where suspended),
    'new_7d', count(*) filter (where created_at > now() - interval '7 days'),
    'mrr', coalesce(sum((v_cfg->'plans'->plan->>'monthly')::numeric) filter (where not suspended and paid_until > now() and plan in ('starter','pro','plus')), 0)
  ) into v from public.shops;
  v := v || jsonb_build_object(
    'users', (select count(*) from auth.users),
    'users_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'customers', (select count(*) from public.customers),
    'orders', (select count(*) from public.orders),
    'orders_30d', (select count(*) from public.orders where created_at > now() - interval '30 days'),
    'revenue', (select coalesce(sum(amount), 0) from public.subscription_payments where status = 'paid'),
    'revenue_month', (select coalesce(sum(amount), 0) from public.subscription_payments where status = 'paid' and paid_at >= date_trunc('month', now())),
    'pending_payments', (select count(*) from public.subscription_payments where status = 'pending'),
    'signups', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'shops', (select count(*) from public.shops s where s.created_at::date = d::date)) order by d), '[]'::jsonb)
                from generate_series(current_date - 29, current_date, interval '1 day') d),
    'recent_shops', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
        select s.id, s.name, s.city, s.plan, s.created_at from public.shops s order by s.created_at desc limit 8) x),
    'recent_payments', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
        select sp.id, s.name as shop_name, sp.gateway, sp.plan, sp.period, sp.amount, sp.status, sp.created_at
          from public.subscription_payments sp join public.shops s on s.id = sp.shop_id order by sp.created_at desc limit 8) x));
  return v;
end $$;

-- ---------------------------------------------------------------- shops
drop function if exists public.admin_list_shops();
create or replace function public.admin_list_shops()
returns table (id uuid, name text, phone text, city text, address text, plan text, trial_ends_at timestamptz, paid_until timestamptz,
  suspended boolean, created_at timestamptz, owner_email text, owner_name text, members bigint, customers bigint, orders bigint,
  orders_30d bigint, revenue numeric, last_order_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return query
  select s.id, s.name, s.phone, s.city, s.address, s.plan, s.trial_ends_at, s.paid_until, s.suspended, s.created_at,
    o.email, o.full_name,
    (select count(*) from public.shop_members m where m.shop_id = s.id),
    (select count(*) from public.customers c where c.shop_id = s.id),
    (select count(*) from public.orders x where x.shop_id = s.id),
    (select count(*) from public.orders x where x.shop_id = s.id and x.created_at > now() - interval '30 days'),
    (select coalesce(sum(sp.amount), 0) from public.subscription_payments sp where sp.shop_id = s.id and sp.status = 'paid'),
    (select max(x.created_at) from public.orders x where x.shop_id = s.id)
  from public.shops s
  left join lateral (
    select p.email, p.full_name from public.shop_members m join public.profiles p on p.id = m.user_id
     where m.shop_id = s.id and m.role = 'owner' limit 1) o on true
  order by s.created_at desc;
end $$;

-- Everything about one shop. Each view is written to the activity log.
create or replace function public.admin_shop_detail(p_shop uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb; v_name text;
begin
  perform public.admin_guard();
  select name into v_name from public.shops where id = p_shop;
  if v_name is null then raise exception 'Shop not found'; end if;
  perform public.admin_log('view_shop', 'shop', p_shop::text, v_name);
  select jsonb_build_object(
    'shop', to_jsonb(s) - 'order_seq',
    'notes', coalesce((select notes from public.admin_shop_notes n where n.shop_id = s.id), ''),
    'members', (select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'email', u.email, 'full_name', p.full_name, 'role', m.role,
                  'joined', m.created_at, 'last_sign_in_at', u.last_sign_in_at, 'banned', coalesce(u.banned_until > now(), false)) order by m.created_at), '[]'::jsonb)
                from public.shop_members m join auth.users u on u.id = m.user_id left join public.profiles p on p.id = m.user_id where m.shop_id = s.id),
    'invites', (select coalesce(jsonb_agg(jsonb_build_object('email', i.email, 'role', i.role, 'created_at', i.created_at)), '[]'::jsonb)
                from public.shop_invites i where i.shop_id = s.id),
    'counts', jsonb_build_object(
       'customers', (select count(*) from public.customers c where c.shop_id = s.id),
       'orders', (select count(*) from public.orders o where o.shop_id = s.id),
       'open_orders', (select count(*) from public.orders o where o.shop_id = s.id and o.status <> 'delivered'),
       'karigars', (select count(*) from public.karigars k where k.shop_id = s.id),
       'received', (select coalesce(sum(amount), 0) from public.payments y where y.shop_id = s.id),
       'expenses', (select coalesce(sum(amount), 0) from public.expenses e where e.shop_id = s.id)),
    'customers', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
        select c.id, c.name, c.phone, c.address, c.notes, c.measurements, c.created_at,
               (select count(*) from public.orders o where o.customer_id = c.id) as orders
          from public.customers c where c.shop_id = s.id order by c.created_at desc limit 500) x),
    'orders', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
        select o.id, o.no, c.name as customer, o.status, o.booking_date, o.delivery_date, o.items, o.discount, o.notes, o.created_at,
               (select coalesce(sum((i->>'qty')::numeric * (i->>'rate')::numeric), 0) from jsonb_array_elements(o.items) i) - o.discount as total,
               (select coalesce(sum(amount), 0) from public.payments y where y.order_id = o.id) as paid,
               k.name as karigar
          from public.orders o join public.customers c on c.id = o.customer_id left join public.karigars k on k.id = o.karigar_id
         where o.shop_id = s.id order by o.created_at desc limit 500) x),
    'karigars', (select coalesce(jsonb_agg(to_jsonb(k) - 'shop_id' order by k.created_at), '[]'::jsonb) from public.karigars k where k.shop_id = s.id),
    'expenses', (select coalesce(jsonb_agg(x order by x.spent_on desc), '[]'::jsonb) from (
        select e.category, e.amount, e.spent_on, e.note from public.expenses e where e.shop_id = s.id order by e.spent_on desc limit 200) x),
    'subscriptions', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
        select sp.gateway, sp.plan, sp.period, sp.amount, sp.status, sp.txn_ref, sp.created_at, sp.paid_at
          from public.subscription_payments sp where sp.shop_id = s.id order by sp.created_at desc limit 100) x)
  ) into v from public.shops s where s.id = p_shop;
  return v;
end $$;

-- Edit any shop field the owner console offers. Only keys present in p_patch change.
create or replace function public.admin_edit_shop(p_shop uuid, p_patch jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  perform public.admin_guard();
  if p_patch ? 'plan' and p_patch->>'plan' not in ('trial','starter','pro','plus') then raise exception 'Unknown plan'; end if;
  update public.shops set
    name = case when p_patch ? 'name' and trim(p_patch->>'name') <> '' then trim(p_patch->>'name') else name end,
    phone = case when p_patch ? 'phone' then coalesce(p_patch->>'phone', '') else phone end,
    city = case when p_patch ? 'city' then coalesce(p_patch->>'city', '') else city end,
    address = case when p_patch ? 'address' then coalesce(p_patch->>'address', '') else address end,
    slip_note = case when p_patch ? 'slip_note' then coalesce(p_patch->>'slip_note', '') else slip_note end,
    plan = case when p_patch ? 'plan' then p_patch->>'plan' else plan end,
    trial_ends_at = case when p_patch ? 'trial_ends_at' then (p_patch->>'trial_ends_at')::timestamptz else trial_ends_at end,
    paid_until = case when p_patch ? 'paid_until' then (p_patch->>'paid_until')::timestamptz else paid_until end,
    suspended = case when p_patch ? 'suspended' then (p_patch->>'suspended')::boolean else suspended end
  where id = p_shop returning name into v_name;
  if v_name is null then raise exception 'Shop not found'; end if;
  if p_patch ? 'notes' then
    insert into public.admin_shop_notes (shop_id, notes, updated_at) values (p_shop, coalesce(p_patch->>'notes', ''), now())
      on conflict (shop_id) do update set notes = excluded.notes, updated_at = now();
  end if;
  perform public.admin_log('edit_shop', 'shop', p_shop::text, v_name, p_patch);
end $$;

-- The quick "Manage" action (plan, extend, suspend, manual payment) now also writes to the log.
create or replace function public.admin_update_shop(p_shop uuid, p_plan text, p_extend_days integer, p_suspended boolean, p_amount numeric default 0)
returns void language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  perform public.admin_guard();
  update public.shops set
    plan = coalesce(p_plan, plan),
    suspended = coalesce(p_suspended, suspended),
    paid_until = case when coalesce(p_extend_days, 0) > 0
      then greatest(coalesce(paid_until, now()), now()) + make_interval(days => p_extend_days) else paid_until end
  where id = p_shop returning name into v_name;
  if coalesce(p_amount, 0) > 0 and p_plan in ('starter','pro','plus') then
    insert into public.subscription_payments (shop_id, gateway, plan, period, amount, status, txn_ref, paid_at, created_by)
    values (p_shop, 'manual', p_plan, case when p_extend_days >= 300 then 'yearly' else 'monthly' end, p_amount, 'paid',
      'MAN' || to_char(now(), 'YYYYMMDDHH24MISS') || substr(gen_random_uuid()::text, 1, 4), now(), auth.uid());
  end if;
  perform public.admin_log('manage_shop', 'shop', p_shop::text, coalesce(v_name, ''),
    jsonb_build_object('plan', p_plan, 'extend_days', p_extend_days, 'suspended', p_suspended, 'amount', p_amount));
end $$;

-- ---------------------------------------------------------------- users
create or replace function public.admin_list_users()
returns table (id uuid, email text, full_name text, created_at timestamptz, last_sign_in_at timestamptz, email_confirmed_at timestamptz,
  banned boolean, is_admin boolean, shops jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return query
  select u.id, u.email::text, coalesce(p.full_name, ''), u.created_at, u.last_sign_in_at, u.email_confirmed_at,
    coalesce(u.banned_until > now(), false), coalesce(p.is_admin, false),
    (select coalesce(jsonb_agg(jsonb_build_object('shop_id', s.id, 'name', s.name, 'role', m.role) order by m.created_at), '[]'::jsonb)
       from public.shop_members m join public.shops s on s.id = m.shop_id where m.user_id = u.id)
  from auth.users u left join public.profiles p on p.id = u.id
  order by u.created_at desc;
end $$;

-- Make or remove an admin, block or unblock sign-in, or fix the display name.
create or replace function public.admin_set_user(p_user uuid, p_patch jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_email text;
begin
  perform public.admin_guard();
  select email into v_email from auth.users where id = p_user;
  if v_email is null then raise exception 'User not found'; end if;
  if p_user = auth.uid() and ((p_patch ? 'is_admin' and not (p_patch->>'is_admin')::boolean) or (p_patch ? 'banned' and (p_patch->>'banned')::boolean)) then
    raise exception 'You cannot remove your own admin access or block yourself';
  end if;
  if p_patch ? 'is_admin' then
    update public.profiles set is_admin = (p_patch->>'is_admin')::boolean where id = p_user;
  end if;
  if p_patch ? 'full_name' then
    update public.profiles set full_name = coalesce(p_patch->>'full_name', '') where id = p_user;
  end if;
  if p_patch ? 'banned' then
    update auth.users set banned_until = case when (p_patch->>'banned')::boolean then now() + interval '100 years' else null end where id = p_user;
    if (p_patch->>'banned')::boolean and to_regclass('auth.sessions') is not null then
      execute 'delete from auth.sessions where user_id = $1' using p_user;
    end if;
  end if;
  perform public.admin_log('edit_user', 'user', p_user::text, v_email, p_patch - 'password');
end $$;

-- Set a new password for a user (for a forgotten password). Signs them out everywhere.
create or replace function public.admin_set_password(p_user uuid, p_password text) returns void
language plpgsql security definer set search_path = public as $$
declare v_email text;
begin
  perform public.admin_guard();
  if length(coalesce(p_password, '')) < 8 then raise exception 'The password must have at least 8 characters'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
         email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now()
   where id = p_user returning email into v_email;
  if v_email is null then raise exception 'User not found'; end if;
  if p_user <> auth.uid() and to_regclass('auth.sessions') is not null then
    execute 'delete from auth.sessions where user_id = $1' using p_user;
  end if;
  perform public.admin_log('set_password', 'user', p_user::text, v_email);
end $$;

-- ---------------------------------------------------------------- payments
create or replace function public.admin_list_payments()
returns table (id uuid, shop_id uuid, shop_name text, gateway text, plan text, period text, amount numeric, status text,
  txn_ref text, created_at timestamptz, paid_at timestamptz, created_by_email text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return query
  select sp.id, sp.shop_id, s.name, sp.gateway, sp.plan, sp.period, sp.amount, sp.status, sp.txn_ref, sp.created_at, sp.paid_at,
         (select u.email::text from auth.users u where u.id = sp.created_by)
    from public.subscription_payments sp join public.shops s on s.id = sp.shop_id
   order by sp.created_at desc limit 2000;
end $$;

-- Confirm a payment by hand (e.g. money arrived but the gateway callback did not): marks it paid and extends the plan once.
create or replace function public.admin_confirm_payment(p_txn_ref text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_ok boolean;
begin
  perform public.admin_guard();
  v_ok := public.activate_subscription(p_txn_ref, jsonb_build_object('confirmed_by_admin', auth.uid(), 'at', now()));
  perform public.admin_log('confirm_payment', 'payment', p_txn_ref, p_txn_ref);
  return v_ok;
end $$;

-- ---------------------------------------------------------------- settings and log
create or replace function public.admin_save_settings(p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  perform public.admin_guard();
  if jsonb_typeof(p_data) <> 'object' then raise exception 'Settings must be an object'; end if;
  if (p_data->>'trial_days')::integer < 0 or (p_data->>'trial_days')::integer > 365 then raise exception 'Trial days must be 0 to 365'; end if;
  foreach k in array array['starter','pro','plus'] loop
    if (p_data->'plans'->k->>'monthly')::numeric < 0 or (p_data->'plans'->k->>'yearly')::numeric < 0 then raise exception 'Prices cannot be negative'; end if;
  end loop;
  update public.platform_settings set data = p_data, updated_at = now(), updated_by = auth.uid() where id = 1;
  perform public.admin_log('save_settings', 'settings', '1', 'Platform settings', p_data);
  return public.platform_setting();
end $$;

create or replace function public.admin_list_audit()
returns setof public.admin_audit language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return query select * from public.admin_audit order by at desc limit 1000;
end $$;

-- ---------------------------------------------------------------- access
alter table public.platform_settings enable row level security;
alter table public.admin_shop_notes enable row level security;
alter table public.admin_audit enable row level security;
create policy "anyone reads settings" on public.platform_settings for select using (true);
create policy "admins read notes" on public.admin_shop_notes for select using (public.is_admin());
create policy "admins read log" on public.admin_audit for select using (public.is_admin());

grant select on public.platform_settings to anon, authenticated;
revoke insert, update, delete on public.platform_settings, public.admin_shop_notes, public.admin_audit from anon, authenticated;
grant select on public.admin_shop_notes, public.admin_audit to authenticated;
grant all on public.platform_settings, public.admin_shop_notes, public.admin_audit to service_role;
grant usage, select on sequence public.admin_audit_id_seq to service_role;

grant execute on function public.get_platform_settings() to anon, authenticated;
grant execute on function public.platform_setting(), public.platform_defaults(), public.plan_user_limit(text) to anon, authenticated;
grant execute on function public.admin_overview(), public.admin_list_shops(), public.admin_shop_detail(uuid), public.admin_edit_shop(uuid, jsonb),
  public.admin_update_shop(uuid, text, integer, boolean, numeric), public.admin_list_users(), public.admin_set_user(uuid, jsonb),
  public.admin_set_password(uuid, text), public.admin_list_payments(), public.admin_confirm_payment(text), public.admin_save_settings(jsonb),
  public.admin_list_audit(), public.create_shop(text, text, text, jsonb, text) to authenticated;
revoke execute on function public.admin_log(text, text, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.admin_guard() from public, anon;
