'use client';
import { useEffect, useState } from 'react';
import { useLang } from '@/lib/lang';

/**
 * Updates. Every phone and laptop checks for a new version when the app opens, every 30 minutes, and when it comes
 * back to the screen. A new version installs itself in the background; this bar offers to switch to it right away
 * (otherwise it is used the next time the app is opened).
 */
export function UpdateBar() {
  const { t } = useLang();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!('serviceWorker' in navigator) || process.env.NODE_ENV !== 'production') return;
    const hadController = !!navigator.serviceWorker.controller;
    const onChange = () => { if (hadController) setReady(true); };
    navigator.serviceWorker.addEventListener('controllerchange', onChange);
    const check = () => navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => {});
    const every = setInterval(check, 30 * 60_000);
    const vis = () => { if (document.visibilityState === 'visible') void check(); };
    document.addEventListener('visibilitychange', vis);
    void check();
    return () => { navigator.serviceWorker.removeEventListener('controllerchange', onChange); clearInterval(every); document.removeEventListener('visibilitychange', vis); };
  }, []);
  if (!ready) return null;
  return (
    <div className="banner notice updatebar" role="status">
      {t('update_ready')} <button className="btn sm primary" onClick={() => window.location.reload()}>{t('update_now')}</button>
    </div>
  );
}
