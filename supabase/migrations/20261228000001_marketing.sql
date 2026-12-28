-- Marketing: Meta (Facebook / Instagram) Pixel settings in the Owner console, and where each new shop came from.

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
      'starter', (d->'plans'->'starter') || coalesce(s->'plans'->'starter', '{}'::jsonb),
      'pro',     (d->'plans'->'pro')     || coalesce(s->'plans'->'pro', '{}'::jsonb),
      'plus',    (d->'plans'->'plus')    || coalesce(s->'plans'->'plus', '{}'::jsonb)));
end $$;


-- Where a shop came from: utm_source, utm_medium, utm_campaign, utm_content, utm_term, fbclid, landing page, referrer.
alter table public.shops add column if not exists signup_source jsonb not null default '{}'::jsonb;

-- Saved once, by the owner, right after the shop is created.
create or replace function public.set_signup_source(p_shop uuid, p_source jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare clean jsonb := '{}'::jsonb; k text;
begin
  if not exists (select 1 from public.shop_members where shop_id = p_shop and user_id = auth.uid() and role = 'owner') then
    raise exception 'Only the owner';
  end if;
  if jsonb_typeof(p_source) <> 'object' then return; end if;
  foreach k in array array['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','landing','referrer','at'] loop
    if p_source ? k then clean := clean || jsonb_build_object(k, left(p_source->>k, 300)); end if;
  end loop;
  update public.shops set signup_source = clean where id = p_shop and signup_source = '{}'::jsonb;
end $$;
grant execute on function public.set_signup_source(uuid, jsonb) to authenticated;

-- Owner console → Marketing: sign-ups and paying shops per source / campaign.
create or replace function public.admin_marketing(p_days integer default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return coalesce((
    select jsonb_agg(row_to_json(x) order by x.shops desc) from (
      select coalesce(nullif(s.signup_source->>'utm_source', ''), case when s.signup_source ? 'fbclid' then 'facebook' when s.signup_source->>'referrer' <> '' then 'referral' else 'direct' end) as source,
             coalesce(nullif(s.signup_source->>'utm_campaign', ''), '—') as campaign,
             count(*)::int as shops,
             count(*) filter (where exists (select 1 from public.subscription_payments p where p.shop_id = s.id and p.status = 'paid'))::int as paying,
             coalesce(sum((select sum(p.amount) from public.subscription_payments p where p.shop_id = s.id and p.status = 'paid')), 0)::numeric as revenue
      from public.shops s
      where s.created_at >= now() - make_interval(days => greatest(1, least(p_days, 3650)))
      group by 1, 2
    ) x), '[]'::jsonb);
end $$;
grant execute on function public.admin_marketing(integer) to authenticated;
