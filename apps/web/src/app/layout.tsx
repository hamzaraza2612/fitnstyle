import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/500.css';
import '@fontsource/montserrat/600.css';
import '@fontsource/montserrat/700.css';
import '@fontsource/playfair-display/600.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/noto-nastaliq-urdu/400.css';
import '@fontsource/noto-nastaliq-urdu/700.css';
import './globals.css';
import { LangProvider } from '@/lib/lang';
import type { Lang } from '@fitnstyle/core';
import { serverPublicConfig } from '@/lib/supabase';
import { SEO, siteUrl } from '@/lib/seo';
import { MetaPixel } from '@/components/MetaPixel';
import { serverMarketing } from '@/lib/platform-server';

export async function generateMetadata(): Promise<Metadata> {
  const google = process.env.GOOGLE_SITE_VERIFICATION;
  const fbVerify = (await serverMarketing()).meta_domain_verification;
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: SEO.en.title, template: '%s | FitNStyle' },
    description: SEO.en.description,
    keywords: [...SEO.en.keywords, ...SEO.ur.keywords],
    applicationName: 'FitNStyle',
    authors: [{ name: 'FitNStyle' }],
    category: 'business',
    openGraph: {
      title: SEO.en.title, description: SEO.en.description, url: '/', siteName: 'FitNStyle', type: 'website',
      locale: 'en_PK', alternateLocale: ['ur_PK'],
      images: [{ url: '/brand/og.jpg', width: 1200, height: 630, alt: SEO.en.ogAlt }],
    },
    twitter: { card: 'summary_large_image', title: SEO.en.title, description: SEO.en.description, images: ['/brand/og.jpg'] },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
    ...(google ? { verification: { google } } : {}),
    formatDetection: { telephone: false },
    manifest: '/manifest.webmanifest',
    // iPhone / iPad: "Add to Home Screen" opens full screen like an app, with our name and icon.
    appleWebApp: { capable: true, title: 'FitNStyle', statusBarStyle: 'black-translucent' },
    other: { 'mobile-web-app-capable': 'yes', ...(fbVerify ? { 'facebook-domain-verification': fbVerify } : {}) },
  };
}

const THEME_BOOT = `try{if(/^\\/(app|login|signup|setup|admin)(\\/|$)/.test(location.pathname)){var t=localStorage.getItem('fns-theme')||'system';if(t==='system')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t;}}catch(e){}`;

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0A1325' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const c = await cookies();
  const h = await headers();
  const asked = h.get('x-fns-lang'); // set by proxy.ts for ?lang=ur / ?lang=en
  const lang: Lang = (asked || c.get('fns-lang')?.value) === 'ur' ? 'ur' : 'en';
  return (
    <html lang={lang} dir={lang === 'ur' ? 'rtl' : 'ltr'}>
      <head>
        {/* Runtime config for the browser (public values only: the anon key is meant to be public). */}
        <script dangerouslySetInnerHTML={{ __html: `window.__FNS=${JSON.stringify(serverPublicConfig()).replace(/</g, '\\u003c')}` }} />
        {/* App light / dark mode, set before the first paint so there is no flash. The website keeps its own look. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body>
        <LangProvider initial={lang}>{children}</LangProvider>
        <MetaPixel />
      </body>
    </html>
  );
}
