'use client';

import Link from 'next/link';
import { Bookmark, Info } from 'lucide-react';
import { useKitchen } from '../KitchenProvider';
import { RecipeGrid } from '@/features/catalog/components/RecipeGrid';
import type { RecipeSummary } from '@/lib/data/types';

export function SavedView({ catalogue }: { catalogue: RecipeSummary[] }) {
  const { savedSlugs, isHydrated, isDegraded } = useKitchen();

  const bySlug = new Map(catalogue.map((r) => [r.slug, r]));
  // Ordered by when they were saved, not alphabetically — the list is a memory.
  const saved = savedSlugs
    .map((slug) => bySlug.get(slug))
    .filter((r): r is RecipeSummary => r !== undefined);

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <header className="max-w-2xl">
        <p className="eyebrow text-accent">On this device</p>
        <h1 className="display-italic mt-2 text-[clamp(2rem,4.5vw,2.8rem)] leading-tight">
          Saved recipes
        </h1>
        <p className="text-text-muted mt-3 text-[15px] leading-relaxed">
          Saved in this browser, on this device. There are no accounts yet, so clearing your browser
          data clears this list — and it will not appear on your phone.
        </p>
      </header>

      {isDegraded ? (
        <p className="border-warn/25 text-warn flex items-start gap-2.5 rounded-(--radius-md) border bg-[#2a2109] p-4 text-[13.5px]">
          <Info size={16} className="mt-px shrink-0" aria-hidden />
          This browser is blocking local storage, so saves will only last until you close the tab.
        </p>
      ) : null}

      {!isHydrated ? (
        <p className="meta text-text-dim">Loading your list…</p>
      ) : saved.length === 0 ? (
        <div className="border-line bg-surface rounded-(--radius-lg) border px-6 py-20 text-center">
          <span className="bg-surface-2 text-accent mx-auto grid h-14 w-14 place-items-center rounded-(--radius-md)">
            <Bookmark size={24} aria-hidden />
          </span>
          <h2 className="display-italic mt-5 text-2xl">Nothing saved yet</h2>
          <p className="text-text-muted mx-auto mt-2 max-w-md text-sm">
            The bookmark on any recipe card keeps it here for later.
          </p>
          <Link
            href="/recipes"
            className="bg-accent text-text-on-accent hover:bg-accent-hot mt-6 inline-flex h-11 items-center rounded-(--radius-sm) px-5 text-sm font-medium transition-colors"
          >
            Find something to cook
          </Link>
        </div>
      ) : (
        <>
          <p aria-live="polite" className="meta text-text-dim">
            {saved.length} saved
          </p>
          <RecipeGrid recipes={saved} emptyHref="/recipes" />
        </>
      )}
    </div>
  );
}
