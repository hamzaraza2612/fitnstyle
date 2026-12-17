'use client';
import { useState } from 'react';
import { collections, fmtDate, inRange, karigarWages, monthRange, orderDue, orderTotal, rs } from '@fitnstyle/core';
import { RangePicker, useRange } from '@/components/RangePicker';
import { usePlatform } from '@/lib/platform';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';

export default function Reports() {
  const { data, canManage } = useStore();
  const { lang, t } = useLang();
  const [off, setOff] = useState(0);
  const dr = useRange('today');
  const F = usePlatform().features;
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
  const ks = data.karigars.map((k) => ({ k, s: karigarWages(k, data.orders, data.karigar_ledger, r) }));
  const kpay = ks.reduce((s, x) => s + x.s.earned, 0);
  const salesMonth = data.sales.filter((x) => inRange(x.sold_on, r)).reduce((a, x) => a + x.total, 0);
  // Cash drawer
  const col = collections(data.payments, data.orders, dr.range);
  const sales = data.sales.filter((x) => inRange(x.sold_on, dr.range));
  const salesBy: Record<string, number> = { cash: 0, jazzcash: 0, easypaisa: 0, bank: 0 };
  sales.forEach((x) => (salesBy[x.method] += x.total));
  const salesTotal = sales.reduce((a, x) => a + x.total, 0);
  const byNo = new Map(data.orders.map((o) => [o.id, o]));
  const net = received + salesMonth - expenses - kpay;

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
        <div className="netparts num"><span>{t('r_received')} {rs(received)}</span>{salesMonth > 0 && <span>+ {t('shop_sales')} {rs(salesMonth)}</span>}<span>− {t('r_expenses')} {rs(expenses)}</span><span>− {t('r_karigar_pay')} {rs(kpay)}</span></div>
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
              <div key={k.id} className="row compact static"><span className="r-main"><strong>{k.name}</strong><small>{k.wage_type === 'monthly' ? t('wage_monthly') : t('pieces', { n: s.done })}{s.net > 0 ? ` · ${t('net_due')} ${rs(s.net)}` : ''}</small></span><span className="r-amt num">{rs(s.earned)}</span></div>
            ))}
            <div className="row compact static"><span className="r-main"><strong>{t('r_total_due')}</strong><small>{t('r_all_orders')}</small></span><span className="r-amt num due">{rs(owed)}</span></div>
          </div>
        </section>
      </div>

      {F.cash_drawer && <section className="panel drawer" id="drawer">
        <div className="panel-head"><div><h2>{t('cash_drawer')}</h2><p className="sub">{t('cash_drawer_sub')}</p></div><RangePicker r={dr} /></div>
        <div className="panel-body">
          <div className="drawer-methods">
            {(['cash', 'jazzcash', 'easypaisa', 'bank'] as const).map((m) => (
              <div key={m} className={`dm m-${m}`}><span>{t(`m_${m}`)}</span><b className="num">{rs(col.methods[m] + salesBy[m])}</b></div>
            ))}
            <div className="dm total"><span>{t('grand_total')}</span><b className="num">{rs(col.total + salesTotal)}</b></div>
          </div>
          <div className="drawer-split num">
            <span>{t('order_payments')}: {rs(col.total)} ({t('advance_short')} {rs(col.advance)} · {t('final_short')} {rs(col.final)})</span>
            {salesTotal > 0 && <span>{t('shop_sales')}: {rs(salesTotal)}</span>}
          </div>
        </div>
        <div className="list">
          {col.list.length || sales.length ? <>
            {col.list.map((p) => {
              const o = byNo.get(p.order_id);
              const c = o ? data.customers.find((x) => x.id === o.customer_id) : null;
              return <div key={p.id} className="row compact static"><span className="r-main"><strong>{c?.name || '—'} <span className="r-no num">#{o?.no}</span></strong><small>{fmtDate(p.paid_on, lang)} · {t(`m_${p.method}`)}{p.note ? ` · ${p.note}` : ''}</small></span><span className="r-amt num">{rs(p.amount)}</span></div>;
            })}
            {sales.map((x) => <div key={x.id} className="row compact static"><span className="r-main"><strong>{t('sale_no', { n: x.no })}</strong><small>{fmtDate(x.sold_on, lang)} · {t(`m_${x.method}`)}</small></span><span className="r-amt num">{rs(x.total)}</span></div>)}
          </> : <div className="empty">{t('no_payments')}</div>}
        </div>
      </section>}
    </>
  );
}
