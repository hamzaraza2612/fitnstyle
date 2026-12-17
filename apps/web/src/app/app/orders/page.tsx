'use client';
import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { STATUSES, daysFromToday, isLate, orderDue, todayISO, type Order } from '@fitnstyle/core';
import { matchCustomer } from '@/components/Modals';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { OrderRow } from '@/components/OrderRow';
import { Icon } from '@/components/ui';
import { ScanButton, orderFromCode } from '@/components/Scanner';
import { usePlatform } from '@/lib/platform';
import type { I18nKey } from '@fitnstyle/core';

function Orders() {
  const { data, open } = useStore();
  const { t } = useLang();
  const Fe = usePlatform().features;
  const sp = useSearchParams();
  const [f, setF] = useState(sp.get('f') || 'active');
  const [q, setQ] = useState('');

  const F: Record<string, (o: Order) => boolean> = {
    active: (o) => o.status !== 'delivered',
    late: isLate,
    due: (o) => orderDue(o, data.payments) > 0,
    rush: (o) => !!o.urgent && o.status !== 'delivered',
    today: (o) => o.status !== 'delivered' && daysFromToday(o.delivery_date) === 0,
    today_booked: (o) => o.booking_date === todayISO(),
    production: (o) => o.status === 'cutting' || o.status === 'stitching',
    all: () => true,
  };
  STATUSES.forEach((s) => (F[s] = (o) => o.status === s));
  const tabs: [string, I18nKey][] = [['active', 'f_active'], ...(Fe.rush ? [['rush', 'rush'] as [string, I18nKey]] : []), ['today', 'dash_today'], ['late', 'f_late'], ['due', 'f_due'], ...STATUSES.map((s) => [s, `st_${s}`] as [string, I18nKey]), ['all', 'f_all']];

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    let l = data.orders.filter(F[f] || F.all);
    if (s) l = l.filter((o) => { const c = data.customers.find((x) => x.id === o.customer_id); return String(o.no) === s.replace(/^#/, '') || (!!c && matchCustomer(c, s)) || `${c?.name} ${o.no}`.toLowerCase().includes(s); });
    return l.sort((a, b) => Number(a.status === 'delivered') - Number(b.status === 'delivered') || Number(!!b.urgent && b.status !== 'delivered') - Number(!!a.urgent && a.status !== 'delivered') || (a.status === 'delivered' ? b.delivery_date.localeCompare(a.delivery_date) : a.delivery_date.localeCompare(b.delivery_date)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, f, q]);

  return (
    <>
      <div className="page-head">
        <div><h1>{t('orders_title')}</h1><p className="sub">{t('orders_count', { n: data.orders.length })}</p></div>
        <div className="head-actions">{Fe.scan && <ScanButton />}<button className="btn primary" onClick={() => open({ kind: 'newOrder' })}><Icon name="plus" />{t('new_order')}</button></div>
      </div>
      <div className="toolbar">
        <label className="search"><Icon name="search" /><input placeholder={t('orders_search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('search')}
          onKeyDown={(e) => {
            // A USB barcode scanner types the order number and presses Enter: open that order straight away.
            if (e.key !== 'Enter') return;
            const o = orderFromCode(q, data.orders) || (list.length === 1 ? list[0] : undefined);
            if (o) { open({ kind: 'order', id: o.id }); setQ(''); }
          }} /></label>
      </div>
      <div className="tabs">
        {!tabs.some(([k]) => k === f) && F[f] && <button className="on">{t(f === 'production' ? 'in_production' : 'today_orders')}<span className="c num">{data.orders.filter(F[f]).length}</span></button>}
        {tabs.map(([k, l]) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{t(l)}<span className="c num">{data.orders.filter(F[k]).length}</span></button>)}
      </div>
      <section className="panel"><div className="list">{list.length ? list.map((o) => <OrderRow key={o.id} o={o} />) : <div className="empty">{t('orders_empty')}</div>}</div></section>
    </>
  );
}

export default function Page() { return <Suspense><Orders /></Suspense>; }
