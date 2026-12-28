'use client';
import Link from 'next/link';
import { useState } from 'react';
import { STATUSES, translate } from '@fitnstyle/core';
import { LangSwitch, useLang } from '@/lib/lang';
import { SITE, type SiteKey } from '@/lib/site-i18n';
import { supportWa } from '@/lib/supabase';
import { usePlatform } from '@/lib/platform';
import { PeriodToggle, PlanCards } from '@/components/PlanCards';
import { InstallBanner, InstallLink, useServiceWorker } from '@/components/InstallApp';
import { WhatsAppFloat } from '@/components/WhatsAppFloat';
import { Icon, Logo } from '@/components/ui';
import { LiveDemo } from './LiveDemo';
import { LazyVideo } from './LazyVideo';

export function useSite() {
  const { lang } = useLang();
  return (k: SiteKey) => SITE[lang][k];
}

export function SiteHeader() {
  const s = useSite();
  const [open, setOpen] = useState(false);
  const links: [string, SiteKey][] = [['/#features', 'nav_features'], ['/#journey', 'nav_journey'], ['/#video', 'nav_video'], ['/#pricing', 'nav_pricing'], ['/#faq', 'nav_faq']];
  return (
    <header className="s-head">
      <div className="s-wrap s-head-in">
        <Link href="/" className="s-logo" aria-label="FitNStyle"><Logo /></Link>
        <nav className={`s-nav ${open ? 'open' : ''}`} onClick={() => setOpen(false)}>
          {links.map(([h, k]) => <a key={h} href={h}>{s(k)}</a>)}
          <InstallLink className="s-getapp" />
          <Link href="/login" className="s-login">{s('login')}</Link>
        </nav>
        <div className="s-head-r">
          <LangSwitch className="gold" />
          <Link href="/signup" className="btn gold sm s-head-cta">{s('trial')}</Link>
          <button className="s-burger" aria-label={s('menu')} aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="menu" /></button>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const s = useSite();
  const wa = (usePlatform().support_whatsapp || '').replace(/\D/g, '') || supportWa();
  return (
    <footer className="s-foot">
      <div className="s-wrap s-foot-in">
        <Logo full className="s-foot-logo" />
        <p className="s-foot-tag">{s('footer_tag')}</p>
        <nav>
          <Link href="/privacy">{s('footer_privacy')}</Link>
          <Link href="/terms">{s('footer_terms')}</Link>
          <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">{s('footer_contact')}</a>
          <InstallLink />
        </nav>
        <p className="s-copy">© {new Date().getFullYear()} FitNStyle · fitnstyle.fit · {s('footer_rights')}</p>
      </div>
    </footer>
  );
}

const FEATS: { icon: string; t: SiteKey; d: SiteKey }[] = [
  { icon: 'ruler', t: 'f1_t', d: 'f1_d' }, { icon: 'orders', t: 'f2_t', d: 'f2_d' }, { icon: 'print', t: 'f3_t', d: 'f3_d' },
  { icon: 'wa', t: 'f4_t', d: 'f4_d' }, { icon: 'karigar', t: 'f5_t', d: 'f5_d' }, { icon: 'customers', t: 'f6_t', d: 'f6_d' },
];

export function Home() {
  useServiceWorker();
  const { lang, t } = useLang();
  const s = useSite();
  const pf = usePlatform();
  const [period, setPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const qs: [SiteKey, SiteKey][] = [['q1', 'a1'], ['q2', 'a2'], ['q3', 'a3'], ['q4', 'a4'], ['q5', 'a5'], ['q6', 'a6']];
  return (
    <div className="site">
      <SiteHeader />
      <section className="s-hero">
        <div className="s-hero-bg" aria-hidden="true" />
        <div className="s-wrap s-hero-in">
          <div className="s-hero-copy">
            <h1>{s('hero_title').split(/(FitNStyle|\S+-\S+)/).map((part, i) => part === 'FitNStyle' ? <span key={i} className="s-brandword">{part}</span> : part.includes('-') ? <span key={i} className="nowrap">{part}</span> : part)}</h1>
            <p className="lead">{s('hero_sub')}</p>
            <div className="s-cta">
              <Link href="/signup" className="btn gold lg">{s('hero_cta')}</Link>
              <a href="#video" className="btn outline lg"><Icon name="play" />{s('hero_watch')}</a>
            </div>
            <p className="s-note">{s('hero_note')} <Link href="/demo">{s('hero_demo')} →</Link></p>
          </div>
        </div>
      </section>

      <section className="s-strip">
        <div className="s-wrap s-strip-in">
          {(['1', '2', '3'] as const).map((n) => <div key={n}><b>{s(`strip_${n}` as SiteKey)}</b><span>{s(`strip_${n}b` as SiteKey)}</span></div>)}
        </div>
      </section>

      <section className="s-sec s-live light">
        <div className="s-wrap s-live-in">
          <div>
            <p className="s-eyebrow"><span />{s('live_kicker')}</p>
            <h2 className="s-h2">{s('live_title')}</h2>
            <p className="lead">{s('live_sub')}</p>
            <Link href="/demo" className="btn outline">{s('hero_demo')}</Link>
          </div>
          <LiveDemo lang={lang} />
        </div>
      </section>

      <section id="journey" className="s-sec s-journey">
        <div className="s-wrap">
          <h2 className="s-h2 c">{s('journey_title')}</h2>
          <p className="lead c">{s('journey_sub')}</p>
          <ol className="s-steps">
            {STATUSES.map((st) => (
              <li key={st} className={st === 'delivered' ? 'last' : ''}>
                <span className="dot" aria-hidden="true" />
                <b>{translate(lang, `st_${st}`)}</b>
                <p>{s(`j_${st}` as SiteKey)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="features" className="s-sec s-features light">
        <div className="s-wrap">
          <h2 className="s-h2 c">{s('feat_title')}</h2>
          <p className="lead c">{s('feat_sub')}</p>
          <div className="s-feats">
            {FEATS.map((f) => (
              <article key={f.t} className="s-feat"><span className="s-feat-ic"><Icon name={f.icon} /></span><h3>{s(f.t)}</h3><p>{s(f.d)}</p></article>
            ))}
          </div>
        </div>
      </section>

      <section className="s-sec s-craft">
        <div className="s-wrap s-craft-in">
          <figure className="s-clip">
            <LazyVideo src="/media/craft-clip.mp4" poster="/media/craft-poster.jpg" />
          </figure>
          <div>
            <p className="s-eyebrow"><span />{s('craft_kicker')}</p>
            <h2 className="s-h2">{s('craft_title')}</h2>
            <p className="lead">{s('craft_sub')}</p>
          </div>
        </div>
      </section>

      <section id="video" className="s-sec s-video light">
        <div className="s-wrap s-video-in">
          <div>
            <p className="s-eyebrow"><span />FitNStyle</p>
            <h2 className="s-h2">{s('video_title')}</h2>
            <p className="lead">{s('video_sub')}</p>
            <Link href="/demo" className="btn outline">{s('hero_demo')}</Link>
          </div>
          <div className="s-player">
            <video controls preload="none" playsInline poster="/media/demo-poster.jpg">
              <source src="/media/fitnstyle-demo.mp4" type="video/mp4" />
            </video>
          </div>
        </div>
      </section>

      <section className="s-sec s-sand">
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

      <section id="pricing" className="s-sec s-pricing light">
        <div className="s-wrap">
          <h2 className="s-h2 c">{s('pricing_title')}</h2>
          <p className="lead c">{12 - (pf.yearly_months || 10) > 0 ? t('pricing_sub_dyn', { d: pf.trial_days, n: 12 - (pf.yearly_months || 10) }) : t('pricing_sub_trial', { d: pf.trial_days })}</p>
          <div className="c"><PeriodToggle period={period} setPeriod={setPeriod} /></div>
          <PlanCards period={period} action={(p) => <Link href="/signup" className={`btn block ${p.highlight ? 'gold' : 'outline'}`}>{s('pricing_cta')}</Link>} />
        </div>
      </section>

      <section id="faq" className="s-sec s-faqsec">
        <div className="s-wrap s-faq">
          <h2 className="s-h2">{s('faq_title')}</h2>
          <div>{qs.map(([q, a]) => <details key={q}><summary>{s(q)}</summary><p>{s(a)}</p></details>)}</div>
        </div>
      </section>

      <section className="s-final">
        <div className="s-wrap">
          <h2>{s('cta_title')}</h2><p>{s('cta_sub')}</p>
          <div className="s-cta center"><Link href="/signup" className="btn gold lg">{s('hero_cta')}</Link><Link href="/demo" className="btn outline lg">{s('hero_demo')}</Link></div>
        </div>
      </section>
      <SiteFooter />
      <WhatsAppFloat />
      <InstallBanner />
    </div>
  );
}
