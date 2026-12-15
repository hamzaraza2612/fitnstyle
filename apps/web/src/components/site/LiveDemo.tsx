'use client';
import { useEffect, useState } from 'react';
import { STATUSES, translate, type Lang } from '@fitnstyle/core';
import { SITE } from '@/lib/site-i18n';

const MEAS: [string, string, string][] = [['Kameez length', 'قمیض لمبائی', '40'], ['Chest', 'چھاتی', '42'], ['Sleeve', 'بازو', '24'], ['Waist', 'کمر', '38'], ['Collar', 'گلا', '15.5'], ['Shalwar', 'شلوار', '40']];

/** A self-running miniature of the app: an order moves along the tape, a slip prints, WhatsApp goes out. */
export function LiveDemo({ lang }: { lang: Lang }) {
  const [phase, setPhase] = useState(0);
  const s = SITE[lang];
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setPhase(5); return; }
    const id = setInterval(() => setPhase((p) => (p + 1) % 7), 1700);
    return () => clearInterval(id);
  }, []);
  const step = Math.min(phase, 3) + (phase >= 6 ? 1 : 0);
  const printed = phase >= 4;
  const sent = phase >= 5;
  const t = (k: Parameters<typeof translate>[1]) => translate(lang, k);

  return (
    <div className="live" role="img" aria-label={s.live_label}>
      <div className="live-win">
        <div className="live-bar"><i /><i /><i /><span>FitNStyle · Al-Noor Tailors</span></div>
        <div className="live-body">
          <div className="live-head">
            <div><small className="num">#1051</small><b>{lang === 'ur' ? 'احمد رضا' : 'Ahmed Raza'}</b><span>2 × {lang === 'ur' ? 'شلوار قمیض' : 'Shalwar Kameez'}</span></div>
            <span className={`pill s-${STATUSES[step]}`}>{t(`st_${STATUSES[step]}`)}</span>
          </div>
          <div className="live-tape">
            <div className="tape" />
            <div className="live-steps">
              {STATUSES.map((x, i) => <span key={x} className={i < step ? 'done' : i === step ? 'cur' : ''}>{t(`st_${x}`)}</span>)}
            </div>
          </div>
          <div className="live-meas">
            {MEAS.map(([en, ur, v], i) => <div key={en} style={{ animationDelay: `${i * 70}ms` }}><span>{lang === 'ur' ? ur : en}</span><b className="num">{v}</b></div>)}
          </div>
          <div className="live-money"><span>{t('total')} <b className="num">Rs 5,600</b></span><span>{t('balance')} <b className="num due">Rs 3,600</b></span></div>
          <div className={`live-wa ${sent ? 'on' : ''}`}>
            <span className="live-wa-ic" aria-hidden="true">✓✓</span>
            <p>{s.live_ready_msg}</p>
          </div>
        </div>
      </div>
      <div className="live-printer">
        <div className="live-slot" />
        <div className={`live-slip ${printed ? 'on' : ''}`}>
          <b>Al-Noor Tailors</b>
          <span className="num big">#1051</span>
          <span className="ln" /><span className="ln s" /><span className="ln" />
          <span className="qr" />
        </div>
        <span className={`live-tag ${printed ? 'on' : ''}`}>{s.live_slip}</span>
        <span className={`live-tag wa ${sent ? 'on' : ''}`}>{s.live_sent}</span>
      </div>
    </div>
  );
}
