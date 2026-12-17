'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { StoreProvider, useStore } from '@/lib/store';
import { usePlatform } from '@/lib/platform';
import { LangSwitch, useLang } from '@/lib/lang';
import { ConfirmHost, Icon, Logo, Tape, Toasts } from '@/components/ui';
import { ModalHost } from '@/components/Modals';
import type { I18nKey } from '@fitnstyle/core';

const NAV: { href: string; key: I18nKey; icon: string; manager?: boolean }[] = [
  { href: '/app', key: 'nav_dashboard', icon: 'dashboard' },
  { href: '/app/orders', key: 'nav_orders', icon: 'orders' },
  { href: '/app/customers', key: 'nav_customers', icon: 'customers' },
  { href: '/app/karigar', key: 'nav_karigar', icon: 'karigar' },
  { href: '/app/expenses', key: 'nav_expenses', icon: 'expenses', manager: true },
  { href: '/app/reports', key: 'nav_reports', icon: 'reports', manager: true },
  { href: '/app/settings', key: 'nav_settings', icon: 'settings' },
  { href: '/app/billing', key: 'nav_billing', icon: 'billing', manager: true },
];

function Shell({ children }: { children: React.ReactNode }) {
  const st = useStore();
  const { t, lang } = useLang();
  const platform = usePlatform();
  const path = usePathname();
  const [more, setMore] = useState(false);
  const nav = NAV.filter((n) => !n.manager || st.canManage);
  const isOn = (h: string) => (h === '/app' ? path === '/app' : path.startsWith(h));

  if (st.error) return <div className="boot"><p>{t('error_generic')}</p><p className="hint">{st.error}</p><button className="btn" onClick={() => window.location.reload()}>↻</button></div>;
  if (!st.ready) return <div className="boot"><Tape className="boot-tape" /><p>{t('loading')}</p></div>;

  return (
    <div className="app">
      <aside className="side">
        <div className="brand">
          <Link href="/app" aria-label="FitNStyle"><Logo /></Link>
          {st.shops.length > 1 ? (
            <select className="shopswitch" value={st.data.shop.id} onChange={(e) => st.switchShop(e.target.value)} aria-label="Shop">
              {st.shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          ) : <span>{st.data.shop.name}</span>}
        </div>
        <nav className="nav">
          {nav.map((n) => <Link key={n.href} href={n.href} className={isOn(n.href) ? 'on' : ''}><Icon name={n.icon} /><span>{t(n.key)}</span></Link>)}
          {st.isAdmin && <Link href="/admin"><Icon name="admin" /><span>{t('nav_admin')}</span></Link>}
        </nav>
        <div className="side-foot">
          <LangSwitch className="dark" />
          <button className="side-logout" onClick={st.logout}><Icon name="logout" />{st.demo ? t('back') : t('logout')}</button>
        </div>
      </aside>

      <div className="main-wrap">
        <header className="topbar">
          <Link href="/app" aria-label="FitNStyle"><Logo /></Link>
          <div className="topbar-r"><LangSwitch className="dark" /><Link href="/app/settings" aria-label={t('nav_settings')}><Icon name="settings" /></Link></div>
        </header>
        <Tape className="mtape" />
        {platform.announcement.on && (platform.announcement[lang] || platform.announcement.en) && <div className={`banner ${platform.announcement.tone === 'warn' ? 'bad' : 'notice'}`} role="status">{platform.announcement[lang] || platform.announcement.en}</div>}
        {st.demo && <div className="banner demo">{t('demo_banner')} <Link href="/signup">{t('demo_signup')}</Link></div>}
        {!st.demo && st.access.mode === 'trial' && st.canManage && st.access.daysLeft <= 5 && <div className="banner">{t('trial_left', { n: st.access.daysLeft })} <Link href="/app/billing">{t('choose_plan')}</Link></div>}
        {st.readOnly && <div className="banner bad">{t('expired_banner')} {st.canManage && <Link href="/app/billing">{t('renew')}</Link>}</div>}
        <main className="main">{children}</main>
      </div>

      <nav className="bottomnav">
        {nav.slice(0, 4).map((n) => <Link key={n.href} href={n.href} className={isOn(n.href) ? 'on' : ''}><Icon name={n.icon} /><span>{t(n.key)}</span></Link>)}
        <button className={nav.slice(4).some((n) => isOn(n.href)) ? 'on' : ''} onClick={() => setMore(!more)} aria-expanded={more}><Icon name="menu" /><span>{t('more')}</span></button>
      </nav>
      {more && (
        <div className="moremenu" onClick={() => setMore(false)}>
          <div className="moremenu-in">
            {nav.slice(4).map((n) => <Link key={n.href} href={n.href} className={isOn(n.href) ? 'on' : ''}><Icon name={n.icon} />{t(n.key)}</Link>)}
            {st.isAdmin && <Link href="/admin"><Icon name="admin" />{t('nav_admin')}</Link>}
            <button onClick={st.logout}><Icon name="logout" />{st.demo ? t('back') : t('logout')}</button>
          </div>
        </div>
      )}
      <ModalHost />
      <ConfirmHost />
      <Toasts />
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <StoreProvider><Shell>{children}</Shell></StoreProvider>;
}
