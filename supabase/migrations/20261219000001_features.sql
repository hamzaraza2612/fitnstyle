-- Owner console: switch each feature on or off for every shop.
-- Everything starts on. Saved settings only need the keys that differ.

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
    'features', (d->'features') || coalesce(s->'features', '{}'::jsonb),
    'plans', jsonb_build_object(
      'starter', (d->'plans'->'starter') || coalesce(s->'plans'->'starter', '{}'::jsonb),
      'pro',     (d->'plans'->'pro')     || coalesce(s->'plans'->'pro', '{}'::jsonb),
      'plus',    (d->'plans'->'plus')    || coalesce(s->'plans'->'plus', '{}'::jsonb)));
end $$;

create or replace function public.feature_on(p_key text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((public.platform_setting()->'features'->>p_key)::boolean, true)
$$;

-- Turned off features are refused by the database too, not only hidden in the app.
create or replace function public.karigar_invite_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role = 'karigar' and not public.feature_on('karigar_login') then
    raise exception 'Karigar logins are turned off';
  end if;
  return new;
end $$;
drop trigger if exists karigar_invite_guard on public.shop_invites;
create trigger karigar_invite_guard before insert on public.shop_invites for each row execute function public.karigar_invite_guard();

create or replace function public.stock_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.restoring() and not public.feature_on('stock') then raise exception 'Stock and sales are turned off'; end if;
  return new;
end $$;
drop trigger if exists stock_guard on public.inventory_items;
create trigger stock_guard before insert on public.inventory_items for each row execute function public.stock_guard();
drop trigger if exists stock_guard on public.sales;
create trigger stock_guard before insert on public.sales for each row execute function public.stock_guard();

-- Restore: the old function keeps its body under a private name; the public one checks the switch first.
alter function public.restore_backup(uuid, jsonb, boolean) rename to restore_backup_run;
revoke execute on function public.restore_backup_run(uuid, jsonb, boolean) from public, anon, authenticated;
create function public.restore_backup(p_shop uuid, p_data jsonb, p_replace boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.feature_on('backup_restore') then raise exception 'Restore is turned off'; end if;
  return public.restore_backup_run(p_shop, p_data, p_replace);
end $$;
grant execute on function public.restore_backup(uuid, jsonb, boolean) to authenticated;
grant execute on function public.feature_on(text) to anon, authenticated;
