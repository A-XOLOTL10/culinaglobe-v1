import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getRepositories } from '@/lib/data/local/repositories';
import { CuisineSelector } from '@/features/catalog/components/CuisineSelector';
import { CuisineHero } from '@/features/catalog/components/CuisineHero';
import { FilterBar } from '@/features/catalog/components/FilterBar';
import { RecipeGrid } from '@/features/catalog/components/RecipeGrid';
import { parseListSearchParams } from '@/features/catalog/lib/searchParams';
import { scopeToCuisine } from '@/lib/data/scoped';

export const revalidate = 3600;

// Every slug is known at build time (generateStaticParams). Any other slug is
// a real 404 from the router, before the page renders or streams.
export const dynamicParams = false;

export async function generateStaticParams() {
  const result = await getRepositories().cuisines.list();
  return result.ok ? result.value.map((c) => ({ slug: c.slug })) : [];
}

export async function generateMetadata(props: PageProps<'/cuisines/[slug]'>): Promise<Metadata> {
  const { slug } = await props.params;
  const result = await getRepositories().cuisines.getBySlug(slug);
  if (!result.ok) return { title: 'Cuisine not found' };
  const cuisine = result.value;
  return {
    title: `${cuisine.name} Kitchen`,
    description: cuisine.shortDescription,
    alternates: { canonical: `/cuisines/${cuisine.slug}` },
  };
}

export default async function CuisinePage(props: PageProps<'/cuisines/[slug]'>) {
  const { slug } = await props.params;
  const search = await props.searchParams;
  const repos = getRepositories();

  const [scopeResult, cuisinesResult, categoriesResult] = await Promise.all([
    scopeToCuisine(repos, slug),
    repos.cuisines.list(),
    repos.taxonomy.categories(),
  ]);

  if (!scopeResult.ok) notFound();

  const scope = scopeResult.value;
  const cuisine = scope.cuisine;
  const cuisines = cuisinesResult.ok ? cuisinesResult.value : [];
  const allCategories = categoriesResult.ok ? categoriesResult.value : [];

  const filters = parseListSearchParams(search);
  const listResult = await scope.listRecipes({ ...filters.query, sort: 'newest' });
  const recipes = listResult.ok ? listResult.value.items : [];
  const total = listResult.ok ? listResult.value.total : 0;

  // Only show categories this cuisine actually has, so no filter leads nowhere.
  const availableResult = await scope.listRecipes({ pageSize: 48 });
  const availableCategorySlugs = new Set(
    availableResult.ok ? availableResult.value.items.map((r) => r.category.slug) : [],
  );
  const categories = allCategories.filter((c) => availableCategorySlugs.has(c.slug));

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <CuisineSelector cuisines={cuisines} activeSlug={cuisine.slug} />
      <CuisineHero cuisine={cuisine} />
      <FilterBar
        basePath={`/cuisines/${cuisine.slug}`}
        categories={categories}
        current={filters.state}
      />
      <p aria-live="polite" className="meta text-text-dim">
        {total} {total === 1 ? 'dish' : 'dishes'}
      </p>
      <RecipeGrid recipes={recipes} emptyHref={`/cuisines/${cuisine.slug}`} />
    </div>
  );
}
