import { UtensilsCrossed } from 'lucide-react';
import Link from 'next/link';
import { RecipeCard } from './RecipeCard';
import type { RecipeSummary } from '@/lib/data/types';

export function RecipeGrid({
  recipes,
  emptyHref = '/recipes',
}: {
  recipes: RecipeSummary[];
  emptyHref?: string;
}) {
  if (recipes.length === 0) {
    return (
      <div className="border-line bg-surface rounded-(--radius-lg) border px-6 py-20 text-center">
        <span className="bg-surface-2 text-accent mx-auto grid h-14 w-14 place-items-center rounded-(--radius-md)">
          <UtensilsCrossed size={24} aria-hidden />
        </span>
        <h2 className="display-italic mt-5 text-2xl">No dishes match that</h2>
        <p className="text-text-muted mx-auto mt-2 max-w-md text-sm">
          Nothing here fits every filter you have on. Clearing the narrowest one usually brings the
          list back.
        </p>
        <Link
          href={emptyHref}
          className="bg-accent text-text-on-accent hover:bg-accent-hot mt-6 inline-flex h-11 items-center rounded-(--radius-sm) px-5 text-sm font-medium transition-colors"
        >
          Clear filters
        </Link>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {recipes.map((recipe) => (
        <li key={recipe.slug} className="flex">
          <RecipeCard recipe={recipe} className="w-full" />
        </li>
      ))}
    </ul>
  );
}
