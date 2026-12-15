'use client';
import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { STATUSES, isLate, orderDue, type Order } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { OrderRow } from '@/components/OrderRow';
import { Icon } from '@/components/ui';
import type { I18nKey } from '@fitnstyle/core';

function Orders() {
  const { data, open } = useStore();
  const { t } = useLang();
  const sp = useSearchParams();
  const [f, setF] = useState(sp.get('f') || 'active');
  const [q, setQ] = useState('');

  const F: Record<string, (o: Order) => boolean> = {
    active: (o) => o.status !== 'delivered',
    late: isLate,
    due: (o) => orderDue(o, data.payments) > 0,
    all: () => true,
  };
  STATUSES.forEach((s) => (F[s] = (o) => o.status === s));
  const tabs: [string, I18nKey][] = [['active', 'f_active'], ['late', 'f_late'], ['due', 'f_due'], ...STATUSES.map((s) => [s, `st_${s}`] as [string, I18nKey]), ['all', 'f_all']];

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    let l = data.orders.filter(F[f] || F.all);
    if (s) l = l.filter((o) => { const c = data.customers.find((x) => x.id === o.customer_id); return `${c?.name} ${c?.phone} ${o.no}`.toLowerCase().includes(s); });
    return l.sort((a, b) => Number(a.status === 'delivered') - Number(b.status === 'delivered') || (a.status === 'delivered' ? b.delivery_date.localeCompare(a.delivery_date) : a.delivery_date.localeCompare(b.delivery_date)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, f, q]);

  return (
    <>
      <div className="page-head">
        <div><h1>{t('orders_title')}</h1><p className="sub">{t('orders_count', { n: data.orders.length })}</p></div>
        <div className="head-actions"><button className="btn primary" onClick={() => open({ kind: 'newOrder' })}><Icon name="plus" />{t('new_order')}</button></div>
      </div>
      <div className="toolbar">
        <label className="search"><Icon name="search" /><input placeholder={t('orders_search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('search')} /></label>
      </div>
      <div className="tabs">
        {tabs.map(([k, l]) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{t(l)}<span className="c num">{data.orders.filter(F[k]).length}</span></button>)}
      </div>
      <section className="panel"><div className="list">{list.length ? list.map((o) => <OrderRow key={o.id} o={o} />) : <div className="empty">{t('orders_empty')}</div>}</div></section>
    </>
  );
}

export default function Page() { return <Suspense><Orders /></Suspense>; }
