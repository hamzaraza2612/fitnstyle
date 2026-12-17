'use client';
import Link from 'next/link';
import { buildWaMessage, daysFromToday, inRange, isLate, itemsSummary, monthRange, orderDue, rs, waLink } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { publicOrigin } from '@/lib/supabase';
import { OrderRow } from '@/components/OrderRow';
import { Icon } from '@/components/ui';

export default function Dashboard() {
  const { data, open, canManage, demo } = useStore();
  const { lang, t } = useLang();
  const act = data.orders.filter((o) => o.status !== 'delivered');
  const today = act.filter((o) => daysFromToday(o.delivery_date) === 0).length;
  const late = data.orders.filter(isLate).length;
  const ready = act.filter((o) => o.status === 'ready');
  const owed = data.orders.reduce((s, o) => s + orderDue(o, data.payments), 0);
  const m = monthRange(0);
  const income = data.payments.filter((p) => inRange(p.paid_on, m)).reduce((s, p) => s + p.amount, 0);
  const upcoming = act.filter((o) => o.status !== 'ready').sort((a, b) => a.delivery_date.localeCompare(b.delivery_date)).slice(0, 8);
  const dt = new Date().toLocaleDateString(lang === 'ur' ? 'ur-PK' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <>
      <div className="page-head">
        <div><h1>{data.shop.name}</h1><p className="sub">{dt}</p></div>
        <div className="head-actions">
          <button className="btn" onClick={() => open({ kind: 'customer', id: null })}>{t('new_customer')}</button>
          <button className="btn primary" onClick={() => open({ kind: 'newOrder' })}><Icon name="plus" />{t('new_order')}</button>
        </div>
      </div>
      <div className="stats">
        <Link className="stat" href="/app/orders?f=active"><span className="v num">{act.length}</span><span className="l">{t('dash_active')}</span></Link>
        <Link className="stat" href="/app/orders?f=active"><span className="v num">{today}</span><span className="l">{t('dash_today')}</span></Link>
        <Link className={`stat ${late ? 'alert' : ''}`} href="/app/orders?f=late"><span className="v num">{late}</span><span className="l">{t('dash_late')}</span></Link>
        {canManage
          ? <Link className="stat" href="/app/reports"><span className="v num">{rs(income)}</span><span className="l">{t('dash_month_income')}</span></Link>
          : <Link className="stat" href="/app/orders?f=due"><span className="v num">{rs(owed)}</span><span className="l">{t('dash_due')}</span></Link>}
      </div>
      <div className="cols">
        <section className="panel">
          <div className="panel-head"><h2>{t('dash_schedule')}</h2><Link className="linkbtn" href="/app/orders">{t('all_orders')}</Link></div>
          <div className="list">{upcoming.length ? upcoming.map((o) => <OrderRow key={o.id} o={o} />) : <div className="empty">{t('dash_none_pending')}</div>}</div>
        </section>
        <section className="panel">
          <div className="panel-head"><h2>{t('dash_ready_notify')}</h2></div>
          <div className="list">
            {ready.length ? ready.map((o) => {
              const c = data.customers.find((x) => x.id === o.customer_id);
              if (!c) return null;
              const d = orderDue(o, data.payments);
              return (
                <div key={o.id} className="row compact static">
                  <button className="r-main plain" onClick={() => open({ kind: 'order', id: o.id })}>
                    <strong>{c.name} <span className="r-no num">#{o.no}</span></strong>
                    <small>{itemsSummary(o, data.shop.settings.garments, lang)}{d > 0 ? ` · ${t('due_short')} ${rs(d)}` : ''}</small>
                  </button>
                  <a className="btn wa sm" target="_blank" rel="noopener noreferrer" href={waLink(c.phone, buildWaMessage('ready', o, c, data.shop, data.payments, publicOrigin(), lang, demo))}><Icon name="wa" />{t('whatsapp')}</a>
                </div>
              );
            }) : <div className="empty">{t('dash_none_ready')}</div>}
          </div>
          {owed > 0 && canManage && <div className="panel-foot"><span>{t('dash_due')}</span><Link className="num due" href="/app/orders?f=due">{rs(owed)}</Link></div>}
        </section>
      </div>
    </>
  );
}
