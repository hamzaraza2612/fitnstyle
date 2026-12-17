'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { inRange, isLate, monthRange, orderDue, rs } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { sb } from '@/lib/supabase';
import { Icon } from '@/components/ui';
import { useFeature } from '@/lib/platform';

type B = { id: string; name: string; city: string; role: string; orders_month: number; open_orders: number; late: number; collected_month: number; due: number; sales_month: number };

/** Every shop the signed-in owner or manager runs, side by side. */
export default function Branches() {
  const on = useFeature('branches');
  const { t } = useLang();
  if (!on) return <div className="empty">{t('feature_off')}</div>;
  return <BranchesPage />;
}

function BranchesPage() {
  const st = useStore();
  const { data, demo } = st;
  const { t } = useLang();
  const [list, setList] = useState<B[] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (demo) {
      const m = monthRange(0);
      setList([{
        id: data.shop.id, name: data.shop.name, city: data.shop.city, role: 'owner',
        orders_month: data.orders.filter((o) => inRange(o.booking_date, m)).length,
        open_orders: data.orders.filter((o) => o.status !== 'delivered').length,
        late: data.orders.filter(isLate).length,
        collected_month: data.payments.filter((p) => inRange(p.paid_on, m)).reduce((a, p) => a + p.amount, 0),
        due: data.orders.reduce((a, o) => a + orderDue(o, data.payments), 0),
        sales_month: data.sales.filter((s) => inRange(s.sold_on, m)).reduce((a, s) => a + s.total, 0),
      }]);
      return;
    }
    sb().rpc('my_branches').then(({ data: d, error }) => {
      if (error) setErr(error.message);
      else setList(((d as B[]) || []).map((b) => ({ ...b, orders_month: Number(b.orders_month), open_orders: Number(b.open_orders), late: Number(b.late), collected_month: Number(b.collected_month), due: Number(b.due), sales_month: Number(b.sales_month) })));
    });
  }, [demo, data]);

  const tot = (list || []).reduce((a, b) => ({ o: a.o + b.orders_month, op: a.op + b.open_orders, l: a.l + b.late, c: a.c + b.collected_month + b.sales_month, d: a.d + b.due }), { o: 0, op: 0, l: 0, c: 0, d: 0 });

  return (
    <>
      <div className="page-head">
        <div><h1>{t('branches_title')}</h1><p className="sub">{t('branches_sub')}</p></div>
        {!demo && <div className="head-actions"><Link className="btn primary" href="/setup?branch=1"><Icon name="plus" />{t('add_branch')}</Link></div>}
      </div>
      {err && <div className="banner bad">{t('error_generic')} ({err})</div>}
      {list && list.length > 1 && (
        <div className="stats">
          <div className="stat"><span className="v num">{tot.o}</span><span className="l">{t('branches_total')} · {t('b_orders_month')}</span></div>
          <div className="stat"><span className="v num">{tot.op}</span><span className="l">{t('b_open')}</span></div>
          <div className="stat"><span className="v num">{rs(tot.c)}</span><span className="l">{t('b_collected')}</span></div>
          <div className="stat"><span className="v num">{rs(tot.d)}</span><span className="l">{t('b_due')}</span></div>
        </div>
      )}
      <div className="grid branches">
        {(list || []).map((b) => {
          const here = b.id === data.shop.id;
          return (
            <div key={b.id} className={`card branch ${here ? 'here' : ''}`}>
              <div className="t">{b.name}</div>
              <div className="m">{b.city} · {t(`role_${b.role}` as 'role_owner')}</div>
              <div className="kv"><span className="m">{t('b_orders_month')}</span><b className="num">{b.orders_month}</b></div>
              <div className="kv"><span className="m">{t('b_open')}</span><b className="num">{b.open_orders}</b></div>
              <div className="kv"><span className="m">{t('b_late')}</span><b className={`num ${b.late ? 'due' : ''}`}>{b.late}</b></div>
              <div className="kv"><span className="m">{t('b_collected')}</span><b className="num">{rs(b.collected_month + b.sales_month)}</b></div>
              <div className="kv"><span className="m">{t('b_due')}</span><b className="num">{rs(b.due)}</b></div>
              {here ? <span className="pill ok">{t('current_branch')}</span> : <button className="btn sm primary" onClick={() => st.switchShop(b.id)}>{t('open_branch')}</button>}
            </div>
          );
        })}
        {!list && !err && <div className="empty">{t('loading')}</div>}
      </div>
    </>
  );
}
