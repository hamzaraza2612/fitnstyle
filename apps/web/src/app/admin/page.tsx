'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { sb, supabaseConfigured } from '@/lib/supabase';
import { Field, Logo, Tape } from '@/components/ui';
import { Overview } from '@/components/admin/Overview';
import { ShopDetail, Shops } from '@/components/admin/Shops';
import { Users } from '@/components/admin/Users';
import { Payments } from '@/components/admin/Payments';
import { Settings } from '@/components/admin/Settings';
import { Activity } from '@/components/admin/Activity';
import { Marketing } from '@/components/admin/Marketing';

const TABS = [['overview', 'Overview'], ['shops', 'Shops'], ['users', 'Users'], ['payments', 'Payments'], ['marketing', 'Marketing'], ['settings', 'Settings'], ['activity', 'Activity log']] as const;
type Tab = (typeof TABS)[number][0];

/** Owner console: every shop, user and payment, and the platform settings. English only (for the business owner). */
export default function Admin() {
  const [err, setErr] = useState('');
  // Who is signed in: null = still checking, '' = nobody.
  const [me, setMe] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>('overview');
  const [shop, setShop] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = async () => {
    if (!supabaseConfigured()) { setErr('Supabase is not configured. The admin panel works once the app is connected.'); return; }
    setErr('');
    const { data: { session } } = await sb().auth.getSession();
    const who = session?.user.email || '';
    setMe(who);
    setIsAdmin(false);
    if (!who) return;
    const { error } = await sb().rpc('admin_overview');
    if (error) setErr(error.message.includes('Admins') ? `${who} is not an admin. Sign out and sign in with your admin account, or on the server run: ./scripts/make-admin.sh ${who}` : error.message);
    else setIsAdmin(true);
  };
  useEffect(() => {
    void load();
    const h = window.location.hash.slice(1) as Tab;
    if (TABS.some(([k]) => k === h)) setTab(h);
  }, []);
  const go = (t: string) => { setTab(t as Tab); history.replaceState(null, '', `#${t}`); };

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr('');
    const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password: pw });
    setBusy(false);
    if (error) { setErr('Wrong email or password. Forgot it? On the server run: ./scripts/reset-password.sh your@email --admin'); return; }
    setPw('');
    await load();
  };
  const signOut = async () => { await sb().auth.signOut(); setIsAdmin(false); setErr(''); setMe(''); };

  return (
    <div className="admin">
      <header className="admin-top">
        <Link href="/app" className="logo" aria-label="FitNStyle admin"><Logo /><span className="admin-tag">Owner console</span></Link>
        <span className="admin-who">{me && <><span className="sub">{me}</span><button className="linkbtn" onClick={signOut}>Sign out</button></>}<Link href="/app" className="linkbtn">Back to app</Link></span>
      </header>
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
        {isAdmin && me && (
          <>
            <nav className="tabs atabs" role="tablist" aria-label="Owner console">
              {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => go(k)}>{l}</button>)}
            </nav>
            {tab === 'overview' && <Overview openShop={setShop} go={go} />}
            {tab === 'shops' && <Shops openShop={setShop} reloadKey={reloadKey} />}
            {tab === 'users' && <Users me={me} openShop={setShop} />}
            {tab === 'payments' && <Payments openShop={setShop} />}
            {tab === 'marketing' && <Marketing />}
            {tab === 'settings' && <Settings />}
            {tab === 'activity' && <Activity />}
          </>
        )}
      </main>
      {shop && <ShopDetail id={shop} onClose={() => setShop(null)} onChanged={() => setReloadKey((k) => k + 1)} />}
    </div>
  );
}
