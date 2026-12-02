import Link from 'next/link';
import { cn } from '@/lib/utils';
import type { Cuisine } from '@/lib/data/types';

export function CuisineSelector({
  cuisines,
  activeSlug,
}: {
  cuisines: Cuisine[];
  activeSlug?: string;
}) {
  return (
    <nav aria-label="Cuisines" className="relative">
      {/* The strip scrolls; the fade is the affordance that says so. It is
          decorative and must not eat the pointer. */}
      <span
        aria-hidden
        className="from-bg pointer-events-none absolute inset-y-0 right-0 z-[1] w-16 bg-gradient-to-l to-transparent"
      />
      <ul className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
        {cuisines.map((cuisine) => {
          const active = cuisine.slug === activeSlug;
          return (
            <li key={cuisine.slug} className="shrink-0">
              <Link
                href={`/cuisines/${cuisine.slug}`}
                data-cuisine={cuisine.themeKey}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-(--radius-md) border px-4 py-3 transition-all',
                  active
                    ? 'bg-accent text-text-on-accent border-transparent shadow-[0_0_36px_-10px_var(--color-accent)]'
                    : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2',
                )}
              >
                <span
                  className={cn(
                    'font-mono text-[19px] leading-none font-medium tracking-tight',
                    active ? 'text-text-on-accent' : 'text-(--cuisine)',
                  )}
                >
                  {cuisine.code}
                </span>
                <span className="leading-tight">
                  <span className="block text-sm font-medium">{cuisine.name}</span>
                  <span
                    className={cn(
                      'meta block text-[10.5px]',
                      active ? 'text-text-on-accent/70' : 'text-text-dim',
                    )}
                  >
                    {cuisine.strapline}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
