'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { accessState, fmtDate, rs } from '@fitnstyle/core';
import { sb, supabaseConfigured } from '@/lib/supabase';
import { Field, Logo, Tape } from '@/components/ui';

type Row = {
  id: string; name: string; phone: string; city: string; plan: string; trial_ends_at: string | null; paid_until: string | null;
  suspended: boolean; created_at: string; owner_email: string; members: number; orders: number; orders_30d: number; revenue: number;
};

/** Super admin: every shop, its plan, usage and revenue. English only (for the business owner). */
export default function Admin() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<Row | null>(null);
  const [plan, setPlan] = useState('pro');
  const [days, setDays] = useState('30');
  const [amount, setAmount] = useState('');
  // Who is signed in: null = still checking, '' = nobody.
  const [me, setMe] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!supabaseConfigured()) { setErr('Supabase is not configured. The admin panel works once the app is connected.'); return; }
    setErr('');
    const { data: { session } } = await sb().auth.getSession();
    const who = session?.user.email || '';
    setMe(who);
    if (!who) { setRows(null); return; }
    const { data, error } = await sb().rpc('admin_list_shops');
    if (error) setErr(error.message.includes('Admins') ? `${who} is not an admin. Sign out and sign in with your admin account, or on the server run: ./scripts/make-admin.sh ${who}` : error.message);
    else setRows(data as Row[]);
  };
  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr('');
    const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password: pw });
    setBusy(false);
    if (error) { setErr('Wrong email or password. Forgot it? On the server run: ./scripts/reset-password.sh your@email --admin'); return; }
    setPw('');
    await load();
  };
  const signOut = async () => { await sb().auth.signOut(); setRows(null); setErr(''); setMe(''); };
  useEffect(() => { void load(); }, []);

  const list = useMemo(() => (rows || []).filter((r) => !q || `${r.name} ${r.owner_email} ${r.phone} ${r.city}`.toLowerCase().includes(q.toLowerCase())), [rows, q]);
  const stats = useMemo(() => {
    const r = rows || [];
    const act = r.filter((x) => accessState({ plan: x.plan as 'pro', trial_ends_at: x.trial_ends_at, paid_until: x.paid_until }).mode);
    return {
      total: r.length,
      paying: act.filter((x) => x.paid_until && new Date(x.paid_until) > new Date()).length,
      trial: act.filter((x) => (!x.paid_until || new Date(x.paid_until) < new Date()) && x.trial_ends_at && new Date(x.trial_ends_at) > new Date()).length,
      revenue: r.reduce((s, x) => s + Number(x.revenue || 0), 0),
    };
  }, [rows]);

  const save = async (suspend?: boolean) => {
    if (!edit) return;
    const { error } = await sb().rpc('admin_update_shop', {
      p_shop: edit.id, p_plan: plan, p_extend_days: Number(days) || 0, p_suspended: suspend ?? edit.suspended, p_amount: Number(amount) || 0,
    });
    if (error) { alert(error.message); return; }
    setEdit(null); setAmount(''); void load();
  };

  return (
    <div className="admin">
      <header className="admin-top"><Link href="/app" className="logo" aria-label="FitNStyle admin"><Logo /><span className="admin-tag">Admin</span></Link><span className="admin-who">{me && <><span className="sub">{me}</span><button className="linkbtn" onClick={signOut}>Sign out</button></>}<Link href="/app" className="linkbtn">Back to app</Link></span></header>
      <Tape />
      <main className="main">
        {err && <p className="banner bad">{err}</p>}
        {me === '' && (
          <form className="auth-card admin-login" onSubmit={signIn}>
            <div className="auth-in">
              <h1>Admin sign in</h1>
              <p className="sub">Sign in with your admin account to see every shop.</p>
              <Field label="Email" id="a-e"><input id="a-e" type="email" dir="ltr" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
              <Field label="Password" id="a-p"><input id="a-p" type="password" dir="ltr" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
              <button className="btn primary block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
            </div>
          </form>
        )}
        {rows && (
          <>
            <div className="stats">
              <div className="stat"><span className="v num">{stats.total}</span><span className="l">Shops</span></div>
              <div className="stat"><span className="v num">{stats.paying}</span><span className="l">Paying now</span></div>
              <div className="stat"><span className="v num">{stats.trial}</span><span className="l">On free trial</span></div>
              <div className="stat"><span className="v num">{rs(stats.revenue)}</span><span className="l">Total collected</span></div>
            </div>
            <div className="toolbar"><label className="search"><input placeholder="Search shop, email, city" value={q} onChange={(e) => setQ(e.target.value)} /></label></div>
            <section className="panel scroll">
              <table className="atable">
                <thead><tr><th>Shop</th><th>Owner</th><th>Plan</th><th>Status</th><th>Users</th><th>Orders (30d)</th><th>Paid</th><th /></tr></thead>
                <tbody>
                  {list.map((r) => {
                    const a = accessState({ plan: r.plan as 'pro', trial_ends_at: r.trial_ends_at, paid_until: r.paid_until });
                    return (
                      <tr key={r.id}>
                        <td><b>{r.name}</b><br /><small>{r.city} · {r.phone}</small></td>
                        <td><small>{r.owner_email}</small><br /><small>Joined {fmtDate(r.created_at, 'en', true)}</small></td>
                        <td>{r.plan}</td>
                        <td>{r.suspended ? <span className="pill s-late">Suspended</span> : a.mode === 'paid' ? <span className="pill s-ready">Paid, {a.daysLeft}d</span> : a.mode === 'trial' ? <span className="pill s-cutting">Trial, {a.daysLeft}d</span> : <span className="pill s-delivered">Expired</span>}</td>
                        <td className="num">{r.members}</td>
                        <td className="num">{r.orders} ({r.orders_30d})</td>
                        <td className="num">{rs(r.revenue)}</td>
                        <td><button className="btn sm" onClick={() => { setEdit(r); setPlan(r.plan === 'trial' ? 'pro' : r.plan); setDays('30'); }}>Manage</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          </>
        )}
      </main>
      {edit && (
        <div className="modal"><div className="scrim" onClick={() => setEdit(null)} />
          <div className="sheet"><div className="sheet-head"><div><p className="kicker">Manage shop</p><h2>{edit.name}</h2></div></div>
            <div className="sheet-body">
              <div className="field"><label>Plan</label><select value={plan} onChange={(e) => setPlan(e.target.value)}><option value="starter">Starter</option><option value="pro">Pro</option><option value="plus">Shop Plus</option></select></div>
              <div className="field"><label>Extend by (days)</label><input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} /><span className="hint">30 for a month, 365 for a year, 0 to only change the plan.</span></div>
              <div className="field"><label>Amount received (Rs), for manual payments</label><input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
            </div>
            <div className="sheet-foot">
              <button className="btn danger push-end" onClick={() => save(!edit.suspended)}>{edit.suspended ? 'Unsuspend' : 'Suspend'}</button>
              <button className="btn" onClick={() => setEdit(null)}>Cancel</button>
              <button className="btn primary" onClick={() => save()}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
