import Link from 'next/link';
import { ArrowRight, Scale, ShoppingBag, Compass } from 'lucide-react';
import { getRepositories } from '@/lib/data/local/repositories';
import { CuisineSelector } from '@/features/catalog/components/CuisineSelector';
import { RecipeGrid } from '@/features/catalog/components/RecipeGrid';
import { SITE } from '@/config/site';

export const revalidate = 3600;

const PROMISES = [
  {
    icon: Compass,
    title: 'Famous dishes, properly written',
    body: 'The dishes you have heard of, with the technique that actually decides whether they work.',
  },
  {
    icon: Scale,
    title: 'Scales to your table',
    body: 'Every quantity is structured data, so six servings is one tap — and the bay leaf knows not to multiply.',
  },
  {
    icon: ShoppingBag,
    title: 'One merged shopping list',
    body: 'Add three recipes and the shared ingredients combine. Where a conversion is not safe, we keep them apart.',
  },
];

export default async function HomePage() {
  const repos = getRepositories();
  const [cuisinesResult, featuredResult] = await Promise.all([
    repos.cuisines.list(),
    repos.recipes.featured(8),
  ]);

  const cuisines = cuisinesResult.ok ? cuisinesResult.value : [];
  const featured = featuredResult.ok ? featuredResult.value : [];

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 sm:py-12">
      {/* Hero */}
      <section className="mb-10 max-w-3xl">
        <p className="eyebrow text-accent">The world&apos;s famous dishes</p>
        <h1 className="mt-3 text-[clamp(2.4rem,6vw,4rem)] leading-[1.05]">
          <span className="display-italic">Cook the world,</span>
          <br />
          <span className="display-italic text-accent">one kitchen at a time.</span>
        </h1>
        <p className="text-text-muted mt-5 max-w-xl text-[16px] leading-relaxed">
          {SITE.description}
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link
            href="/cuisines/nigerian"
            className="bg-accent text-text-on-accent hover:bg-accent-hot inline-flex h-12 items-center gap-2 rounded-(--radius-sm) px-6 text-[15px] font-medium transition-colors"
          >
            Start exploring
            <ArrowRight size={17} aria-hidden />
          </Link>
          <Link
            href="/recipes"
            className="border-line-strong text-text hover:bg-surface-2 inline-flex h-12 items-center rounded-(--radius-sm) border px-6 text-[15px] font-medium transition-colors"
          >
            All recipes
          </Link>
        </div>
      </section>

      {/* Cuisine strip */}
      <section className="mb-12" aria-labelledby="cuisines-heading">
        <h2 id="cuisines-heading" className="eyebrow text-text-dim mb-3">
          Choose a kitchen
        </h2>
        <CuisineSelector cuisines={cuisines} />
      </section>

      {/* What it does */}
      <section className="mb-12 grid gap-4 sm:grid-cols-3">
        {PROMISES.map(({ icon: Icon, title, body }) => (
          <div key={title} className="border-line bg-surface rounded-(--radius-lg) border p-5">
            <span className="bg-accent-soft text-accent grid h-10 w-10 place-items-center rounded-(--radius-sm)">
              <Icon size={18} aria-hidden />
            </span>
            <h3 className="mt-4 text-[16px] font-semibold">{title}</h3>
            <p className="text-text-muted mt-1.5 text-[13.5px] leading-relaxed">{body}</p>
          </div>
        ))}
      </section>

      {/* Featured */}
      <section aria-labelledby="featured-heading">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-accent">Start here</p>
            <h2 id="featured-heading" className="display-italic mt-1 text-[28px]">
              Dishes worth learning
            </h2>
          </div>
          <Link
            href="/recipes"
            className="meta text-text-muted hover:text-accent shrink-0 transition-colors"
          >
            View all →
          </Link>
        </div>
        <RecipeGrid recipes={featured} />
      </section>
    </div>
  );
}
