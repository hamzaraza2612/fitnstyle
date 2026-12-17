'use client';
import { useMemo, useState } from 'react';
import { hasMeasurements, orderDue, rs } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { Icon } from '@/components/ui';
import { matchCustomer } from '@/components/Modals';

export default function Customers() {
  const { data, open } = useStore();
  const { lang, t } = useLang();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return data.customers.filter((c) => !s || matchCustomer(c, s) || (c.family || []).some((f) => f.name.toLowerCase().includes(s))).sort((a, b) => a.name.localeCompare(b.name));
  }, [data.customers, q]);

  return (
    <>
      <div className="page-head">
        <div><h1>{t('customers_title')}</h1><p className="sub">{t('customers_sub', { n: data.customers.length })}</p></div>
        <div className="head-actions"><button className="btn primary" onClick={() => open({ kind: 'customer', id: null })}><Icon name="plus" />{t('new_customer')}</button></div>
      </div>
      <div className="toolbar"><label className="search"><Icon name="search" /><input placeholder={t('cust_search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('search')} /></label></div>
      <div className="grid">
        {list.length ? list.slice(0, 300).map((c) => {
          const os = data.orders.filter((o) => o.customer_id === c.id);
          const d = os.reduce((s, o) => s + orderDue(o, data.payments), 0);
          const types = data.shop.settings.garments.filter((g) => hasMeasurements(c, g.key)).map((g) => g[lang]);
          return (
            <button key={c.id} className="card" onClick={() => open({ kind: 'customer', id: c.id })}>
              <div className="t">{c.name}</div>
              <div className="m ltr-num">{c.phone}</div>
              <div className="kv"><span className="m">{t('measure_label')}</span><b className="w">{types.length ? types.join('، ') : <span className="due">{t('measure_none')}</span>}</b></div>
              {(c.family || []).length > 0 && <div className="kv"><span className="m">{t('family')}</span><b className="w">{(c.family || []).map((f) => f.name).join('، ')}</b></div>}
              <div className="kv"><span className="m">{t('orders_label')}</span><b className="num">{os.length}</b></div>
              <div className="kv"><span className="m">{t('due_short')}</span><b className={`num ${d > 0 ? 'due' : ''}`}>{rs(d)}</b></div>
            </button>
          );
        }) : <div className="empty">{t('cust_empty')}</div>}
      </div>
    </>
  );
}
