import { BookOpen } from 'lucide-react';
import Link from 'next/link';
import { pluralize } from '@/lib/utils';
import type { Cuisine } from '@/lib/data/types';

export function CuisineHero({ cuisine }: { cuisine: Cuisine }) {
  return (
    <section
      data-cuisine={cuisine.themeKey}
      className="border-line bg-surface relative overflow-hidden rounded-(--radius-lg) border"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(70% 120% at 8% 0%, color-mix(in srgb, var(--cuisine) 16%, transparent), transparent 62%)',
        }}
      />
      <div className="relative flex flex-col gap-5 p-6 sm:p-8 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <p className="eyebrow flex flex-wrap items-center gap-x-2 gap-y-1 text-(--cuisine)">
            {cuisine.greeting}
            <span className="text-text-dim">·</span>
            <span className="text-text-dim">
              {cuisine.recipeCount} {pluralize(cuisine.recipeCount, 'recipe')}
            </span>
          </p>

          <h1 className="mt-2 flex flex-wrap items-baseline gap-3">
            <span className="text-text-dim font-mono text-[26px] font-medium tracking-tight sm:text-[30px]">
              {cuisine.code}
            </span>
            <span className="display-italic text-[38px] leading-tight sm:text-[46px]">
              {cuisine.name} <span className="text-(--cuisine)">Kitchen</span>
            </span>
            {cuisine.nativeName ? (
              <span className="font-intl text-text-dim text-lg">{cuisine.nativeName}</span>
            ) : null}
          </h1>

          <p className="text-text-muted mt-2 max-w-2xl text-[15px]">{cuisine.shortDescription}</p>

          <ul className="mt-4 flex flex-wrap gap-2">
            {cuisine.flavorProfile.map((flavour) => (
              <li
                key={flavour}
                className="text-text rounded-full border border-(--cuisine)/25 bg-(--cuisine)/10 px-3 py-1 text-[12.5px]"
              >
                {flavour}
              </li>
            ))}
          </ul>
        </div>

        <Link
          href={`/cuisines/${cuisine.slug}/culture`}
          className="border-line bg-surface-2 text-text hover:border-line-strong hover:bg-surface-hover inline-flex shrink-0 items-center gap-2 self-start rounded-full border px-4 py-2.5 text-sm font-medium transition-colors"
        >
          <BookOpen size={15} className="text-(--cuisine)" aria-hidden />
          Culture &amp; ingredients
        </Link>
      </div>
    </section>
  );
}
