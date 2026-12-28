'use client';
import Link from 'next/link';
import { rs } from '@fitnstyle/core';
import { useLang } from '@/lib/lang';
import { plansFrom, usePlatform } from '@/lib/platform';
import { SiteFooter, SiteHeader } from '@/components/site/Site';
import { WhatsAppFloat } from '@/components/WhatsAppFloat';
import { useServiceWorker } from '@/components/InstallApp';
import { Icon } from '@/components/ui';

const COPY = {
  en: {
    kicker: 'For tailor shops in Pakistan',
    h1: 'Your whole tailor shop, on your phone.',
    sub: 'Book orders, save every measurement, give work to karigar, print slips and send WhatsApp updates. Start free today, no card needed.',
    cta: 'Start free', demo: 'Try the demo', note: 'Free plan for small shops · 14-day full trial · Urdu and English',
    pains: 'Sound familiar?',
    p: ['Measurement registers get lost or torn', 'Customers call again and again: "Is my suit ready?"', 'No one knows how much advance and balance is due', 'Karigar wages and advances in a notebook'],
    fix: 'FitNStyle fixes it',
    b: [
      ['ruler', 'Measurements forever', 'Every customer and family member, with old sizes kept.'],
      ['wa', 'WhatsApp updates', 'One tap: "Your order is ready". Customers track by QR.'],
      ['print', 'Slips in seconds', 'Receipt with QR and barcode, karigar copy, measurement slip.'],
      ['karigar', 'Karigar and wages', 'Who has which piece, per-piece or salary, advances.'],
      ['billing', 'Money clear', 'Advance, balance, cash drawer by JazzCash, Easypaisa, cash.'],
      ['wifi_off', 'Works offline', 'No internet? Keep working. It syncs on its own.'],
    ],
    video: 'See it in 85 seconds', price: 'Simple prices', free: 'Free', freeNote: '30 customers, 30 orders a month',
    per: '/month', seeAll: 'See all plans', last: 'Start in 2 minutes', lastSub: 'Sign up with your mobile number. Your shop is ready right away.',
    faq: [['Do I need a computer?', 'No. It runs on any Android phone or iPhone, and on a laptop too.'],
      ['Is my data safe?', 'Yes. Each shop sees only its own data, and you can download a full backup any time.'],
      ['How do I pay?', 'JazzCash or Easypaisa from inside the app. No card needed.']],
  },
  ur: {
    kicker: 'پاکستان کی درزی دکانوں کے لیے',
    h1: 'آپ کی پوری درزی دکان، آپ کے فون میں۔',
    sub: 'آرڈر بک کریں، ہر ناپ محفوظ رکھیں، کاریگر کو کام دیں، سلپ پرنٹ کریں اور واٹس ایپ پر اپڈیٹ بھیجیں۔ آج ہی مفت شروع کریں، کارڈ کی ضرورت نہیں۔',
    cta: 'مفت شروع کریں', demo: 'ڈیمو دیکھیں', note: 'چھوٹی دکان کے لیے فری پلان · 14 دن مکمل ٹرائل · اردو اور انگلش',
    pains: 'کیا یہ مسئلے آپ کے بھی ہیں؟',
    p: ['ناپ کے رجسٹر گم یا پھٹ جاتے ہیں', 'کسٹمر بار بار فون کرتے ہیں: "میرا سوٹ تیار ہے؟"', 'کس کا کتنا ایڈوانس اور کتنا باقی ہے، پتہ نہیں چلتا', 'کاریگر کی اجرت اور ایڈوانس کاپی میں'],
    fix: 'FitNStyle یہ سب حل کرتا ہے',
    b: [
      ['ruler', 'ناپ ہمیشہ محفوظ', 'ہر کسٹمر اور فیملی ممبر، پرانے ناپ بھی محفوظ۔'],
      ['wa', 'واٹس ایپ اپڈیٹ', 'ایک کلک: "آپ کا آرڈر تیار ہے"۔ کسٹمر QR سے ٹریک کرے۔'],
      ['print', 'سیکنڈوں میں سلپ', 'QR اور بارکوڈ والی رسید، کاریگر کاپی، ناپ کی سلپ۔'],
      ['karigar', 'کاریگر اور اجرت', 'کس کے پاس کون سا پیس، فی پیس یا تنخواہ، ایڈوانس۔'],
      ['billing', 'حساب صاف', 'ایڈوانس، باقی، جاز کیش، ایزی پیسہ اور کیش کا حساب۔'],
      ['wifi_off', 'انٹرنیٹ کے بغیر بھی', 'انٹرنیٹ نہیں؟ کام جاری رکھیں، بعد میں خود سنک۔'],
    ],
    video: '85 سیکنڈ میں دیکھیں', price: 'آسان قیمتیں', free: 'فری', freeNote: '30 کسٹمر، مہینے کے 30 آرڈر',
    per: '/مہینہ', seeAll: 'تمام پلان دیکھیں', last: '2 منٹ میں شروع کریں', lastSub: 'اپنے موبائل نمبر سے سائن اپ کریں۔ آپ کی دکان فوراً تیار۔',
    faq: [['کیا کمپیوٹر چاہیے؟', 'نہیں۔ کسی بھی اینڈرائیڈ فون یا آئی فون پر چلتا ہے، لیپ ٹاپ پر بھی۔'],
      ['کیا میرا ڈیٹا محفوظ ہے؟', 'جی ہاں۔ ہر دکان صرف اپنا ڈیٹا دیکھتی ہے، اور آپ کبھی بھی مکمل بیک اپ لے سکتے ہیں۔'],
      ['ادائیگی کیسے ہوگی؟', 'ایپ کے اندر جاز کیش یا ایزی پیسہ سے۔ کارڈ کی ضرورت نہیں۔']],
  },
};

export function StartView() {
  const { lang } = useLang();
  useServiceWorker();
  const c = COPY[lang];
  const pf = usePlatform();
  const plans = plansFrom(pf);
  return (
    <div className="site lp">
      <SiteHeader />
      <main>
        <section className="lp-hero">
          <div className="s-wrap lp-hero-in">
            <div>
              <p className="lp-kicker">{c.kicker}</p>
              <h1>{c.h1}</h1>
              <p className="lp-sub">{c.sub}</p>
              <div className="lp-ctas">
                <Link href="/signup" className="btn gold lg">{c.cta}</Link>
                <Link href="/demo" className="btn outline lg">{c.demo}</Link>
              </div>
              <p className="lp-note">{c.note}</p>
            </div>
            <img className="lp-phone" src={lang === 'ur' ? '/media/phone-ur.png' : '/media/phone-en.png'} alt="" width={300} />
          </div>
        </section>
        <section className="lp-sec lp-light">
          <div className="s-wrap">
            <h2>{c.pains}</h2>
            <ul className="lp-pains">{c.p.map((x) => <li key={x}><Icon name="close" />{x}</li>)}</ul>
            <h2 className="lp-fix">{c.fix}</h2>
            <div className="lp-grid">
              {c.b.map(([ic, h, d]) => <article key={h}><span><Icon name={ic} /></span><h3>{h}</h3><p>{d}</p></article>)}
            </div>
          </div>
        </section>
        <section className="lp-sec">
          <div className="s-wrap lp-video">
            <h2>{c.video}</h2>
            <video controls playsInline preload="none" poster="/media/demo-poster.jpg" src="/media/fitnstyle-demo.mp4" />
          </div>
        </section>
        <section className="lp-sec lp-light" id="pricing">
          <div className="s-wrap">
            <h2>{c.price}</h2>
            <div className="lp-prices">
              {pf.free_plan.on && <div className="lp-price"><b>{c.free}</b><span className="num">{rs(0)}</span><small>{c.freeNote}</small></div>}
              {plans.map((p) => <div key={p.key} className={`lp-price ${p.highlight ? 'hl' : ''}`}><b>{(lang === 'ur' ? p.name_ur : p.name_en) || ({ basic: 'Basic', starter: 'Starter', pro: 'Pro', plus: 'Shop Plus' } as Record<string, string>)[p.key]}</b><span className="num">{rs(p.monthly)}<em>{c.per}</em></span></div>)}
            </div>
            <p className="center"><Link href="/#pricing" className="linkbtn">{c.seeAll}</Link></p>
            <div className="lp-faq">{c.faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
          </div>
        </section>
        <section className="lp-sec lp-last">
          <div className="s-wrap center">
            <h2>{c.last}</h2>
            <p className="lp-sub">{c.lastSub}</p>
            <Link href="/signup" className="btn gold lg">{c.cta}</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
      <div className="lp-sticky"><Link href="/signup" className="btn gold">{c.cta}</Link></div>
      <WhatsAppFloat />
    </div>
  );
}
