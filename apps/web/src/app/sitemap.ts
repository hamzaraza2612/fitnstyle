import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const u = siteUrl();
  const now = new Date();
  const home = { en: `${u}/`, ur: `${u}/?lang=ur` };
  return [
    { url: `${u}/`, lastModified: now, changeFrequency: 'weekly', priority: 1, alternates: { languages: home } },
    { url: `${u}/?lang=ur`, lastModified: now, changeFrequency: 'weekly', priority: 0.9, alternates: { languages: home } },
    { url: `${u}/signup`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${u}/demo`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${u}/download`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${u}/login`, lastModified: now, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${u}/privacy`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${u}/terms`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ];
}
