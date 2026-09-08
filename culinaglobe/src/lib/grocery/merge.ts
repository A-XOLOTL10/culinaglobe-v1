import type { GuestShoppingItem } from '@/lib/data/guest/guestStore';

/**
 * The shopping-list algebra, extracted from React so it can be tested directly.
 *
 * The one rule that matters: two lines combine only when combining them is
 * arithmetically honest. Same catalog ingredient AND same unit, or both
 * qualitative. Different units are never converted here — a gram/cup conversion
 * needs a density, and inventing one corrupts the whole list (see
 * lib/units/convert, which fails rather than guessing).
 */

function isMergeable(a: GuestShoppingItem, b: GuestShoppingItem): boolean {
  // A line with no catalog ingredient has no identity we can trust.
  if (!a.ingredientSlug || !b.ingredientSlug) return false;
  if (a.ingredientSlug !== b.ingredientSlug) return false;
  if (b.quantity === undefined) return a.quantity === undefined;
  return a.quantity !== undefined && a.unit === b.unit;
}

export function mergeShoppingItems(
  existing: readonly GuestShoppingItem[],
  incoming: readonly GuestShoppingItem[],
): GuestShoppingItem[] {
  const next = [...existing];

  for (const item of incoming) {
    const index = next.findIndex((candidate) => isMergeable(candidate, item));
    if (index === -1) {
      next.push(item);
      continue;
    }
    const current = next[index]!;
    next[index] = {
      ...current,
      ...(current.quantity !== undefined && item.quantity !== undefined
        ? { quantity: current.quantity + item.quantity }
        : {}),
      // A new contribution resets the tick: what was bought is no longer enough.
      isChecked: false,
      sources: [...current.sources, ...item.sources],
    };
  }

  return next;
}

/**
 * Undo one recipe's contribution. Subtracting only what that recipe added is
 * what keeps "add two recipes, remove one" symmetrical — clearing the whole
 * line would delete the other recipe's share too.
 */
export function removeRecipeContributions(
  items: readonly GuestShoppingItem[],
  recipeSlug: string,
): GuestShoppingItem[] {
  return items
    .map((item) => {
      const contributed = item.sources
        .filter((src) => src.recipeSlug === recipeSlug)
        .reduce((sum, src) => sum + (src.contributed ?? 0), 0);
      const sources = item.sources.filter((src) => src.recipeSlug !== recipeSlug);
      if (sources.length === 0) return null;
      return {
        ...item,
        sources,
        ...(item.quantity !== undefined
          ? { quantity: Math.max(item.quantity - contributed, 0) }
          : {}),
      };
    })
    .filter((x): x is GuestShoppingItem => x !== null);
}
