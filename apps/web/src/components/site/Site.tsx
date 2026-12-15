'use client';
import Link from 'next/link';
import { useState } from 'react';
import { LangSwitch, useLang } from '@/lib/lang';
import { SITE, type SiteKey } from '@/lib/site-i18n';
import { supportWa } from '@/lib/supabase';
import { PeriodToggle, PlanCards } from '@/components/PlanCards';
import { Icon } from '@/components/ui';
import { LiveDemo } from './LiveDemo';

export function useSite() {
  const { lang } = useLang();
  return (k: SiteKey) => SITE[lang][k];
}

export function SiteHeader() {
  const s = useSite();
  const [open, setOpen] = useState(false);
  const links: [string, SiteKey][] = [['#features', 'nav_features'], ['#video', 'nav_video'], ['#pricing', 'nav_pricing'], ['#faq', 'nav_faq']];
  return (
    <header className="s-head">
      <div className="s-wrap s-head-in">
        <Link href="/" className="s-logo"><img src="/icon.svg" alt="" width={30} height={30} />FitNStyle</Link>
        <nav className={`s-nav ${open ? 'open' : ''}`} onClick={() => setOpen(false)}>
          {links.map(([h, k]) => <a key={h} href={h}>{s(k)}</a>)}
          <Link href="/login" className="s-login">{s('login')}</Link>
        </nav>
        <div className="s-head-r">
          <LangSwitch className="dark" />
          <Link href="/signup" className="btn tape-btn sm">{s('trial')}</Link>
          <button className="s-burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="menu" /></button>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const s = useSite();
  return (
    <footer className="s-foot">
      <div className="tape" />
      <div className="s-wrap s-foot-in">
        <div><b className="s-logo light"><img src="/icon.svg" alt="" width={26} height={26} />FitNStyle</b><p>fitnstyle.fit</p></div>
        <nav>
          <Link href="/privacy">{s('footer_privacy')}</Link>
          <Link href="/terms">{s('footer_terms')}</Link>
          <a href={`https://wa.me/${supportWa()}`} target="_blank" rel="noopener noreferrer">{s('footer_contact')}</a>
        </nav>
        <p className="s-copy">© {new Date().getFullYear()} FitNStyle. {s('footer_rights')}</p>
      </div>
    </footer>
  );
}

const FEATS: { icon: string; t: SiteKey; d: SiteKey }[] = [
  { icon: 'ruler', t: 'f1_t', d: 'f1_d' }, { icon: 'orders', t: 'f2_t', d: 'f2_d' }, { icon: 'print', t: 'f3_t', d: 'f3_d' },
  { icon: 'wa', t: 'f4_t', d: 'f4_d' }, { icon: 'karigar', t: 'f5_t', d: 'f5_d' }, { icon: 'customers', t: 'f6_t', d: 'f6_d' },
];

export function Home() {
  const { lang } = useLang();
  const s = useSite();
  const [period, setPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const qs: [SiteKey, SiteKey][] = [['q1', 'a1'], ['q2', 'a2'], ['q3', 'a3'], ['q4', 'a4'], ['q5', 'a5'], ['q6', 'a6']];
  return (
    <div className="site">
      <SiteHeader />
      <section className="s-hero">
        <div className="s-wrap s-hero-in">
          <div className="s-hero-copy">
            <h1>{s('hero_title')}</h1>
            <p className="lead">{s('hero_sub')}</p>
            <div className="s-cta">
              <Link href="/signup" className="btn tape-btn lg">{s('hero_cta')}</Link>
              <Link href="/demo" className="btn ghost lg">{s('hero_demo')}</Link>
            </div>
            <p className="s-note">{s('hero_note')}</p>
          </div>
          <LiveDemo lang={lang} />
        </div>
        <div className="tape s-hero-tape" />
      </section>

      <section className="s-strip">
        <div className="s-wrap s-strip-in">
          {(['1', '2', '3'] as const).map((n) => <div key={n}><b>{s(`strip_${n}` as SiteKey)}</b><span>{s(`strip_${n}b` as SiteKey)}</span></div>)}
        </div>
      </section>

      <section id="features" className="s-sec">
        <div className="s-wrap">
          <h2 className="s-h2">{s('feat_title')}</h2>
          <div className="s-feats">
            {FEATS.map((f) => (
              <article key={f.t} className="s-feat"><span className="s-feat-ic"><Icon name={f.icon} /></span><h3>{s(f.t)}</h3><p>{s(f.d)}</p></article>
            ))}
          </div>
        </div>
      </section>

      <section className="s-sec alt">
        <div className="s-wrap">
          <h2 className="s-h2">{s('how_title')}</h2>
          <ol className="s-how">
            {(['1', '2', '3'] as const).map((n) => <li key={n}><span className="s-how-n num">{n}</span><h3>{s(`how_${n}t` as SiteKey)}</h3><p>{s(`how_${n}d` as SiteKey)}</p></li>)}
          </ol>
        </div>
      </section>

      <section id="video" className="s-sec s-video">
        <div className="s-wrap s-video-in">
          <div><h2 className="s-h2">{s('video_title')}</h2><p className="lead">{s('video_sub')}</p><Link href="/demo" className="btn tape-btn">{s('hero_demo')}</Link></div>
          <div className="s-player">
            <video controls preload="metadata" playsInline poster="/media/demo-poster.jpg">
              <source src="/media/fitnstyle-demo.mp4" type="video/mp4" />
            </video>
          </div>
        </div>
      </section>

      <section className="s-sec">
        <div className="s-wrap s-two">
          <div className="s-two-copy">
            <h2 className="s-h2">{s('urdu_title')}</h2><p className="lead">{s('urdu_sub')}</p>
            <h2 className="s-h2 gap">{s('mobile_title')}</h2><p className="lead">{s('mobile_sub')}</p>
          </div>
          <div className="s-phones">
            <figure className="s-phone"><img src="/media/phone-ur.png" alt="" loading="lazy" /></figure>
            <figure className="s-phone back"><img src="/media/phone-en.png" alt="" loading="lazy" /></figure>
          </div>
        </div>
      </section>

      <section id="pricing" className="s-sec alt">
        <div className="s-wrap">
          <h2 className="s-h2">{s('pricing_title')}</h2>
          <p className="lead">{s('pricing_sub')}</p>
          <PeriodToggle period={period} setPeriod={setPeriod} />
          <PlanCards period={period} action={() => <Link href="/signup" className="btn primary block">{s('pricing_cta')}</Link>} />
        </div>
      </section>

      <section id="faq" className="s-sec">
        <div className="s-wrap s-faq">
          <h2 className="s-h2">{s('faq_title')}</h2>
          <div>{qs.map(([q, a]) => <details key={q}><summary>{s(q)}</summary><p>{s(a)}</p></details>)}</div>
        </div>
      </section>

      <section className="s-final">
        <div className="s-wrap">
          <h2>{s('cta_title')}</h2><p>{s('cta_sub')}</p>
          <div className="s-cta center"><Link href="/signup" className="btn primary lg">{s('hero_cta')}</Link><Link href="/demo" className="btn lg">{s('hero_demo')}</Link></div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
