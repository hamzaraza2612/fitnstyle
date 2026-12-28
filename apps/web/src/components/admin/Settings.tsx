'use client';
import { useEffect, useState } from 'react';
import { DEFAULT_PLATFORM, loadPlatform, setPlatformCache, type FeatureKey, type PlatformSettings } from '@/lib/platform';
import { money, rpc } from './util';

const FEATURE_INFO: [FeatureKey, string, string][] = [
  ['scan', 'Scan slips with the camera', 'Scan slip button on the dashboard and orders page; opens the order from the barcode or QR.'],
  ['barcode', 'Barcode on slips', 'Order number as a barcode on slips and the A4 invoice.'],
  ['slip_58', '58 mm slips', 'Shops can choose 58 mm thermal paper as well as 80 mm.'],
  ['invoice_a4', 'A4 invoice', 'Full-page invoice button on every order.'],
  ['family', 'Family profiles', 'Sons, brothers and others under one customer, each with their own measurements.'],
  ['measure_history', 'Measurement history', 'Earlier measurements list in the customer form.'],
  ['rush', 'Rush orders', 'Rush tick, badge, filter and dashboard counter.'],
  ['cash_drawer', 'Cash drawer report', 'Money received by method for any dates, on the Reports page.'],
  ['karigar_wages', 'Karigar wages', 'Advances, wage payouts, money still to pay and the job sheet.'],
  ['karigar_login', 'Karigar logins', 'Shops can invite a karigar who sees only their own work. New karigar invites are refused when off.'],
  ['stock', 'Stock and counter sales', 'Stock page and sales. New items and sales are refused when off.'],
  ['branches', 'Branches', 'Branches page and Add branch.'],
  ['offline', 'Offline mode', 'App opens and saves work without internet, then syncs.'],
  ['phone_login', 'Mobile number + PIN login', 'Sign up and log in with 03XX number and a 6-digit PIN. Turned off, PIN logins stop working.'],
  ['order_email', 'Order emails to customers', 'Shops can email customers when an order is booked or ready (needs SMTP).'],
  ['import', 'Excel / CSV import', 'Import customers from a spreadsheet in Settings.'],
  ['backup_restore', 'Backup and restore', 'Download a full backup and restore it in Settings. Restore is refused when off.'],
];

const PLAN_NAMES: Record<string, string> = { basic: 'Basic', starter: 'Starter', pro: 'Pro', plus: 'Shop Plus' };

/** Everything the owner can change for the whole platform. */
export function Settings() {
  const [s, setS] = useState<PlatformSettings | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void loadPlatform(true).then((x) => setS(JSON.parse(JSON.stringify(x)))); }, []);
  if (!s) return <p className="sub">Loading…</p>;

  const num = (v: string) => (v.trim() === '' ? null : Math.max(0, Math.round(Number(v)) || 0));
  const months = s.yearly_months || 10;
  const plan = (k: string) => ({ ...DEFAULT_PLATFORM.plans[k as 'pro'], ...(s.plans[k as 'pro'] || {}) });
  // Yearly price is always worked out from the monthly price: monthly × months charged.
  const setPlan = (k: string, f: string, v: string) => {
    const cur = plan(k);
    const next = f === 'monthly' ? { ...cur, monthly: Number(v.replace(/\D/g, '')) || 0, yearly: (Number(v.replace(/\D/g, '')) || 0) * months } : { ...cur, [f]: num(v) };
    setS({ ...s, plans: { ...s.plans, [k]: next } });
  };
  const setFlag = (k: string, f: 'visible' | 'highlight', v: boolean) => {
    const plans = { ...s.plans } as PlatformSettings['plans'];
    if (f === 'highlight' && v) (Object.keys(plans) as (keyof typeof plans)[]).forEach((x) => { plans[x] = { ...plan(x), highlight: false }; });
    plans[k as 'pro'] = { ...plan(k), ...(plans[k as 'pro'] || {}), [f]: v };
    setS({ ...s, plans });
  };
  const setName = (k: string, f: 'name_en' | 'name_ur', v: string) => setS({ ...s, plans: { ...s.plans, [k]: { ...plan(k), [f]: v } } });
  const setMonths = (v: string) => {
    const m = Math.min(12, Math.max(1, Number(v) || 10));
    const plans = Object.fromEntries(Object.keys(s.plans).map((k) => [k, { ...plan(k), yearly: plan(k).monthly * m }])) as PlatformSettings['plans'];
    setS({ ...s, yearly_months: m, plans });
  };
  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const saved = await rpc<PlatformSettings>('admin_save_settings', { p_data: s });
      setPlatformCache({ ...DEFAULT_PLATFORM, ...saved });
      setS(saved);
      setMsg({ ok: true, t: 'Saved. The website, billing page and all shops use these settings now.' });
    } catch (e) { setMsg({ ok: false, t: (e as Error).message }); }
    setBusy(false);
  };

  return (
    <div className="aform">
      {msg && <p className={`banner ${msg.ok ? 'ok' : 'bad'}`}>{msg.t}</p>}

      <section className="panel">
        <div className="panel-head"><h2>Plans and prices</h2></div>
        <div className="panel-body scroll">
          <div className="field ym"><label htmlFor="st-ym">Yearly price = monthly price ×</label>
            <span className="row-gap"><input id="st-ym" inputMode="numeric" value={months} onChange={(e) => setMonths(e.target.value)} /> months <span className="hint">({12 - months > 0 ? `${12 - months} months free` : 'no discount'})</span></span></div>
          <table className="atable slim plantable">
            <thead><tr><th>Show</th><th>Popular</th><th>Plan</th><th>Name (English)</th><th>Name (Urdu)</th><th>Monthly (Rs)</th><th>Yearly (Rs)</th><th>Users</th><th>Orders a month</th></tr></thead>
            <tbody>
              {(['basic', 'starter', 'pro', 'plus'] as const).map((k) => {
                const p = plan(k);
                return (
                  <tr key={k} className={p.visible === false ? 'dim' : ''}>
                    <td><input type="checkbox" aria-label={`Show ${PLAN_NAMES[k]}`} checked={p.visible !== false} onChange={(e) => setFlag(k, 'visible', e.target.checked)} /></td>
                    <td><input type="radio" name="popular" aria-label={`${PLAN_NAMES[k]} most popular`} checked={!!p.highlight} onChange={() => setFlag(k, 'highlight', true)} /></td>
                    <td><b>{PLAN_NAMES[k]}</b></td>
                    <td><input aria-label={`${PLAN_NAMES[k]} name`} value={p.name_en || ''} placeholder={PLAN_NAMES[k]} onChange={(e) => setName(k, 'name_en', e.target.value)} /></td>
                    <td><input aria-label={`${PLAN_NAMES[k]} Urdu name`} dir="rtl" value={p.name_ur || ''} onChange={(e) => setName(k, 'name_ur', e.target.value)} /></td>
                    <td><input aria-label={`${PLAN_NAMES[k]} monthly price`} inputMode="numeric" value={p.monthly} onChange={(e) => setPlan(k, 'monthly', e.target.value)} /></td>
                    <td><b className="num">{money(p.monthly * months)}</b></td>
                    <td><input aria-label={`${PLAN_NAMES[k]} users`} inputMode="numeric" placeholder="Unlimited" value={p.max_users ?? ''} onChange={(e) => setPlan(k, 'max_users', e.target.value)} /></td>
                    <td><input aria-label={`${PLAN_NAMES[k]} orders`} inputMode="numeric" placeholder="Unlimited" value={p.max_orders ?? ''} onChange={(e) => setPlan(k, 'max_orders', e.target.value)} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="hint">Untick Show to hide a plan from the website and billing page; shops already on it keep it and can renew. Leave users or orders empty for unlimited. Every plan has every feature; plans differ only in users and orders. New prices apply to the next payment.</p>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Trial and sign-ups</h2></div>
        <div className="panel-body agrid">
          <div className="field"><label htmlFor="st-td">Free trial length (days)</label><input id="st-td" inputMode="numeric" value={s.trial_days} onChange={(e) => setS({ ...s, trial_days: Number(e.target.value) || 0 })} /><span className="hint">For new shops. Existing trials keep their end date.</span></div>
          <div className="field"><label htmlFor="st-tu">Users allowed during the trial</label><input id="st-tu" inputMode="numeric" value={s.trial_max_users} onChange={(e) => setS({ ...s, trial_max_users: Number(e.target.value) || 1 })} /></div>
          <label className="check"><input type="checkbox" checked={s.signups_open} onChange={(e) => setS({ ...s, signups_open: e.target.checked })} /> New shops can sign up</label>
        </div>
      </section>

      <section className="panel" id="features">
        <div className="panel-head"><div><h2>Features</h2><p className="sub">Switch any part of FitNStyle on or off for every shop. A shop can still turn off barcodes, 58 mm slips and customer emails for itself.</p></div></div>
        <div className="panel-body featgrid">
          {FEATURE_INFO.map(([k, name, what]) => (
            <label key={k} className={`featrow ${s.features[k] ? 'on' : ''}`}>
              <input type="checkbox" checked={s.features[k] !== false} onChange={(e) => setS({ ...s, features: { ...s.features, [k]: e.target.checked } })} />
              <span><b>{name}</b><small>{what}</small></span>
            </label>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Free plan</h2></div>
        <div className="panel-body agrid">
          <label className="check"><input type="checkbox" checked={s.free_plan.on} onChange={(e) => setS({ ...s, free_plan: { ...s.free_plan, on: e.target.checked } })} /> Shops keep working for free after the trial, with small limits</label>
          <div className="field"><label htmlFor="st-fc">Customers allowed on the free plan</label><input id="st-fc" inputMode="numeric" value={s.free_plan.max_customers} onChange={(e) => setS({ ...s, free_plan: { ...s.free_plan, max_customers: Number(e.target.value) || 0 } })} /></div>
          <div className="field"><label htmlFor="st-fo">Orders a month on the free plan</label><input id="st-fo" inputMode="numeric" value={s.free_plan.max_orders} onChange={(e) => setS({ ...s, free_plan: { ...s.free_plan, max_orders: Number(e.target.value) || 0 } })} /></div>
          <span className="hint">Turned off, shops whose trial or plan has ended can only view their data until they pay.</span>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Announcement to every shop</h2></div>
        <div className="panel-body">
          <label className="check"><input type="checkbox" checked={s.announcement.on} onChange={(e) => setS({ ...s, announcement: { ...s.announcement, on: e.target.checked } })} /> Show this message at the top of the app for all shops</label>
          <div className="agrid">
            <div className="field"><label htmlFor="st-ae">Message in English</label><textarea id="st-ae" rows={2} value={s.announcement.en} onChange={(e) => setS({ ...s, announcement: { ...s.announcement, en: e.target.value } })} /></div>
            <div className="field"><label htmlFor="st-au">Message in Urdu</label><textarea id="st-au" rows={2} dir="rtl" lang="ur" value={s.announcement.ur} onChange={(e) => setS({ ...s, announcement: { ...s.announcement, ur: e.target.value } })} /></div>
          </div>
          <div className="field"><label htmlFor="st-at">Style</label><select id="st-at" value={s.announcement.tone} onChange={(e) => setS({ ...s, announcement: { ...s.announcement, tone: e.target.value as 'info' } })}><option value="info">Information (gold)</option><option value="warn">Warning (red)</option></select></div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Support</h2></div>
        <div className="panel-body">
          <div className="field"><label htmlFor="st-wa">Support WhatsApp number</label><input id="st-wa" dir="ltr" placeholder="923001234567" value={s.support_whatsapp} onChange={(e) => setS({ ...s, support_whatsapp: e.target.value })} /><span className="hint">Country code first, no + or spaces. Used for "Contact us on WhatsApp" on the website. Empty uses the number in the server settings.</span></div>
        </div>
      </section>

      <p className="hint">Payment gateway accounts (JazzCash, Easypaisa) and the email server are secrets, so they stay in the server&apos;s .env file. See docs/DOCKER.md.</p>
      <button className="btn primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save settings'}</button>
    </div>
  );
}
