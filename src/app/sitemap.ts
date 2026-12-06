import type { MetadataRoute } from 'next';
import { getPublicCategories, siteUrl } from '@/lib/public-site';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const categories = await getPublicCategories();
  const now = new Date();

  const pages: { path: string; priority: number }[] = [
    { path: '/', priority: 1 },
    { path: '/rooms', priority: 0.9 },
    { path: '/book', priority: 0.9 },
    { path: '/events', priority: 0.8 },
    { path: '/group-booking', priority: 0.5 },
    { path: '/about', priority: 0.6 },
    { path: '/contact', priority: 0.6 },
    { path: '/privacy', priority: 0.2 },
    { path: '/terms', priority: 0.2 },
  ];

  return [
    ...pages.map(({ path, priority }) => ({ url: `${base}${path === '/' ? '' : path}`, lastModified: now, priority })),
    ...categories.map((c) => ({ url: `${base}/rooms/${encodeURIComponent(c.id)}`, lastModified: now, priority: 0.8 })),
  ];
}
