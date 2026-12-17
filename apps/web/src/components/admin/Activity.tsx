'use client';
import { useEffect, useMemo, useState } from 'react';
import { Search, downloadCsv, match, rpc, when } from './util';

type LogRow = { id: number; at: string; admin_email: string; action: string; target_type: string; target_id: string; target_label: string; details: Record<string, unknown> };

const LABEL: Record<string, string> = {
  view_shop: 'Opened shop', edit_shop: 'Edited shop', manage_shop: 'Changed plan', edit_user: 'Changed user',
  set_password: 'Set password', confirm_payment: 'Confirmed payment', save_settings: 'Saved settings',
};

/** Every admin view and change, newest first. */
export function Activity() {
  const [rows, setRows] = useState<LogRow[] | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => { rpc<LogRow[]>('admin_list_audit').then(setRows).catch((e) => setErr(e.message)); }, []);
  const list = useMemo(() => (rows || []).filter((r) => match(q, r.admin_email, r.action, LABEL[r.action], r.target_label)), [rows, q]);
  if (!rows) return err ? <p className="banner bad">{err}</p> : <p className="sub">Loading…</p>;
  return (
    <>
      <div className="toolbar"><Search value={q} onChange={setQ} placeholder="Search admin, action or name" /><button className="btn sm" onClick={() => downloadCsv('fitnstyle-activity', list)}>Export CSV</button></div>
      <section className="panel scroll">
        <table className="atable">
          <thead><tr><th>When</th><th>Admin</th><th>Action</th><th>On</th><th>Details</th></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id}>
                <td><small>{when(r.at)}</small></td><td><small>{r.admin_email}</small></td><td>{LABEL[r.action] || r.action}</td>
                <td>{r.target_label || r.target_id}</td>
                <td><small className="adetails">{Object.keys(r.details || {}).length ? Object.entries(r.details).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`).join(' · ') : '—'}</small></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={5} className="sub">Nothing yet.</td></tr>}
          </tbody>
        </table>
      </section>
    </>
  );
}
