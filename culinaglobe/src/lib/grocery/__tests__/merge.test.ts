import { describe, expect, it } from 'vitest';
import { mergeShoppingItems, removeRecipeContributions } from '../merge';
import type { GuestShoppingItem } from '@/lib/data/guest/guestStore';

function item(over: Partial<GuestShoppingItem> & { id: string }): GuestShoppingItem {
  return {
    displayName: over.ingredientSlug ?? over.id,
    isChecked: false,
    aisle: 'pantry',
    sources: [],
    ...over,
  };
}

function source(recipeSlug: string, contributed?: number) {
  return {
    recipeSlug,
    recipeTitle: recipeSlug,
    servings: 4,
    ...(contributed !== undefined ? { contributed } : {}),
  };
}

describe('mergeShoppingItems', () => {
  it('adds quantities for the same ingredient in the same unit', () => {
    const result = mergeShoppingItems(
      [
        item({
          id: 'a',
          ingredientSlug: 'rice',
          quantity: 600,
          unit: 'g',
          sources: [source('jollof', 600)],
        }),
      ],
      [
        item({
          id: 'b',
          ingredientSlug: 'rice',
          quantity: 550,
          unit: 'g',
          sources: [source('ghana', 550)],
        }),
      ],
    );
    expect(result).toHaveLength(1);
    expect(result[0]!.quantity).toBe(1150);
    expect(result[0]!.sources).toHaveLength(2);
  });

  it('refuses to combine the same ingredient in different units', () => {
    // Grams and cups need a density to combine. Two honest lines beat one wrong one.
    const result = mergeShoppingItems(
      [
        item({
          id: 'a',
          ingredientSlug: 'flour',
          quantity: 200,
          unit: 'g',
          sources: [source('bread')],
        }),
      ],
      [
        item({
          id: 'b',
          ingredientSlug: 'flour',
          quantity: 1,
          unit: 'cup',
          sources: [source('cake')],
        }),
      ],
    );
    expect(result).toHaveLength(2);
  });

  it('merges two qualitative lines into one — there is nothing to add', () => {
    const result = mergeShoppingItems(
      [
        item({
          id: 'a',
          ingredientSlug: 'salt',
          qualitativeText: 'to taste',
          sources: [source('jollof')],
        }),
      ],
      [
        item({
          id: 'b',
          ingredientSlug: 'salt',
          qualitativeText: 'to taste',
          sources: [source('ghana')],
        }),
      ],
    );
    expect(result).toHaveLength(1);
    expect(result[0]!.quantity).toBeUndefined();
    expect(result[0]!.sources).toHaveLength(2);
  });

  it('keeps a measured line and a qualitative line of the same ingredient apart', () => {
    const result = mergeShoppingItems(
      [item({ id: 'a', ingredientSlug: 'salt', quantity: 5, unit: 'g', sources: [source('a')] })],
      [
        item({
          id: 'b',
          ingredientSlug: 'salt',
          qualitativeText: 'to taste',
          sources: [source('b')],
        }),
      ],
    );
    expect(result).toHaveLength(2);
  });

  it('never merges lines with no catalog ingredient', () => {
    const result = mergeShoppingItems(
      [
        item({
          id: 'a',
          displayName: 'something',
          quantity: 1,
          unit: 'piece',
          sources: [source('a')],
        }),
      ],
      [
        item({
          id: 'b',
          displayName: 'something',
          quantity: 1,
          unit: 'piece',
          sources: [source('b')],
        }),
      ],
    );
    expect(result).toHaveLength(2);
  });

  it('unticks a line that receives a new contribution', () => {
    const result = mergeShoppingItems(
      [
        item({
          id: 'a',
          ingredientSlug: 'rice',
          quantity: 600,
          unit: 'g',
          isChecked: true,
          sources: [source('a', 600)],
        }),
      ],
      [
        item({
          id: 'b',
          ingredientSlug: 'rice',
          quantity: 100,
          unit: 'g',
          sources: [source('b', 100)],
        }),
      ],
    );
    expect(result[0]!.isChecked).toBe(false);
  });

  it('leaves the existing list untouched (no mutation)', () => {
    const existing = [
      item({
        id: 'a',
        ingredientSlug: 'rice',
        quantity: 600,
        unit: 'g',
        sources: [source('a', 600)],
      }),
    ];
    mergeShoppingItems(existing, [
      item({
        id: 'b',
        ingredientSlug: 'rice',
        quantity: 100,
        unit: 'g',
        sources: [source('b', 100)],
      }),
    ]);
    expect(existing[0]!.quantity).toBe(600);
    expect(existing).toHaveLength(1);
  });

  it('is order-independent: A then B equals B then A', () => {
    const a = item({
      id: 'a',
      ingredientSlug: 'rice',
      quantity: 600,
      unit: 'g',
      sources: [source('a', 600)],
    });
    const b = item({
      id: 'b',
      ingredientSlug: 'rice',
      quantity: 550,
      unit: 'g',
      sources: [source('b', 550)],
    });
    expect(mergeShoppingItems([a], [b])[0]!.quantity).toBe(
      mergeShoppingItems([b], [a])[0]!.quantity,
    );
  });
});

describe('removeRecipeContributions', () => {
  it('subtracts only what that recipe added', () => {
    const merged = mergeShoppingItems(
      [
        item({
          id: 'a',
          ingredientSlug: 'rice',
          quantity: 600,
          unit: 'g',
          sources: [source('jollof', 600)],
        }),
      ],
      [
        item({
          id: 'b',
          ingredientSlug: 'rice',
          quantity: 550,
          unit: 'g',
          sources: [source('ghana', 550)],
        }),
      ],
    );
    const result = removeRecipeContributions(merged, 'ghana');
    expect(result).toHaveLength(1);
    expect(result[0]!.quantity).toBe(600);
    expect(result[0]!.sources.map((s) => s.recipeSlug)).toEqual(['jollof']);
  });

  it('drops the line entirely when its last source goes', () => {
    const result = removeRecipeContributions(
      [
        item({
          id: 'a',
          ingredientSlug: 'rice',
          quantity: 600,
          unit: 'g',
          sources: [source('jollof', 600)],
        }),
      ],
      'jollof',
    );
    expect(result).toEqual([]);
  });

  it('never produces a negative quantity', () => {
    const result = removeRecipeContributions(
      [
        item({
          id: 'a',
          ingredientSlug: 'rice',
          quantity: 100,
          unit: 'g',
          sources: [source('jollof', 600), source('other', 0)],
        }),
      ],
      'jollof',
    );
    expect(result[0]!.quantity).toBe(0);
  });

  it('is a no-op for a recipe that never contributed', () => {
    const items = [
      item({
        id: 'a',
        ingredientSlug: 'rice',
        quantity: 600,
        unit: 'g',
        sources: [source('jollof', 600)],
      }),
    ];
    expect(removeRecipeContributions(items, 'not-here')).toEqual(items);
  });

  it('add-then-remove returns the list to where it started', () => {
    const before = [
      item({
        id: 'a',
        ingredientSlug: 'rice',
        quantity: 600,
        unit: 'g',
        sources: [source('jollof', 600)],
      }),
    ];
    const after = removeRecipeContributions(
      mergeShoppingItems(before, [
        item({
          id: 'b',
          ingredientSlug: 'rice',
          quantity: 550,
          unit: 'g',
          sources: [source('ghana', 550)],
        }),
      ]),
      'ghana',
    );
    expect(after[0]!.quantity).toBe(before[0]!.quantity);
    expect(after[0]!.sources).toEqual(before[0]!.sources);
  });
});
