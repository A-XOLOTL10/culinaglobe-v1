import type { MetadataRoute } from 'next';
import { SITE } from '@/config/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // Nothing here is secret; these paths are just worthless to index and
        // burn crawl budget on infinite query permutations.
        disallow: ['/search', '/saved', '/shopping-list'],
      },
    ],
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
