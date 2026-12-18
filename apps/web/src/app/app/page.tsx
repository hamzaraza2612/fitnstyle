'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import {
  STATUSES, buildWaMessage, collections, daysFromToday, inRange, isLate, itemsSummary, monthRange, orderDue, quickRange, rs, todayISO, waLink,
} from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { publicOrigin } from '@/lib/supabase';
import { OrderRow } from '@/components/OrderRow';
import { Icon } from '@/components/ui';
import { ScanButton } from '@/components/Scanner';
import { usePlatform } from '@/lib/platform';

export default function Dashboard() {
  const { data, open, canManage, demo } = useStore();
  const { lang, t } = useLang();
  const F = usePlatform().features;
  // Home screen shortcut "New order" opens /app?new=order.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('new') === 'order') { open({ kind: 'newOrder' }); window.history.replaceState(null, '', '/app'); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const today = todayISO();
  const act = data.orders.filter((o) => o.status !== 'delivered');
  const bookedToday = data.orders.filter((o) => o.booking_date === today).length;
  const dueToday = act.filter((o) => daysFromToday(o.delivery_date) === 0).length;
  const late = data.orders.filter(isLate).length;
  const ready = act.filter((o) => o.status === 'ready');
  const production = act.filter((o) => o.status === 'cutting' || o.status === 'stitching').length;
  const rush = act.filter((o) => o.urgent).length;
  const owed = data.orders.reduce((s, o) => s + orderDue(o, data.payments), 0);
  const col = collections(data.payments, data.orders, quickRange('today'));
  const salesToday = data.sales.filter((s) => s.sold_on === today).reduce((a, s) => a + s.total, 0);
  const m = monthRange(0);
  const income = data.payments.filter((p) => inRange(p.paid_on, m)).reduce((s, p) => s + p.amount, 0);
  const upcoming = act.filter((o) => o.status !== 'ready')
    .sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent) || a.delivery_date.localeCompare(b.delivery_date)).slice(0, 8);
  const low = data.inventory.filter((i) => i.active && i.low_at > 0 && i.qty <= i.low_at);
  const dt = new Date().toLocaleDateString(lang === 'ur' ? 'ur-PK' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <>
      <div className="page-head">
        <div><h1>{data.shop.name}</h1><p className="sub">{dt}</p></div>
        <div className="head-actions">
          {F.scan && <ScanButton />}
          <button className="btn" onClick={() => open({ kind: 'customer', id: null })}>{t('new_customer')}</button>
          <button className="btn primary" onClick={() => open({ kind: 'newOrder' })}><Icon name="plus" />{t('new_order')}</button>
        </div>
      </div>

      <div className="stats six">
        <Link className="stat" href="/app/orders?f=today_booked"><span className="v num">{bookedToday}</span><span className="l">{t('today_orders')}</span></Link>
        <Link className="stat" href={F.cash_drawer ? '/app/reports#drawer' : '/app/reports'}>
          <span className="v num">{rs(col.total + salesToday)}</span><span className="l">{t('today_collection')}</span>
          <span className="split num">{t('advance_short')} {rs(col.advance)} · {t('final_short')} {rs(col.final)}</span>
        </Link>
        <Link className="stat" href="/app/orders?f=production"><span className="v num">{production}</span><span className="l">{t('in_production')}</span></Link>
        <Link className={`stat ${late ? 'alert' : ''}`} href="/app/orders?f=late"><span className="v num">{late}</span><span className="l">{t('dash_late')}</span></Link>
        <Link className="stat" href="/app/orders?f=due"><span className="v num">{rs(owed)}</span><span className="l">{t('market_balance')}</span><span className="split">{t('market_balance_hint')}</span></Link>
        {canManage
          ? <Link className="stat" href="/app/reports"><span className="v num">{rs(income)}</span><span className="l">{t('dash_month_income')}</span></Link>
          : <Link className="stat" href="/app/orders?f=today"><span className="v num">{dueToday}</span><span className="l">{t('dash_today')}</span></Link>}
      </div>

      <nav className="stages" aria-label={t('orders_title')}>
        {STATUSES.filter((s) => s !== 'delivered').map((s) => (
          <Link key={s} href={`/app/orders?f=${s}`} className={`stage st-${s}`}><b className="num">{act.filter((o) => o.status === s).length}</b><span>{t(`st_${s}`)}</span></Link>
        ))}
        <Link href="/app/orders?f=today" className="stage"><b className="num">{dueToday}</b><span>{t('dash_today')}</span></Link>
        {F.rush && <Link href="/app/orders?f=rush" className={`stage rush ${rush ? 'on' : ''}`}><b className="num">{rush}</b><span><Icon name="bolt" />{t('rush_orders')}</span></Link>}
      </nav>

      {F.stock && low.length > 0 && (
        <div className="banner notice lowstock"><Icon name="box" />{t('low_stock')}: {low.map((i) => `${i.name} (${i.qty} ${t(`u_${i.unit}`)})`).join(', ')} <Link href="/app/stock">{t('nav_stock')}</Link></div>
      )}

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
          {owed > 0 && <div className="panel-foot"><span>{t('market_balance')}</span><Link className="num due" href="/app/orders?f=due">{rs(owed)}</Link></div>}
        </section>
      </div>
    </>
  );
}
