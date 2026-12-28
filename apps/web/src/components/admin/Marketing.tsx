'use client';
import { useEffect, useState } from 'react';
import { DEFAULT_PLATFORM, loadPlatform, setPlatformCache, type PlatformSettings } from '@/lib/platform';
import { publicConfig } from '@/lib/supabase';
import { downloadCsv, money, rpc } from './util';

type Row = { source: string; campaign: string; shops: number; paying: number; revenue: number };

/** Meta ads set-up and which ads bring shops. */
export function Marketing() {
  const [s, setS] = useState<PlatformSettings | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [days, setDays] = useState(30);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void loadPlatform(true).then((x) => setS(JSON.parse(JSON.stringify(x)))); }, []);
  useEffect(() => { setRows(null); rpc<Row[]>('admin_marketing', { p_days: days }).then(setRows).catch((e) => setMsg({ ok: false, t: (e as Error).message })); }, [days]);
  if (!s) return <p className="sub">Loading…</p>;
  const m = s.marketing;
  const set = (k: keyof PlatformSettings['marketing'], v: string | boolean) => setS({ ...s, marketing: { ...m, [k]: v } });
  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const saved = await rpc<PlatformSettings>('admin_save_settings', { p_data: { ...s, marketing: { ...m, meta_pixel_id: m.meta_pixel_id.replace(/\D/g, ''), meta_domain_verification: m.meta_domain_verification.trim() } } });
      setPlatformCache({ ...DEFAULT_PLATFORM, ...saved });
      setS(saved);
      setMsg({ ok: true, t: 'Saved. The Pixel runs on the website within a minute.' });
    } catch (e) { setMsg({ ok: false, t: (e as Error).message }); }
    setBusy(false);
  };
  const site = publicConfig().siteUrl;
  const tot = (rows || []).reduce((a, r) => ({ shops: a.shops + r.shops, paying: a.paying + r.paying, revenue: a.revenue + Number(r.revenue) }), { shops: 0, paying: 0, revenue: 0 });
  const adUrl = `${site}/start?utm_source=facebook&utm_medium=paid&utm_campaign=CAMPAIGN_NAME&utm_content={{ad.name}}`;

  return (
    <div className="aform">
      {msg && <p className={`banner ${msg.ok ? 'ok' : 'bad'}`}>{msg.t}</p>}

      <section className="panel">
        <div className="panel-head"><div><h2>Meta ads (Facebook and Instagram)</h2><p className="sub">Paste your Pixel ID and FitNStyle sends visits, sign-ups, trials and payments to Meta, so your ads learn who signs up and pays.</p></div></div>
        <div className="panel-body agrid">
          <div className="field"><label htmlFor="mk-px">Meta Pixel ID (Events Manager → Data sources)</label><input id="mk-px" inputMode="numeric" placeholder="e.g. 1234567890123456" value={m.meta_pixel_id} onChange={(e) => set('meta_pixel_id', e.target.value)} /></div>
          <div className="field"><label htmlFor="mk-dv">Domain verification code (Business settings → Domains → Meta-tag)</label><input id="mk-dv" placeholder="the content=&quot;…&quot; part only" value={m.meta_domain_verification} onChange={(e) => set('meta_domain_verification', e.target.value)} /></div>
          <p className="hint">Server events (Conversions API) also need <code>META_CAPI_TOKEN</code> in the server&apos;s <code>.env</code>. Payments are reported from the server, so they count even if the phone blocks the Pixel.</p>
          <p className="hint">Events sent: PageView, ViewContent (pricing, demo), Lead (sign-up button), Contact (WhatsApp), CompleteRegistration, StartTrial, InitiateCheckout, Purchase (value in PKR).</p>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head"><h2>WhatsApp button on the website</h2></div>
        <div className="panel-body agrid">
          <label className="check"><input type="checkbox" checked={m.whatsapp_button !== false} onChange={(e) => set('whatsapp_button', e.target.checked)} /> Show the green WhatsApp button on the website and the ads page</label>
          <div className="field"><label htmlFor="mk-wt">First message the visitor sends</label><input id="mk-wt" value={m.whatsapp_text} onChange={(e) => set('whatsapp_text', e.target.value)} /></div>
          <span className="hint">The number is the support WhatsApp in Settings.</span>
        </div>
      </section>
      <div className="aform-foot"><button className="btn primary" disabled={busy} onClick={save}>Save marketing</button></div>

      <section className="panel">
        <div className="panel-head"><div><h2>Ad link</h2><p className="sub">Use this as the website URL of every ad. The ads page is made for phones and sign-up in one tap.</p></div></div>
        <div className="panel-body"><code className="adurl">{adUrl}</code>
          <p className="hint">Replace CAMPAIGN_NAME (for example eid-lahore). Meta fills in the ad name by itself.</p></div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div><h2>Where new shops came from</h2><p className="sub">{tot.shops} shops, {tot.paying} paying, {money(tot.revenue)} paid in the last {days} days</p></div>
          <div className="row-gap">
            <select aria-label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option><option value={365}>1 year</option></select>
            <button className="btn sm" onClick={() => rows && downloadCsv(`fitnstyle-sources-${days}d.csv`, rows)}>CSV</button>
          </div>
        </div>
        <div className="panel-body scroll">
          <table className="atable">
            <thead><tr><th>Source</th><th>Campaign</th><th>New shops</th><th>Paying</th><th>Conversion</th><th>Revenue</th></tr></thead>
            <tbody>
              {(rows || []).map((r) => (
                <tr key={r.source + r.campaign}><td><b>{r.source}</b></td><td>{r.campaign}</td><td>{r.shops}</td><td>{r.paying}</td><td>{r.shops ? Math.round((r.paying / r.shops) * 100) : 0}%</td><td>{money(r.revenue)}</td></tr>
              ))}
              {rows && !rows.length && <tr><td colSpan={6} className="sub">No new shops in this period yet.</td></tr>}
              {!rows && <tr><td colSpan={6} className="sub">Loading…</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
