import type { Metadata } from 'next';
import { getRepositories } from '@/lib/data/local/repositories';
import { CuisineSelector } from '@/features/catalog/components/CuisineSelector';
import { FilterBar } from '@/features/catalog/components/FilterBar';
import { RecipeGrid } from '@/features/catalog/components/RecipeGrid';
import { parseListSearchParams } from '@/features/catalog/lib/searchParams';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'All recipes',
  description:
    'Every dish in the CulinaGlobe kitchen — filter by course, difficulty and the time you actually have.',
  alternates: { canonical: '/recipes' },
};

export default async function AllRecipesPage(props: PageProps<'/recipes'>) {
  const search = await props.searchParams;
  const repos = getRepositories();
  const filters = parseListSearchParams(search);

  const [cuisinesResult, categoriesResult, listResult] = await Promise.all([
    repos.cuisines.list(),
    repos.taxonomy.categories(),
    repos.recipes.list({ ...filters.query, sort: filters.query.sort ?? 'newest', pageSize: 48 }),
  ]);

  const cuisines = cuisinesResult.ok ? cuisinesResult.value : [];
  const categories = categoriesResult.ok ? categoriesResult.value : [];
  const recipes = listResult.ok ? listResult.value.items : [];
  const total = listResult.ok ? listResult.value.total : 0;

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <header className="max-w-2xl">
        <p className="eyebrow text-accent">The whole shelf</p>
        <h1 className="display-italic mt-2 text-[clamp(2rem,4.5vw,2.9rem)] leading-tight">
          Every dish, one page
        </h1>
        <p className="text-text-muted mt-3 text-[15px] leading-relaxed">
          Filter by course, difficulty or the time you actually have. Every filter lives in the URL,
          so the view you land on is the view you can send to someone.
        </p>
      </header>

      <section aria-labelledby="by-kitchen">
        <h2 id="by-kitchen" className="eyebrow text-text-dim mb-3">
          Or jump straight to a kitchen
        </h2>
        <CuisineSelector cuisines={cuisines} />
      </section>

      <FilterBar basePath="/recipes" categories={categories} current={filters.state} />

      <p aria-live="polite" className="meta text-text-dim">
        {total} {total === 1 ? 'dish' : 'dishes'}
      </p>

      <RecipeGrid recipes={recipes} emptyHref="/recipes" />
    </div>
  );
}
