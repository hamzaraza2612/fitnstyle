import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import '@fontsource/hanken-grotesk/400.css';
import '@fontsource/hanken-grotesk/500.css';
import '@fontsource/hanken-grotesk/600.css';
import '@fontsource/hanken-grotesk/700.css';
import '@fontsource/hanken-grotesk/800.css';
import '@fontsource/noto-nastaliq-urdu/400.css';
import '@fontsource/noto-nastaliq-urdu/700.css';
import './globals.css';
import { LangProvider } from '@/lib/lang';
import type { Lang } from '@fitnstyle/core';
import { serverPublicConfig } from '@/lib/supabase';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.PUBLIC_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://fitnstyle.fit'),
  title: { default: 'FitNStyle | Tailor shop management software', template: '%s | FitNStyle' },
  description: 'Run your tailor shop from your phone or computer: customer measurements, orders, receipt slips, karigar accounts, WhatsApp messages and reports. In English and Urdu.',
  openGraph: { title: 'FitNStyle', description: 'Tailor shop software in English and Urdu', url: '/', siteName: 'FitNStyle', type: 'website' },
  icons: { icon: '/icon.svg' },
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#1D2B53' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const c = await cookies();
  const lang: Lang = c.get('fns-lang')?.value === 'ur' ? 'ur' : 'en';
  return (
    <html lang={lang} dir={lang === 'ur' ? 'rtl' : 'ltr'}>
      <head>
        {/* Runtime config for the browser (public values only: the anon key is meant to be public). */}
        <script dangerouslySetInnerHTML={{ __html: `window.__FNS=${JSON.stringify(serverPublicConfig()).replace(/</g, '\\u003c')}` }} />
      </head>
      <body>
        <LangProvider initial={lang}>{children}</LangProvider>
      </body>
    </html>
  );
}
