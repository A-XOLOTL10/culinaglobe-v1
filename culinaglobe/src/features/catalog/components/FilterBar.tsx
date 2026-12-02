import Link from 'next/link';
import { SlidersHorizontal, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Category, Difficulty } from '@/lib/data/types';

export interface FilterState {
  category?: string;
  difficulty?: Difficulty;
  maxTime?: number;
}

/**
 * Filters are links, not buttons. State lives in the URL (ADR-009), so every
 * filtered view is shareable, back-button correct, indexable and — crucially —
 * server-rendered. These components never fetch anything.
 */
export function buildHref(base: string, current: FilterState, patch: Partial<FilterState>): string {
  const next = { ...current, ...patch };
  // `base` may already carry a query (search passes `/search?q=rice`). Merge
  // into it rather than appending a second `?`, which would turn the filter
  // into part of the search text: `?q=rice?category=breakfast`.
  const [path = '', existing = ''] = base.split('?', 2);
  const params = new URLSearchParams(existing);
  for (const key of ['category', 'difficulty', 'maxTime'] as const) params.delete(key);
  if (next.category) params.set('category', next.category);
  if (next.difficulty) params.set('difficulty', next.difficulty);
  if (next.maxTime) params.set('maxTime', String(next.maxTime));
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

export function FilterBar({
  basePath,
  categories,
  current,
}: {
  basePath: string;
  categories: Category[];
  current: FilterState;
}) {
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard'];

  return (
    <div className="border-line bg-surface flex flex-wrap items-center gap-3 rounded-(--radius-lg) border p-3 sm:px-4">
      <span className="text-text-muted flex items-center gap-2 text-sm">
        <SlidersHorizontal size={15} className="text-accent" aria-hidden />
        Dishes:
      </span>

      <ul className="flex flex-wrap items-center gap-2">
        <li>
          <Link
            href={buildHref(basePath, current, { category: undefined })}
            aria-current={!current.category ? 'true' : undefined}
            className={cn(
              'rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors',
              !current.category
                ? 'bg-accent text-text-on-accent'
                : 'bg-surface-2 text-text-muted hover:bg-surface-hover hover:text-text',
            )}
          >
            All
          </Link>
        </li>
        {categories.map((category) => {
          const active = current.category === category.slug;
          return (
            <li key={category.slug}>
              <Link
                href={buildHref(basePath, current, {
                  category: active ? undefined : category.slug,
                })}
                aria-current={active ? 'true' : undefined}
                className={cn(
                  'rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors',
                  active
                    ? 'bg-accent text-text-on-accent'
                    : 'bg-surface-2 text-text-muted hover:bg-surface-hover hover:text-text',
                )}
              >
                {category.name}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="ms-auto flex items-center gap-2">
        <Link
          href={buildHref(basePath, current, { maxTime: current.maxTime === 30 ? undefined : 30 })}
          className={cn(
            'inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[13px] transition-colors',
            current.maxTime === 30
              ? 'bg-accent text-text-on-accent'
              : 'bg-surface-2 text-text-muted hover:bg-surface-hover hover:text-text',
          )}
        >
          <Clock size={13} aria-hidden />
          Under 30 mins
        </Link>

        <ul className="flex items-center gap-1.5">
          {difficulties.map((level) => {
            const active = current.difficulty === level;
            return (
              <li key={level}>
                <Link
                  href={buildHref(basePath, current, { difficulty: active ? undefined : level })}
                  aria-current={active ? 'true' : undefined}
                  className={cn(
                    'block rounded-full px-3 py-1.5 text-[12.5px] capitalize transition-colors',
                    active
                      ? 'bg-accent text-text-on-accent'
                      : 'bg-surface-2 text-text-muted hover:bg-surface-hover hover:text-text',
                  )}
                >
                  {level}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
