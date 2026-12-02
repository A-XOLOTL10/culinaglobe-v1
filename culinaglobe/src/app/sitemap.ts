import type { MetadataRoute } from 'next';
import { SITE } from '@/config/site';
import { getRepositories } from '@/lib/data/local/repositories';
import type { Repositories } from '@/lib/data/repositories';
import type { RecipeSummary } from '@/lib/data/types';

export const revalidate = 3600;

/**
 * Repositories cap a page at 48 items, so a single "give me 500" call silently
 * truncates once the catalogue grows. Walk every page instead.
 */
async function allRecipes(repos: Repositories): Promise<RecipeSummary[]> {
  const out: RecipeSummary[] = [];
  for (let page = 1; page <= 1000; page++) {
    const result = await repos.recipes.list({ page, pageSize: 48 });
    if (!result.ok) break;
    out.push(...result.value.items);
    if (!result.value.hasMore) break;
  }
  return out;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const repos = getRepositories();
  const [cuisinesResult, recipes] = await Promise.all([repos.cuisines.list(), allRecipes(repos)]);

  const cuisines = cuisinesResult.ok ? cuisinesResult.value : [];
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
