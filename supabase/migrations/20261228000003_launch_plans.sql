-- Launch prices: two plans with every feature.
--   Basic      Rs 499 a month, 2 users, unlimited orders
--   Unlimited  Rs 999 a month, unlimited users and orders   (internal key 'starter')
-- Pro and Shop Plus are hidden (shops already on them keep them). Free plan and the 14-day trial are unchanged.
-- Yearly price = monthly x yearly_months (10 = 2 months free); the Owner console keeps them in step.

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
    "yearly_months": 10,
    "plans": {
      "basic":   { "monthly": 499,  "yearly": 4990,  "max_users": 2,    "max_orders": null, "visible": true,  "highlight": true,  "name_en": "Basic",     "name_ur": "بیسک" },
      "starter": { "monthly": 999,  "yearly": 9990,  "max_users": null, "max_orders": null, "visible": true,  "highlight": false, "name_en": "Unlimited", "name_ur": "ان لمیٹڈ" },
      "pro":     { "monthly": 1999, "yearly": 19990, "max_users": 5,    "max_orders": null, "visible": false, "highlight": false },
      "plus":    { "monthly": 2999, "yearly": 29990, "max_users": null, "max_orders": null, "visible": false, "highlight": false }
    }
  }'::jsonb
$$;

-- Apply the launch prices to the saved settings too (the owner can change all of it in Owner console → Settings).
update public.platform_settings set data = coalesce(data, '{}'::jsonb)
  || jsonb_build_object('yearly_months', 10)
  || jsonb_build_object('plans', coalesce(data->'plans', '{}'::jsonb) || jsonb_build_object(
       'basic',   coalesce(data->'plans'->'basic', '{}'::jsonb)   || '{"monthly": 499, "yearly": 4990, "max_users": 2, "max_orders": null, "visible": true, "highlight": true, "name_en": "Basic", "name_ur": "بیسک"}'::jsonb,
       'starter', coalesce(data->'plans'->'starter', '{}'::jsonb) || '{"monthly": 999, "yearly": 9990, "max_users": null, "max_orders": null, "visible": true, "highlight": false, "name_en": "Unlimited", "name_ur": "ان لمیٹڈ"}'::jsonb,
       'pro',     coalesce(data->'plans'->'pro', '{}'::jsonb)     || '{"visible": false, "highlight": false}'::jsonb,
       'plus',    coalesce(data->'plans'->'plus', '{}'::jsonb)    || '{"visible": false, "highlight": false}'::jsonb))
where id = 1;
