'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { fmtDate, rs, type Plan } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { sb } from '@/lib/supabase';
import { PeriodToggle, PlanCards } from '@/components/PlanCards';
import { planName, usePlatform } from '@/lib/platform';
import { track } from '@/lib/track';

type Hist = { id: string; gateway: string; plan: string; period: string; amount: number; status: string; created_at: string };

/** Posts a hidden form to the gateway's hosted checkout page. */
function submitForm(action: string, fields: Record<string, string>) {
  const f = document.createElement('form');
  f.method = 'POST'; f.action = action;
  Object.entries(fields).forEach(([k, v]) => { const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; f.appendChild(i); });
  document.body.appendChild(f); f.submit();
}

function Billing() {
  const st = useStore();
  const platform = usePlatform();
  const { data, access, demo } = st;
  const { lang, t } = useLang();
  const sp = useSearchParams();
  const [period, setPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [busy, setBusy] = useState('');
  const [hist, setHist] = useState<Hist[]>([]);
  const pay = sp.get('pay');

  useEffect(() => {
    if (demo || st.role !== 'owner') return;
    sb().from('subscription_payments').select('*').eq('shop_id', data.shop.id).order('created_at', { ascending: false }).limit(24)
      .then(({ data: d }) => setHist((d as Hist[]) || []));
  }, [demo, st.role, data.shop.id]);

  const start = async (p: Plan, gateway: 'jazzcash' | 'easypaisa') => {
    if (demo) { st.toast(t('demo_banner'), true); return; }
    setBusy(p.key + gateway);
    try {
      const { data: s } = await sb().auth.getSession();
      track('InitiateCheckout', { currency: 'PKR', value: period === 'yearly' ? p.yearly : p.monthly, content_name: `${p.key} ${period}` });
      const r = await fetch(`/api/pay/${gateway}/start`, {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${s.session?.access_token || ''}` },
        body: JSON.stringify({ shopId: data.shop.id, plan: p.key, period }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'failed');
      submitForm(j.action, j.fields);
    } catch (e) {
      st.toast(t('error_generic') + ' ' + (e as Error).message, true);
      setBusy('');
    }
  };

  if (!st.canManage) return <div className="empty">—</div>;
  const status = access.mode === 'trial' ? t('trial_left', { n: access.daysLeft }) : access.mode === 'paid' ? t('paid_until', { d: fmtDate(data.shop.paid_until, lang, true) })
    : access.mode === 'free' ? t('free_mode', { c: platform.free_plan.max_customers, o: platform.free_plan.max_orders }) : t('expired_banner');

  return (
    <>
      <div className="page-head"><div><h1>{t('billing_title')}</h1><p className="sub">{t('plan_current')}: <b>{access.mode === 'free' ? t('plan_free') : planName(platform, data.shop.plan, lang, t(`plan_${data.shop.plan}`))}</b> · {status}</p></div></div>
      {pay === 'ok' && <div className="banner ok">{t('pay_success')}</div>}
      {pay === 'failed' && <div className="banner bad">{t('pay_failed')}</div>}
      <PeriodToggle period={period} setPeriod={setPeriod} />
      <PlanCards period={period} current={access.mode === 'paid' ? data.shop.plan : access.mode === 'free' ? 'free' : undefined} free={access.mode === 'free' ? <span className="pill ok">{t('plan_yours')}</span> : undefined} action={(p) => (
        <>
          <button className="btn jc" disabled={!!busy} onClick={() => start(p, 'jazzcash')}>{busy === p.key + 'jazzcash' ? t('loading') : t('pay_jazzcash')}</button>
          <button className="btn ep" disabled={!!busy} onClick={() => start(p, 'easypaisa')}>{busy === p.key + 'easypaisa' ? t('loading') : t('pay_easypaisa')}</button>
        </>
      )} />
      <p className="hint center">{t('pay_note')}</p>
      {hist.length > 0 && (
        <section className="panel">
          <div className="panel-head"><h2>{t('pay_history_title')}</h2></div>
          <div className="list">
            {hist.map((h) => (
              <div key={h.id} className="row compact static">
                <span className="r-main"><strong>{planName(platform, h.plan, lang, t(`plan_${h.plan}` as 'plan_pro'))} · {t(h.period as 'monthly')}</strong><small>{fmtDate(h.created_at, lang, true)} · {h.gateway}</small></span>
                <span className="r-amt num">{rs(h.amount)} <span className={`pill ${h.status === 'paid' ? 's-ready' : h.status === 'failed' ? 's-late' : 's-cutting'}`}>{h.status}</span></span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export default function Page() { return <Suspense><Billing /></Suspense>; }
