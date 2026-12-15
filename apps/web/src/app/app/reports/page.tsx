'use client';
import { useState } from 'react';
import { inRange, karigarStats, monthRange, orderDue, orderTotal, rs } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';

export default function Reports() {
  const { data, canManage } = useStore();
  const { lang, t } = useLang();
  const [off, setOff] = useState(0);
  if (!canManage) return <div className="empty">—</div>;
  const r = monthRange(off);
  const label = r.date.toLocaleDateString(lang === 'ur' ? 'ur-PK' : 'en-GB', { month: 'long', year: 'numeric' });
  const booked = data.orders.filter((o) => inRange(o.booking_date, r));
  const value = booked.reduce((s, o) => s + orderTotal(o), 0);
  const received = data.payments.filter((p) => inRange(p.paid_on, r)).reduce((s, p) => s + p.amount, 0);
  const delivered = data.orders.filter((o) => o.status === 'delivered' && inRange(o.delivered_at || o.delivery_date, r)).length;
  const expenses = data.expenses.filter((e) => inRange(e.spent_on, r)).reduce((s, e) => s + e.amount, 0);
  const owed = data.orders.reduce((s, o) => s + orderDue(o, data.payments), 0);
  const G = data.shop.settings.garments;
  const by = G.map((g) => {
    let n = 0, v = 0;
    booked.forEach((o) => o.items.forEach((i) => { if (i.garment === g.key) { n += Number(i.qty); v += i.qty * i.rate; } }));
    return { g, n, v };
  }).filter((x) => x.n > 0 || x.g.active);
  const max = Math.max(1, ...by.map((x) => x.v));
  const ks = data.karigars.map((k) => ({ k, s: karigarStats(k.id, data.orders, k.rates, r) }));
  const kpay = ks.reduce((s, x) => s + x.s.pay, 0);
  const net = received - expenses - kpay;

  return (
    <>
      <div className="page-head">
        <div><h1>{t('reports_title')}</h1><p className="sub">{t('reports_sub')}</p></div>
        <div className="monthnav">
          <button className="btn sm" onClick={() => setOff(off - 1)} aria-label={t('prev_month')}>‹</button><b>{label}</b>
          <button className="btn sm" disabled={off >= 0} onClick={() => setOff(off + 1)} aria-label={t('next_month')}>›</button>
        </div>
      </div>
      <div className="stats">
        <div className="stat"><span className="v num">{booked.length}</span><span className="l">{t('r_booked')}</span></div>
        <div className="stat"><span className="v num">{rs(value)}</span><span className="l">{t('r_value')}</span></div>
        <div className="stat"><span className="v num">{rs(received)}</span><span className="l">{t('r_received')}</span></div>
        <div className="stat"><span className="v num">{delivered}</span><span className="l">{t('r_delivered')}</span></div>
      </div>
      <div className="netbar">
        <div><span className="l">{t('r_net')}</span><b className={`num ${net < 0 ? 'due' : ''}`}>{rs(net)}</b></div>
        <div className="netparts num"><span>{t('r_received')} {rs(received)}</span><span>− {t('r_expenses')} {rs(expenses)}</span><span>− {t('r_karigar_pay')} {rs(kpay)}</span></div>
      </div>
      <div className="cols">
        <section className="panel">
          <div className="panel-head"><h2>{t('r_by_type')}</h2></div>
          <div className="panel-body bars">
            {by.map(({ g, n, v }) => (
              <div key={g.key} className="bar">
                <div className="top"><span>{g[lang]} <span className="hint">{t('pieces', { n })}</span></span><b className="num">{rs(v)}</b></div>
                <div className="track"><div className="fill" style={{ width: `${(v / max) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="panel-head"><h2>{t('r_karigar_pay')}</h2></div>
          <div className="list">
            {ks.map(({ k, s }) => (
              <div key={k.id} className="row compact static"><span className="r-main"><strong>{k.name}</strong><small>{t('pieces', { n: s.done })}</small></span><span className="r-amt num">{rs(s.pay)}</span></div>
            ))}
            <div className="row compact static"><span className="r-main"><strong>{t('r_total_due')}</strong><small>{t('r_all_orders')}</small></span><span className="r-amt num due">{rs(owed)}</span></div>
          </div>
        </section>
      </div>
    </>
  );
}
