import type { Metadata } from 'next';
import { StartView } from './view';

/** Landing page for ads (Facebook / Instagram / TikTok). Not in search results: ads send people here. */
export const metadata: Metadata = {
  title: 'Free tailor shop app — orders, measurements, slips',
  description: 'Run your tailor shop from your phone: orders, measurements, karigar, slips and payments. Start free.',
  alternates: { canonical: '/start' },
  robots: { index: false, follow: true },
};

export default function StartPage() {
  return <StartView />;
}
