import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Start your free trial', description: 'Create your FitNStyle tailor shop in 2 minutes. 14 days free, no card required.', alternates: { canonical: '/signup' } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
