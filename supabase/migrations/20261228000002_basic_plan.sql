-- Basic plan: Rs 499 a month (Rs 4,990 a year), 1 user, 100 orders a month.
-- The free plan and the 14-day trial stay as they are.

alter table public.shops drop constraint if exists shops_plan_check;
alter table public.shops add constraint shops_plan_check check (plan in ('trial','basic','starter','pro','plus'));
alter table public.subscription_payments drop constraint if exists subscription_payments_plan_check;
alter table public.subscription_payments add constraint subscription_payments_plan_check check (plan in ('basic','starter','pro','plus'));

create or replace function public.platform_defaults() returns jsonb language sql immutable as $$
  select '{
    "trial_days": 14,
    "trial_max_users": 5,
    "signups_open": true,
    "support_whatsapp": "",
    "announcement": { "on": false, "tone": "info", "en": "", "ur": "" },
    "free_plan": { "on": true, "max_customers": 30, "max_orders": 30 },
    "features": {
      "barcode": true, "scan": true, "family": true, "measure_history": true, "rush": true,
      "invoice_a4": true, "slip_58": true, "cash_drawer": true, "karigar_wages": true, "karigar_login": true,
      "stock": true, "branches": true, "offline": true, "phone_login": true, "order_email": true,
      "import": true, "backup_restore": true
    },
    "marketing": { "meta_pixel_id": "", "meta_domain_verification": "", "whatsapp_button": true, "whatsapp_text": "Assalam o Alaikum, mujhe FitNStyle ke baare mein maloomat chahiye." },
    "plans": {
      "basic":   { "monthly": 499,  "yearly": 4990,  "max_users": 1,    "max_orders": 100 },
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
    'features', (d->'features') || coalesce(s->'features', '{}'::jsonb),
    'marketing', (d->'marketing') || coalesce(s->'marketing', '{}'::jsonb),
    'plans', jsonb_build_object(
      'basic',   (d->'plans'->'basic')   || coalesce(s->'plans'->'basic', '{}'::jsonb),
      'starter', (d->'plans'->'starter') || coalesce(s->'plans'->'starter', '{}'::jsonb),
      'pro',     (d->'plans'->'pro')     || coalesce(s->'plans'->'pro', '{}'::jsonb),
      'plus',    (d->'plans'->'plus')    || coalesce(s->'plans'->'plus', '{}'::jsonb)));
end $$;

create or replace function public.orders_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_plan text; v_count integer; v_limit integer; v_cfg jsonb;
begin
  if public.restoring() then return new; end if;
  v_plan := public.effective_plan(new.shop_id);
  v_cfg := public.platform_setting();
  v_limit := case when v_plan = 'free' then (v_cfg->'free_plan'->>'max_orders')::integer
                  when v_plan in ('basic','starter','pro','plus') then (v_cfg->'plans'->v_plan->>'max_orders')::integer end;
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
  if coalesce(p_amount, 0) > 0 and p_plan in ('basic','starter','pro','plus') then
    insert into public.subscription_payments (shop_id, gateway, plan, period, amount, status, txn_ref, paid_at, created_by)
    values (p_shop, 'manual', p_plan, case when p_extend_days >= 300 then 'yearly' else 'monthly' end, p_amount, 'paid',
      'MAN' || to_char(now(), 'YYYYMMDDHH24MISS') || substr(gen_random_uuid()::text, 1, 4), now(), auth.uid());
  end if;
  perform public.admin_log('manage_shop', 'shop', p_shop::text, coalesce(v_name, ''),
    jsonb_build_object('plan', p_plan, 'extend_days', p_extend_days, 'suspended', p_suspended, 'amount', p_amount));
end $$;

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
    'mrr', coalesce(sum((v_cfg->'plans'->plan->>'monthly')::numeric) filter (where not suspended and paid_until > now() and plan in ('basic','starter','pro','plus')), 0)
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

create or replace function public.admin_edit_shop(p_shop uuid, p_patch jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  perform public.admin_guard();
  if p_patch ? 'plan' and p_patch->>'plan' not in ('trial','basic','starter','pro','plus') then raise exception 'Unknown plan'; end if;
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

create or replace function public.admin_save_settings(p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  perform public.admin_guard();
  if jsonb_typeof(p_data) <> 'object' then raise exception 'Settings must be an object'; end if;
  if (p_data->>'trial_days')::integer < 0 or (p_data->>'trial_days')::integer > 365 then raise exception 'Trial days must be 0 to 365'; end if;
  foreach k in array array['basic','starter','pro','plus'] loop
    if (p_data->'plans'->k->>'monthly')::numeric < 0 or (p_data->'plans'->k->>'yearly')::numeric < 0 then raise exception 'Prices cannot be negative'; end if;
  end loop;
  update public.platform_settings set data = p_data, updated_at = now(), updated_by = auth.uid() where id = 1;
  perform public.admin_log('save_settings', 'settings', '1', 'Platform settings', p_data);
  return public.platform_setting();
end $$;
