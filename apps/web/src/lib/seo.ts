import { PLANS, type Lang } from '@fitnstyle/core';
import { SITE } from './site-i18n';

/** Public address of the site, used in canonical links, the sitemap and structured data. */
export function siteUrl(): string {
  return (process.env.PUBLIC_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://fitnstyle.fit').replace(/\/+$/, '');
}

export const SEO: Record<Lang, { title: string; description: string; keywords: string[]; ogAlt: string }> = {
  en: {
    title: 'FitNStyle | Tailor Management Software for Pakistan, in Urdu and English',
    description: 'FitNStyle is tailor shop software for Pakistan. Save customer measurements, track orders, print receipt and karigar slips, send WhatsApp updates and keep accounts, in Urdu and English. 14-day free trial.',
    keywords: [
      'tailor software', 'tailor management system', 'tailor shop software Pakistan', 'tailor app', 'darzi app', 'darzi software',
      'tailor measurement app', 'tailoring software', 'boutique management software', 'tailor billing software', 'silai software',
      'tailor order tracking', 'karigar slip', 'shalwar kameez measurement app', 'tailor software Urdu', 'FitNStyle',
    ],
    ogAlt: 'FitNStyle: tailor management software for Pakistan',
  },
  ur: {
    title: 'فٹ این اسٹائل | درزی کی دکان کا سافٹ ویئر، اردو اور انگریزی میں',
    description: 'فٹ این اسٹائل پاکستانی درزیوں کے لیے ٹیلر مینجمنٹ سسٹم ہے۔ کسٹمر کا ناپ، آرڈر، رسید اور کاریگر سلپ، واٹس ایپ پیغام اور حساب، سب ایک ایپ میں۔ 14 دن مفت۔',
    keywords: ['درزی سافٹ ویئر', 'ٹیلر مینجمنٹ سسٹم', 'درزی ایپ', 'ٹیلر شاپ سافٹ ویئر', 'ناپ کی ایپ', 'سلائی سافٹ ویئر', 'کاریگر سلپ', 'فٹ این اسٹائل'],
    ogAlt: 'فٹ این اسٹائل: درزی کی دکان کا سافٹ ویئر',
  },
};

/** Structured data for Google: the organisation, the website, the app with its prices, and the FAQ. */
export function homeJsonLd(lang: Lang, prices?: Record<string, { monthly: number }> | null) {
  const url = siteUrl();
  const s = SITE[lang];
  const pageUrl = lang === 'ur' ? `${url}/?lang=ur` : `${url}/`;
  const qa = (['1', '2', '3', '4', '5', '6'] as const).map((n) => ({
    '@type': 'Question',
    name: s[`q${n}`],
    acceptedAnswer: { '@type': 'Answer', text: s[`a${n}`] },
  }));
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${url}/#org`, name: 'FitNStyle', url, logo: `${url}/brand/mark-512.png`, areaServed: 'PK' },
      { '@type': 'WebSite', '@id': `${url}/#website`, name: 'FitNStyle', url, inLanguage: ['en', 'ur'], publisher: { '@id': `${url}/#org` } },
      {
        '@type': 'SoftwareApplication',
        name: 'FitNStyle',
        url: pageUrl,
        applicationCategory: 'BusinessApplication',
        applicationSubCategory: 'Tailor management system',
        operatingSystem: 'Web, Android, iOS',
        inLanguage: ['en', 'ur'],
        description: SEO[lang].description,
        image: `${url}/brand/og.jpg`,
        publisher: { '@id': `${url}/#org` },
        offers: PLANS.map((p) => ({ '@type': 'Offer', name: `FitNStyle ${p.key}`, price: Number(prices?.[p.key]?.monthly ?? p.monthly), priceCurrency: 'PKR', url: `${url}/signup` })),
      },
      { '@type': 'FAQPage', inLanguage: lang, mainEntity: qa },
    ],
  };
}
