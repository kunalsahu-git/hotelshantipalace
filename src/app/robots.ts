import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/public-site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/api', '/bill', '/checkin-upload', '/booking-confirmed'],
      },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
