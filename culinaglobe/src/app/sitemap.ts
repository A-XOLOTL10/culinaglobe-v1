import type { MetadataRoute } from 'next';
import { SITE } from '@/config/site';
import { getRepositories } from '@/lib/data/local/repositories';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const repos = getRepositories();
  const [cuisinesResult, recipesResult] = await Promise.all([
    repos.cuisines.list(),
    repos.recipes.list({ pageSize: 500 }),
  ]);

  const cuisines = cuisinesResult.ok ? cuisinesResult.value : [];
  const recipes = recipesResult.ok ? recipesResult.value.items : [];
  const now = new Date();

  return [
    { url: `${SITE.url}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE.url}/recipes`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    ...cuisines.flatMap((c) => [
      {
        url: `${SITE.url}/cuisines/${c.slug}`,
        lastModified: now,
        changeFrequency: 'weekly' as const,
        priority: 0.8,
      },
      {
        url: `${SITE.url}/cuisines/${c.slug}/culture`,
        lastModified: now,
        changeFrequency: 'monthly' as const,
        priority: 0.6,
      },
    ]),
    ...recipes.map((r) => ({
      url: `${SITE.url}/recipes/${r.slug}`,
      lastModified: r.publishedAt ? new Date(r.publishedAt) : now,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ];
  // /saved, /shopping-list and /search are deliberately absent — they are
  // device-local or query-specific and have nothing to offer a crawler.
}
