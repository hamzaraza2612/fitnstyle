'use client';
import { useEffect, useState } from 'react';
import { day, money, rpc, when } from './util';

type OverviewData = {
  shops: number; paying: number; trial: number; expired: number; suspended: number; new_7d: number; mrr: number;
  users: number; users_7d: number; customers: number; orders: number; orders_30d: number;
  revenue: number; revenue_month: number; pending_payments: number;
  signups: { day: string; shops: number }[];
  recent_shops: { id: string; name: string; city: string; plan: string; created_at: string }[];
  recent_payments: { id: string; shop_name: string; gateway: string; plan: string; period: string; amount: number; status: string; created_at: string }[];
};

export function Overview({ openShop, go }: { openShop: (id: string) => void; go: (tab: string) => void }) {
  const [d, setD] = useState<OverviewData | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { rpc<OverviewData>('admin_overview').then(setD).catch((e) => setErr(e.message)); }, []);
  if (err) return <p className="banner bad">{err}</p>;
  if (!d) return <p className="sub">Loading…</p>;
  const max = Math.max(1, ...d.signups.map((s) => s.shops));
  const tiles: [string, string | number, string?][] = [
    ['Shops', d.shops, `${d.new_7d} new this week`], ['Paying now', d.paying, `${money(d.mrr)} a month`], ['On free trial', d.trial],
    ['Expired', d.expired], ['Suspended', d.suspended], ['Users', d.users, `${d.users_7d} new this week`],
    ['Customers (all shops)', d.customers], ['Orders (all shops)', d.orders, `${d.orders_30d} in 30 days`],
    ['Collected, all time', money(d.revenue)], ['Collected this month', money(d.revenue_month)], ['Pending payments', d.pending_payments],
  ];
  return (
    <>
      <div className="stats astats">
        {tiles.map(([l, v, sub]) => <div key={l} className="stat"><span className="v num">{v}</span><span className="l">{l}</span>{sub && <small className="sub">{sub}</small>}</div>)}
      </div>
      <section className="panel">
        <div className="panel-head"><h2>New shops, last 30 days</h2></div>
        <div className="panel-body">
          <div className="spark" role="img" aria-label="New shops per day for the last 30 days">
            {d.signups.map((s) => <span key={s.day} title={`${day(s.day)}: ${s.shops}`} style={{ height: `${Math.max(4, (s.shops / max) * 100)}%` }} className={s.shops ? '' : 'zero'} />)}
          </div>
          <div className="spark-axis"><span>{day(d.signups[0]?.day)}</span><span>Today</span></div>
        </div>
      </section>
      <div className="agrid">
        <section className="panel">
          <div className="panel-head"><h2>Newest shops</h2><button className="linkbtn" onClick={() => go('shops')}>All shops</button></div>
          <div className="scroll"><table className="atable slim"><tbody>
            {d.recent_shops.map((s) => <tr key={s.id}><td><button className="linkbtn" onClick={() => openShop(s.id)}>{s.name}</button><br /><small>{s.city || '—'}</small></td><td>{s.plan}</td><td><small>{when(s.created_at)}</small></td></tr>)}
            {!d.recent_shops.length && <tr><td className="sub">No shops yet.</td></tr>}
          </tbody></table></div>
        </section>
        <section className="panel">
          <div className="panel-head"><h2>Latest payments</h2><button className="linkbtn" onClick={() => go('payments')}>All payments</button></div>
          <div className="scroll"><table className="atable slim"><tbody>
            {d.recent_payments.map((p) => <tr key={p.id}><td>{p.shop_name}<br /><small>{p.gateway} · {p.plan} {p.period}</small></td><td className="num">{money(p.amount)}</td><td><PayStatus s={p.status} /></td></tr>)}
            {!d.recent_payments.length && <tr><td className="sub">No payments yet.</td></tr>}
          </tbody></table></div>
        </section>
      </div>
    </>
  );
}

export function PayStatus({ s }: { s: string }) {
  return <span className={`pill ${s === 'paid' ? 's-ready' : s === 'pending' ? 's-cutting' : 's-late'}`}>{s}</span>;
}
