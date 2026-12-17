import type { Metadata } from 'next';
import { headers } from 'next/headers';
import type { Lang } from '@fitnstyle/core';
import { Home } from '@/components/site/Site';
import { SEO, homeJsonLd } from '@/lib/seo';

// The Urdu home page lives at /?lang=ur so search engines can index it; the English one at /.
async function pageLang(): Promise<Lang> {
  return (await headers()).get('x-fns-lang') === 'ur' ? 'ur' : 'en';
}

export async function generateMetadata(): Promise<Metadata> {
  const lang = await pageLang();
  const m = SEO[lang];
  return {
    title: { absolute: m.title },
    description: m.description,
    alternates: { canonical: lang === 'ur' ? '/?lang=ur' : '/', languages: { en: '/', ur: '/?lang=ur', 'x-default': '/' } },
    openGraph: {
      title: m.title, description: m.description, url: lang === 'ur' ? '/?lang=ur' : '/', siteName: 'FitNStyle', type: 'website',
      locale: lang === 'ur' ? 'ur_PK' : 'en_PK', images: [{ url: '/brand/og.jpg', width: 1200, height: 630, alt: m.ogAlt }],
    },
  };
}

export default async function Page() {
  const lang = await pageLang();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd(lang)).replace(/</g, '\\u003c') }} />
      <Home />
    </>
  );
}
