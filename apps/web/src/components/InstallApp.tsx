'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useLang } from '@/lib/lang';
import { Icon } from './ui';

/* --------------------------------------------------------------------------
 * "Install the app" on phones.
 * Android (Chrome, Edge, Samsung Internet): the browser's own install prompt; FitNStyle lands in the app drawer
 * like any app. iPhone / iPad: Safari has no prompt, so we show the 3 steps (Share → Add to Home Screen → Add).
 * TikTok, Facebook, Instagram and other in-app browsers cannot install apps: we ask to open the page in Chrome / Safari.
 * ------------------------------------------------------------------------ */

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
let deferred: BIPEvent | null = null;
let installedNow = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as BIPEvent; emit(); });
  window.addEventListener('appinstalled', () => { deferred = null; installedNow = true; emit(); });
}

export type Device = 'android' | 'ios' | 'inapp' | 'desktop';
function detect(): Device {
  const ua = navigator.userAgent || '';
  if (/FBAN|FBAV|FB_IAB|Instagram|musical_ly|TikTok|BytedanceWebview|Snapchat|Line\/|LinkedInApp|Twitter|; wv\)/i.test(ua)) return 'inapp';
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}
export const isStandalone = () => typeof window !== 'undefined'
  && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true);

/** Keeps the offline/installer helper registered on the website too: browsers only offer "Install" when it is. */
export function useServiceWorker() {
  useEffect(() => {
    if (!('serviceWorker' in navigator) || process.env.NODE_ENV !== 'production') return;
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
}

export function useInstall() {
  const ready = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => !!deferred, () => false);
  const done = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => installedNow, () => false);
  const [device, setDevice] = useState<Device | null>(null);
  const [standalone, setStandalone] = useState(false);
  useEffect(() => { setDevice(detect()); setStandalone(isStandalone()); }, []);
  const prompt = async () => {
    if (!deferred) return false;
    const e = deferred;
    await e.prompt();
    const r = await e.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
    if (r.outcome === 'accepted') { deferred = null; installedNow = true; emit(); }
    return r.outcome === 'accepted';
  };
  return { device, canPrompt: ready, installed: done || standalone, prompt };
}

/** Steps for phones without a one-tap install. */
export function InstallSteps({ device }: { device: Device }) {
  const { t } = useLang();
  const [copied, setCopied] = useState(false);
  if (device === 'inapp') {
    const url = typeof window !== 'undefined' ? window.location.origin + '/download' : '';
    return (
      <div className="inst-steps">
        <p>{t('inst_inapp')}</p>
        <ol><li>{t('inst_inapp_1')}</li><li>{t('inst_inapp_2')}</li></ol>
        <button className="btn sm" onClick={() => { navigator.clipboard?.writeText(url).then(() => setCopied(true)).catch(() => {}); }}>
          <Icon name="link" />{copied ? t('link_copied') : t('inst_copy')}
        </button>
      </div>
    );
  }
  if (device === 'ios') {
    return (
      <ol className="inst-steps">
        <li>{t('inst_ios_1')} <span className="ios-share" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg></span></li>
        <li>{t('inst_ios_2')}</li>
        <li>{t('inst_ios_3')}</li>
      </ol>
    );
  }
  return (
    <ol className="inst-steps">
      <li>{t('inst_and_1')} <b aria-hidden="true">⋮</b></li>
      <li>{t('inst_and_2')}</li>
      <li>{t('inst_and_3')}</li>
    </ol>
  );
}

const HIDE_KEY = 'fns-install-hide';

/** Bottom bar on phones: "Get the FitNStyle app". Hidden on computers, inside the installed app, and for 7 days after "Not now". */
export function InstallBanner() {
  const { t } = useLang();
  const { device, canPrompt, installed, prompt } = useInstall();
  const [hidden, setHidden] = useState(true);
  const [steps, setSteps] = useState(false);
  useEffect(() => {
    try { const until = Number(localStorage.getItem(HIDE_KEY) || 0); setHidden(until > Date.now()); } catch { setHidden(false); }
  }, []);
  if (!device || device === 'desktop' || installed || hidden) return null;
  const later = () => { try { localStorage.setItem(HIDE_KEY, String(Date.now() + 7 * 864e5)); } catch {} setHidden(true); };
  const go = async () => { if (canPrompt) { if (await prompt()) setHidden(true); } else setSteps(true); };
  return (
    <div className="inst-bar" role="dialog" aria-label={t('inst_title')}>
      <div className="inst-row">
        <img src="/brand/mark-192.png" alt="" width={44} height={44} />
        <div className="inst-txt"><b>{t('inst_title')}</b><small>{t('inst_sub')}</small></div>
        <button className="btn gold sm" onClick={go}><Icon name="download" />{t('inst_btn')}</button>
        <button className="inst-x" aria-label={t('inst_later')} onClick={later}><Icon name="close" /></button>
      </div>
      {steps && <InstallSteps device={device} />}
    </div>
  );
}

/** Small "Get the app" link for menus. */
export function InstallLink({ className = '' }: { className?: string }) {
  const { t } = useLang();
  const { installed } = useInstall();
  if (installed) return null;
  return <Link href="/download" className={className}><Icon name="download" />{t('inst_menu')}</Link>;
}

/** Laptop / computer: an "Install on this computer" button in the app's side bar (Chrome and Edge). */
export function DesktopInstall() {
  const { t } = useLang();
  const { device, canPrompt, installed, prompt } = useInstall();
  if (device !== 'desktop' || installed || !canPrompt) return null;
  return <button className="btn sm outline deskinstall" onClick={() => void prompt()}><Icon name="download" />{t('inst_desktop')}</button>;
}
