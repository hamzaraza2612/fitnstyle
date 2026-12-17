'use client';
import { useEffect, useMemo, useState } from 'react';
import { PayStatus } from './Overview';
import { Search, downloadCsv, match, money, rpc, when } from './util';

type PayRow = {
  id: string; shop_id: string; shop_name: string; gateway: string; plan: string; period: string; amount: number; status: string;
  txn_ref: string; created_at: string; paid_at: string | null; created_by_email: string | null;
};

export function Payments({ openShop }: { openShop: (id: string) => void }) {
  const [rows, setRows] = useState<PayRow[] | null>(null);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [gateway, setGateway] = useState('all');
  const load = () => rpc<PayRow[]>('admin_list_payments').then(setRows).catch((e) => setErr(e.message));
  useEffect(() => { void load(); }, []);
  const list = useMemo(() => (rows || []).filter((p) => match(q, p.shop_name, p.txn_ref, p.created_by_email)
    && (status === 'all' || p.status === status) && (gateway === 'all' || p.gateway === gateway)), [rows, q, status, gateway]);
  const paid = list.filter((p) => p.status === 'paid').reduce((s, p) => s + Number(p.amount), 0);

  const confirm = async (p: PayRow) => {
    if (!window.confirm(`Mark ${p.txn_ref} (${money(p.amount)}, ${p.shop_name}) as paid? The plan starts at once. Do this only if the money has arrived.`)) return;
    setErr(''); setNote('');
    try { await rpc('admin_confirm_payment', { p_txn_ref: p.txn_ref }); setNote(`${p.txn_ref} marked as paid and the plan started.`); void load(); }
    catch (e) { setErr((e as Error).message); }
  };

  if (!rows) return err ? <p className="banner bad">{err}</p> : <p className="sub">Loading…</p>;
  return (
    <>
      {err && <p className="banner bad">{err}</p>}
      {note && <p className="banner ok">{note}</p>}
      <div className="toolbar">
        <Search value={q} onChange={setQ} placeholder="Search shop, reference or payer" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="all">Any status</option><option value="paid">Paid</option><option value="pending">Pending</option><option value="failed">Failed</option></select>
        <select value={gateway} onChange={(e) => setGateway(e.target.value)} aria-label="Gateway"><option value="all">Any gateway</option><option value="jazzcash">JazzCash</option><option value="easypaisa">Easypaisa</option><option value="manual">Manual</option></select>
        <button className="btn sm" onClick={() => downloadCsv('fitnstyle-payments', list)}>Export CSV</button>
      </div>
      <p className="sub">{list.length} payments · {money(paid)} paid in this list</p>
      <section className="panel scroll">
        <table className="atable">
          <thead><tr><th>Date</th><th>Shop</th><th>Gateway</th><th>Plan</th><th>Amount</th><th>Status</th><th>Reference</th><th>Paid by</th><th /></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td><small>{when(p.created_at)}</small>{p.paid_at && <><br /><small>Paid {when(p.paid_at)}</small></>}</td>
                <td><button className="linkbtn" onClick={() => openShop(p.shop_id)}>{p.shop_name}</button></td>
                <td>{p.gateway}</td><td>{p.plan} {p.period}</td><td className="num">{money(p.amount)}</td><td><PayStatus s={p.status} /></td>
                <td><small className="num">{p.txn_ref}</small></td><td><small>{p.created_by_email || '—'}</small></td>
                <td>{p.status === 'pending' && <button className="btn sm" onClick={() => confirm(p)}>Mark paid</button>}</td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={9} className="sub">No payments match.</td></tr>}
          </tbody>
        </table>
      </section>
    </>
  );
}
