import type { MetadataRoute } from 'next';
import { getSiteData, listLatest } from '../src/lib/firestoreServer';
import { SITE_URL } from '../src/lib/defaults';

export const revalidate = 600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [data, articles] = await Promise.all([getSiteData(), listLatest(500)]);
  const now = new Date();
  const fixed: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: now, changeFrequency: 'always', priority: 1 },
    { url: `${SITE_URL}/latest`, lastModified: now, changeFrequency: 'always', priority: 0.9 },
    { url: `${SITE_URL}/video`, lastModified: now, changeFrequency: 'hourly', priority: 0.7 },
    { url: `${SITE_URL}/photo`, lastModified: now, changeFrequency: 'hourly', priority: 0.6 },
    { url: `${SITE_URL}/local`, lastModified: now, changeFrequency: 'hourly', priority: 0.6 },
  ];
  const cats = data.categories.map((c) => ({
    url: `${SITE_URL}/category/${c.slug}`,
    lastModified: now,
    changeFrequency: 'hourly' as const,
    priority: 0.8,
  }));
  const pages = data.pages.map((p) => ({ url: `${SITE_URL}/page/${p.slug}`, changeFrequency: 'monthly' as const, priority: 0.3 }));
  const news = articles.map((a) => ({
    url: `${SITE_URL}/news/${a.id}`,
    lastModified: new Date(a.updatedAt || a.publishedAt),
    changeFrequency: 'daily' as const,
    priority: 0.7,
    images: a.imageUrl ? [a.imageUrl] : undefined,
  }));
  return [...fixed, ...cats, ...pages, ...news];
}
