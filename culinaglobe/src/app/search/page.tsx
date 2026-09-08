import type { Metadata } from 'next';
import Link from 'next/link';
import { Search as SearchIcon } from 'lucide-react';
import { getRepositories } from '@/lib/data/local/repositories';
import { FilterBar } from '@/features/catalog/components/FilterBar';
import { RecipeGrid } from '@/features/catalog/components/RecipeGrid';
import { parseListSearchParams, single } from '@/features/catalog/lib/searchParams';
import type { MatchField } from '@/lib/data/repositories';

// Search results are personal to the query, not a page worth indexing.
export const metadata: Metadata = {
  title: 'Search',
  robots: { index: false, follow: true },
};

const MATCH_LABEL: Record<MatchField, string> = {
  title: 'name',
  subtitle: 'subtitle',
  ingredient: 'ingredient',
  description: 'description',
  tag: 'tag',
  cuisine: 'cuisine',
};

export default async function SearchPage(props: PageProps<'/search'>) {
  const search = await props.searchParams;
  const q = (single(search.q) ?? '').trim();
  const filters = parseListSearchParams(search);
  const repos = getRepositories();

  const [categoriesResult, resultsResult] = await Promise.all([
    repos.taxonomy.categories(),
    repos.search.search({ ...filters.query, q, pageSize: 48 }),
  ]);

  const categories = categoriesResult.ok ? categoriesResult.value : [];
  const results = resultsResult.ok ? resultsResult.value : null;
  const ranked = results?.items ?? [];
  const basePath = q ? `/search?q=${encodeURIComponent(q)}` : '/search';

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <header className="max-w-2xl">
        <p className="eyebrow text-accent">Search</p>
        <h1 className="display-italic mt-2 text-[clamp(1.9rem,4vw,2.6rem)] leading-tight">
          {q ? (
            <>
              Results for <span className="text-accent">“{q}”</span>
            </>
          ) : (
            'What are you cooking?'
          )}
        </h1>
        {q ? (
          <p aria-live="polite" className="meta text-text-dim mt-3">
            {results?.total ?? 0} {results?.total === 1 ? 'match' : 'matches'} — searched across
            names, ingredients, cuisines and tags.
          </p>
        ) : (
          <p className="text-text-muted mt-3 text-[15px] leading-relaxed">
            Search by dish, by cuisine, or by what is already in your fridge. Ingredient matches
            count: type “plantain” and you get the dishes that use it.
          </p>
        )}
      </header>

      {/* The search field lives in the header on every page; this is the fallback
          for landing on /search directly. */}
      <form
        action="/search"
        role="search"
        className="border-line bg-surface focus-within:border-line-strong flex max-w-2xl items-center gap-3 rounded-full border px-5 py-3"
      >
        <SearchIcon size={17} className="text-text-dim shrink-0" aria-hidden />
        <input
          type="search"
          name="q"
          defaultValue={q}
          autoFocus={!q}
          placeholder="Jollof, tonkotsu, plantain…"
          aria-label="Search recipes"
          className="text-text placeholder:text-text-dim w-full min-w-0 bg-transparent text-[15px] focus:outline-none"
        />
        <button
          type="submit"
          className="bg-accent text-text-on-accent hover:bg-accent-hot shrink-0 rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors"
        >
          Search
        </button>
      </form>

      {q ? (
        <>
          <FilterBar basePath={basePath} categories={categories} current={filters.state} />

          {ranked.length === 0 ? (
            <div className="border-line bg-surface rounded-[--radius-lg] border px-6 py-16 text-center">
              <h2 className="display-italic text-2xl">Nothing matched “{q}”</h2>
              <p className="text-text-muted mx-auto mt-2 max-w-md text-sm">
                We only search the{' '}
                {results?.total === 0 ? 'dishes we have written so far' : 'catalogue'}. Try a
                broader word — a cuisine or a single ingredient usually lands.
              </p>
              <Link
                href="/recipes"
                className="bg-accent text-text-on-accent hover:bg-accent-hot mt-6 inline-flex h-11 items-center rounded-[--radius-sm] px-5 text-sm font-medium transition-colors"
              >
                Browse everything
              </Link>
            </div>
          ) : (
            <>
              {/* Telling people WHY a result matched is what makes a small
                  catalogue feel deliberate rather than lucky. */}
              <ul className="flex flex-wrap gap-2" aria-label="Why these matched">
                {[...new Set(ranked.flatMap((r) => r.matchedOn))].map((field) => (
                  <li
                    key={field}
                    className="meta border-line bg-surface-2 text-text-muted rounded-full border px-3 py-1 text-[11px]"
                  >
                    matched on {MATCH_LABEL[field]}
                  </li>
                ))}
              </ul>
              <RecipeGrid recipes={ranked.map((r) => r.recipe)} emptyHref="/recipes" />
            </>
          )}
        </>
      ) : null}
    </div>
  );
}
