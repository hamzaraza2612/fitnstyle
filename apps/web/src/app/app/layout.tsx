'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAppTheme } from '@/lib/theme';
import { ThemeButton, ThemeSwitch } from '@/components/ThemeSwitch';
import { UpdateBar } from '@/components/UpdateBar';
import { registerSW } from '@/lib/sw';
import { DesktopInstall, InstallBanner } from '@/components/InstallApp';
import { StoreProvider, useStore } from '@/lib/store';
import { usePlatform } from '@/lib/platform';
import { LangSwitch, useLang } from '@/lib/lang';
import { ConfirmHost, Icon, Logo, Tape, Toasts } from '@/components/ui';
import { ModalHost } from '@/components/Modals';
import type { I18nKey } from '@fitnstyle/core';

const NAV: { href: string; key: I18nKey; icon: string; manager?: boolean; noKarigar?: boolean; karigarOnly?: boolean; feature?: 'stock' | 'branches' }[] = [
  { href: '/app', key: 'nav_dashboard', icon: 'dashboard', noKarigar: true },
  { href: '/app/my-work', key: 'my_work', icon: 'tools', karigarOnly: true },
  { href: '/app/orders', key: 'nav_orders', icon: 'orders' },
  { href: '/app/customers', key: 'nav_customers', icon: 'customers', noKarigar: true },
  { href: '/app/karigar', key: 'nav_karigar', icon: 'karigar', noKarigar: true },
  { href: '/app/stock', key: 'nav_stock', icon: 'box', noKarigar: true, feature: 'stock' },
  { href: '/app/expenses', key: 'nav_expenses', icon: 'expenses', manager: true },
  { href: '/app/reports', key: 'nav_reports', icon: 'reports', manager: true },
  { href: '/app/branches', key: 'nav_branches', icon: 'branch', manager: true, feature: 'branches' },
  { href: '/app/settings', key: 'nav_settings', icon: 'settings', noKarigar: true },
  { href: '/app/billing', key: 'nav_billing', icon: 'billing', manager: true },
];

function Shell({ children }: { children: React.ReactNode }) {
  const st = useStore();
  const { t, lang } = useLang();
  const platform = usePlatform();
  const path = usePathname();
  useAppTheme();
  const router = useRouter();
  const [more, setMore] = useState(false);
  const karigar = st.role === 'karigar';
  const nav = NAV.filter((n) => (!n.manager || st.canManage) && (karigar ? !n.noKarigar : !n.karigarOnly) && (!n.feature || platform.features[n.feature]));
  const isOn = (h: string) => (h === '/app' ? path === '/app' : path.startsWith(h));
  // Offline support: keeps the app's files so it opens without internet.
  useEffect(() => {
    if (st.demo || !('serviceWorker' in navigator) || process.env.NODE_ENV !== 'production') return;
    // Needed for "Install app" too. The Offline mode switch controls saving work without internet (the queue).
    registerSW();
  }, [st.demo]);
  // A karigar login opens on their own work list.
  useEffect(() => { if (st.ready && karigar && (path === '/app' || path === '/app/')) router.replace('/app/my-work'); }, [st.ready, karigar, path, router]);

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
          <DesktopInstall />
          <ThemeSwitch />
          <LangSwitch className="dark" />
          <button className="side-logout" onClick={st.logout}><Icon name="logout" />{st.demo ? t('back') : t('logout')}</button>
        </div>
      </aside>

      <div className="main-wrap">
        <header className="topbar">
          <Link href="/app" aria-label="FitNStyle"><Logo /></Link>
          <div className="topbar-r"><ThemeButton /><LangSwitch className="dark" /><Link href="/app/settings" aria-label={t('nav_settings')}><Icon name="settings" /></Link></div>
        </header>
        <Tape className="mtape" />
        <UpdateBar />
        {!st.demo && <InstallBanner />}
        {platform.announcement.on && (platform.announcement[lang] || platform.announcement.en) && <div className={`banner ${platform.announcement.tone === 'warn' ? 'bad' : 'notice'}`} role="status">{platform.announcement[lang] || platform.announcement.en}</div>}
        {st.demo && <div className="banner demo">{t('demo_banner')} <Link href="/signup">{t('demo_signup')}</Link></div>}
        {!st.demo && st.access.mode === 'trial' && st.canManage && st.access.daysLeft <= 5 && <div className="banner">{t('trial_left', { n: st.access.daysLeft })} <Link href="/app/billing">{t('choose_plan')}</Link></div>}
        {st.offline && <div className="banner offline" role="status"><Icon name="wifi_off" />{t('offline_banner')}{st.pendingSync > 0 && <b> · {t('pending_n', { n: st.pendingSync })}</b>}</div>}
        {!st.offline && st.pendingSync > 0 && <div className="banner" role="status">{t('pending_n', { n: st.pendingSync })} <button className="linkbtn" onClick={() => void st.syncNow()}>{t('sync_now')}</button></div>}
        {!st.demo && st.access.mode === 'free' && st.canManage && <div className="banner notice">{t('free_mode', { c: platform.free_plan.max_customers, o: platform.free_plan.max_orders })} <Link href="/app/billing">{t('choose_plan')}</Link></div>}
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
