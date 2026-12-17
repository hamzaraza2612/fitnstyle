'use client';
import { useEffect, useMemo, useState } from 'react';
import { Sheet } from '@/components/ui';
import { Search, ago, day, downloadCsv, match, rpc, when } from './util';

type UserRow = {
  id: string; email: string; full_name: string; created_at: string; last_sign_in_at: string | null; email_confirmed_at: string | null;
  banned: boolean; is_admin: boolean; shops: { shop_id: string; name: string; role: string }[];
};

export function Users({ me, openShop }: { me: string; openShop: (id: string) => void }) {
  const [rows, setRows] = useState<UserRow[] | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [pw, setPw] = useState<UserRow | null>(null);
  const [view, setView] = useState<UserRow | null>(null);
  const [note, setNote] = useState('');
  const load = () => rpc<UserRow[]>('admin_list_users').then(setRows).catch((e) => setErr(e.message));
  useEffect(() => { void load(); }, []);

  const list = useMemo(() => (rows || []).filter((u) => match(q, u.email, u.full_name, ...u.shops.map((s) => s.name))
    && (filter === 'all' || (filter === 'admins' && u.is_admin) || (filter === 'blocked' && u.banned) || (filter === 'noshop' && !u.shops.length))), [rows, q, filter]);

  const patch = async (u: UserRow, p: Record<string, unknown>, done: string) => {
    setErr(''); setNote('');
    try { await rpc('admin_set_user', { p_user: u.id, p_patch: p }); setNote(done); void load(); } catch (e) { setErr((e as Error).message); }
  };

  if (!rows) return err ? <p className="banner bad">{err}</p> : <p className="sub">Loading…</p>;
  return (
    <>
      {err && <p className="banner bad">{err}</p>}
      {note && <p className="banner ok">{note}</p>}
      <div className="toolbar">
        <Search value={q} onChange={setQ} placeholder="Search email, name or shop" />
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter users">
          <option value="all">All users ({rows.length})</option><option value="admins">Admins</option><option value="blocked">Blocked</option><option value="noshop">No shop yet</option>
        </select>
        <button className="btn sm" onClick={() => downloadCsv('fitnstyle-users', list.map((u) => ({ ...u, shops: u.shops.map((s) => `${s.name} (${s.role})`).join('; ') })))}>Export CSV</button>
      </div>
      <section className="panel scroll">
        <table className="atable">
          <thead><tr><th>User</th><th>Shops and role</th><th>Signed up</th><th>Last sign-in</th><th>Status</th><th /></tr></thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id}>
                <td><button className="linkbtn strong" onClick={() => setView(u)}>{u.full_name || u.email}</button>{u.full_name && <><br /><small>{u.email}</small></>}</td>
                <td>{u.shops.length ? u.shops.map((s) => <div key={s.shop_id}><button className="linkbtn" onClick={() => openShop(s.shop_id)}>{s.name}</button> <small>({s.role})</small></div>) : <small>No shop yet</small>}</td>
                <td><small>{day(u.created_at)}</small></td>
                <td><small>{ago(u.last_sign_in_at)}</small></td>
                <td>{u.is_admin && <span className="pill s-ready">Admin</span>} {u.banned && <span className="pill s-late">Blocked</span>} {!u.email_confirmed_at && <span className="pill s-cutting">Email not confirmed</span>}</td>
                <td className="actions">
                  <button className="btn sm" onClick={() => setPw(u)}>Set password</button>
                  {u.email !== me && <button className="btn sm" onClick={() => patch(u, { is_admin: !u.is_admin }, u.is_admin ? `${u.email} is no longer an admin.` : `${u.email} is now an admin.`)}>{u.is_admin ? 'Remove admin' : 'Make admin'}</button>}
                  {u.email !== me && <button className={`btn sm ${u.banned ? '' : 'danger'}`} onClick={() => patch(u, { banned: !u.banned }, u.banned ? `${u.email} can sign in again.` : `${u.email} is blocked and signed out.`)}>{u.banned ? 'Unblock' : 'Block'}</button>}
                </td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={6} className="sub">No users match.</td></tr>}
          </tbody>
        </table>
      </section>
      {pw && <SetPassword user={pw} onClose={() => setPw(null)} onDone={(t) => { setPw(null); setNote(t); }} />}
      {view && (
        <Sheet kicker="User" title={view.full_name || view.email} onClose={() => setView(null)}>
          <dl className="adl">
            <dt>Email</dt><dd>{view.email}</dd>
            <dt>Name</dt><dd>{view.full_name || '—'}</dd>
            <dt>Signed up</dt><dd>{when(view.created_at)}</dd>
            <dt>Email confirmed</dt><dd>{when(view.email_confirmed_at)}</dd>
            <dt>Last sign-in</dt><dd>{when(view.last_sign_in_at)}</dd>
            <dt>Admin</dt><dd>{view.is_admin ? 'Yes' : 'No'}</dd>
            <dt>Blocked</dt><dd>{view.banned ? 'Yes' : 'No'}</dd>
            <dt>Shops</dt><dd>{view.shops.length ? view.shops.map((s) => <div key={s.shop_id}><button className="linkbtn" onClick={() => { setView(null); openShop(s.shop_id); }}>{s.name}</button> ({s.role})</div>) : '—'}</dd>
            <dt>User ID</dt><dd className="num">{view.id}</dd>
          </dl>
        </Sheet>
      )}
    </>
  );
}

function SetPassword({ user, onClose, onDone }: { user: UserRow; onClose: () => void; onDone: (t: string) => void }) {
  const gen = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'[b % 56]).join('');
  const [p, setP] = useState(gen);
  const [err, setErr] = useState('');
  const save = async () => {
    try { await rpc('admin_set_password', { p_user: user.id, p_password: p }); onDone(`New password for ${user.email}: ${p}  (they have been signed out on other devices)`); }
    catch (e) { setErr((e as Error).message); }
  };
  return (
    <Sheet kicker="Set a new password" title={user.email} onClose={onClose} foot={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save}>Save password</button></>}>
      {err && <p className="banner bad">{err}</p>}
      <div className="field"><label htmlFor="sp-p">New password</label><input id="sp-p" dir="ltr" value={p} onChange={(e) => setP(e.target.value)} /><span className="hint">At least 8 characters. Send it to the user on WhatsApp; they can sign in with it straight away.</span></div>
      <button className="btn sm" onClick={() => setP(gen())}>Make another</button>
    </Sheet>
  );
}
