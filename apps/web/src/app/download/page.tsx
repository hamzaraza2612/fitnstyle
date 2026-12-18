import type { Metadata } from 'next';
import { DownloadView } from './view';

export const metadata: Metadata = {
  title: 'Download the app',
  description: 'Install FitNStyle on your Android phone or iPhone straight from the website. Free, small, works offline.',
  alternates: { canonical: '/download' },
};

export default function DownloadPage() {
  return <DownloadView />;
}
