import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Flame, Sparkles, Utensils, Wheat } from 'lucide-react';
import { getRepositories } from '@/lib/data/local/repositories';
import { RecipeGrid } from '@/features/catalog/components/RecipeGrid';

export const revalidate = 3600;

// Every slug is known at build time (generateStaticParams). Any other slug is
// a real 404 from the router, before the page renders or streams.
export const dynamicParams = false;

export async function generateStaticParams() {
  const result = await getRepositories().cuisines.list();
  return result.ok ? result.value.map((c) => ({ slug: c.slug })) : [];
}

export async function generateMetadata(
  props: PageProps<'/cuisines/[slug]/culture'>,
): Promise<Metadata> {
  const { slug } = await props.params;
  const result = await getRepositories().cuisines.getBySlug(slug);
  if (!result.ok) return { title: 'Cuisine not found' };
  const cuisine = result.value;
  return {
    title: `${cuisine.name} — culture & ingredients`,
    description: cuisine.shortDescription,
    alternates: { canonical: `/cuisines/${cuisine.slug}/culture` },
  };
}

function Panel({
  icon: Icon,
  title,
  items,
}: {
  icon: typeof Wheat;
  title: string;
  items: string[];
}) {
  if (items.length === 0) return null;
  return (
    <section className="border-line bg-surface rounded-(--radius-lg) border p-5">
      <h2 className="flex items-center gap-2.5 text-[15px] font-semibold">
        <span className="bg-surface-2 grid h-9 w-9 shrink-0 place-items-center rounded-(--radius-sm) text-(--cuisine)">
          <Icon size={16} aria-hidden />
        </span>
        {title}
      </h2>
      <ul className="mt-3.5 flex flex-wrap gap-2">
        {items.map((item) => (
          <li
            key={item}
            className="border-line bg-surface-2 text-text-muted rounded-full border px-3 py-1.5 text-[13px]"
          >
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function CulturePage(props: PageProps<'/cuisines/[slug]/culture'>) {
  const { slug } = await props.params;
  const repos = getRepositories();

  const cuisineResult = await repos.cuisines.getBySlug(slug);
  if (!cuisineResult.ok) notFound();
  const cuisine = cuisineResult.value;

  const recipesResult = await repos.recipes.list({ cuisineSlugs: [cuisine.slug], pageSize: 6 });
  const recipes = recipesResult.ok ? recipesResult.value.items : [];

  return (
    <div
      data-cuisine={cuisine.themeKey}
      className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6 sm:py-10"
    >
      <Link
        href={`/cuisines/${cuisine.slug}`}
        className="meta text-text-dim inline-flex items-center gap-2 transition-colors hover:text-(--cuisine)"
      >
        <ArrowLeft size={14} aria-hidden />
        Back to the {cuisine.name} kitchen
      </Link>

      <header>
        <p className="eyebrow text-(--cuisine)">{cuisine.region}</p>
        <h1 className="mt-2 flex flex-wrap items-baseline gap-3">
          <span className="text-text-dim font-mono text-[26px] font-medium tracking-tight">
            {cuisine.code}
          </span>
          <span className="display-italic text-[clamp(2rem,5vw,2.9rem)] leading-tight">
            {cuisine.name}
          </span>
          {cuisine.nativeName ? (
            <span className="font-intl text-text-dim text-lg">{cuisine.nativeName}</span>
          ) : null}
        </h1>
        <p className="text-text-muted mt-4 max-w-2xl text-[16px] leading-relaxed">
          {cuisine.longDescription}
        </p>
      </header>

      <section className="border-line bg-surface relative overflow-hidden rounded-(--radius-lg) border p-6">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(60% 120% at 100% 0%, color-mix(in srgb, var(--cuisine) 14%, transparent), transparent 60%)',
          }}
        />
        <div className="relative">
          <h2 className="eyebrow flex items-center gap-2 text-(--cuisine)">
            <Flame size={14} aria-hidden />
            The technique that decides everything
          </h2>
          <p className="mt-3 text-[16px] leading-relaxed">{cuisine.masterTechnique}</p>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <Panel icon={Sparkles} title="Flavour profile" items={cuisine.flavorProfile} />
        <Panel icon={Wheat} title="Staple ingredients" items={cuisine.stapleIngredients} />
        <Panel icon={Utensils} title="Tools worth owning" items={cuisine.culinaryTools} />
        <Panel icon={Flame} title="Dishes it is known for" items={cuisine.iconicDishes} />
      </div>

      {recipes.length > 0 ? (
        <section aria-labelledby="cook-heading">
          <div className="mb-4 flex items-end justify-between gap-4">
            <h2 id="cook-heading" className="display-italic text-[26px]">
              Now cook some of it
            </h2>
            <Link
              href={`/cuisines/${cuisine.slug}`}
              className="meta text-text-muted shrink-0 transition-colors hover:text-(--cuisine)"
            >
              All {cuisine.recipeCount} →
            </Link>
          </div>
          <RecipeGrid recipes={recipes} emptyHref={`/cuisines/${cuisine.slug}`} />
        </section>
      ) : null}
    </div>
  );
}
