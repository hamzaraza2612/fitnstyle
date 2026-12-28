'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { useLang } from '@/lib/lang';
import { SiteFooter, SiteHeader } from '@/components/site/Site';
import { InstallSteps, IosGuide, useInstall, useServiceWorker } from '@/components/InstallApp';
import { Icon } from '@/components/ui';

export function DownloadView() {
  const { t } = useLang();
  useServiceWorker();
  const { device, canPrompt, installed, prompt } = useInstall();
  const [qr, setQr] = useState('');
  const [help, setHelp] = useState(false);
  useEffect(() => {
    QRCode.toString(`${window.location.origin}/download`, { type: 'svg', margin: 2, width: 200, color: { dark: '#0A1325', light: '#FFFFFF' } }).then(setQr).catch(() => {});
  }, []);
  const [guide, setGuide] = useState(false);
  const go = async () => { if (canPrompt) await prompt(); else if (device === 'ios') setGuide(true); else setHelp(true); };
  return (
    <div className="site">
      <SiteHeader />
      <main className="s-sec dl-page">
        <div className="s-wrap dl-in">
          <div className="dl-copy">
            <img src="/brand/mark-192.png" alt="" width={84} height={84} className="dl-icon" />
            <h1 className="s-h2">{t('dl_title')}</h1>
            <p className="lead">{t('dl_sub')}</p>
            <ul className="dl-points">
              {(['dl_p1', 'dl_p2', 'dl_p3', 'dl_p4'] as const).map((k) => <li key={k}><Icon name="check" />{t(k)}</li>)}
            </ul>
            {installed ? (
              <div className="dl-done"><p>{t('dl_installed')}</p><Link href="/app" className="btn gold">{t('dl_open')}</Link></div>
            ) : device && device !== 'desktop' ? (
              <>
                {device !== 'inapp' && <button className="btn gold lg dl-btn" onClick={go}><Icon name="download" />{t('inst_btn')} FitNStyle</button>}
                {(help || device === 'ios' || device === 'inapp') && <InstallSteps device={device} />}
                {guide && <IosGuide onClose={() => setGuide(false)} />}
              </>
            ) : (
              <div className="dl-split">
                <div><h3>{t('dl_android')}</h3><InstallSteps device="android" /></div>
                <div><h3>{t('dl_iphone')}</h3><InstallSteps device="ios" /></div>
              </div>
            )}
          </div>
          {device === 'desktop' && (
            <div className="dl-qr">
              <h3>{t('dl_laptop')}</h3>
              {canPrompt && !installed ? <button className="btn gold dl-btn" onClick={() => void prompt()}><Icon name="download" />{t('inst_desktop')}</button> : <p className="dl-desk">{t('inst_desk_steps')}</p>}
              <hr />
              {qr && <div className="dl-qr-img" dangerouslySetInnerHTML={{ __html: qr }} />}
              <p>{t('dl_desktop')}</p>
            </div>
          )}
          {device && device !== 'desktop' && <img className="dl-phone" src="/media/phone-en.png" alt="" />}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
