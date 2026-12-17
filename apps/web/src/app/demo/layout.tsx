import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Live demo', description: 'Try FitNStyle with a ready-made demo tailor shop. No sign-up needed.', alternates: { canonical: '/demo' } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
