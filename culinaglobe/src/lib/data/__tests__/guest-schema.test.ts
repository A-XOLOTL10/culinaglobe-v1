import { describe, expect, it } from 'vitest';
import { MAX_SHOPPING_ITEMS, parseGuestState } from '../guest/schema';

const item = (over: Record<string, unknown> = {}) => ({
  id: 'jollof:1',
  ingredientSlug: 'scotch-bonnet',
  displayName: 'Scotch bonnet',
  quantity: 2,
  unit: 'piece',
  isChecked: false,
  aisle: 'produce',
  sources: [{ recipeSlug: 'smoky-party-jollof-rice', recipeTitle: 'Jollof', servings: 6 }],
  ...over,
});

const state = (over: Record<string, unknown> = {}) => ({
  version: 1,
  savedRecipeSlugs: ['beef-suya-skewers'],
  shoppingItems: [item()],
  mergeToken: 'token-1',
  updatedAt: '2026-11-18T00:00:00.000Z',
  ...over,
});

describe('guest store validation (localStorage is user-controlled input)', () => {
  it('accepts a well-formed state', () => {
    const parsed = parseGuestState(state());
    expect(parsed?.shoppingItems).toHaveLength(1);
    expect(parsed?.savedRecipeSlugs).toEqual(['beef-suya-skewers']);
  });

  it('rejects an unusable envelope so the caller starts fresh', () => {
    for (const bad of [null, 'x', 42, [], state({ version: 2 }), state({ mergeToken: 5 })]) {
      expect(parseGuestState(bad)).toBeNull();
    }
  });

  it('drops a single tampered item and keeps the rest of the list', () => {
    const parsed = parseGuestState(
      state({
        shoppingItems: [
          item(),
          item({ id: 'bad-1', ingredientSlug: '../../admin' }),
          item({ id: 'bad-2', quantity: Number.POSITIVE_INFINITY }),
          item({ id: 'bad-3', quantity: -5 }),
          item({ id: 'bad-4', displayName: 'x'.repeat(5000) }),
          item({ id: 'bad-5', sources: [] }),
          item({
            id: 'bad-6',
            sources: [{ recipeSlug: 'DROP TABLE', recipeTitle: 'x', servings: 1 }],
          }),
          'not an object',
        ],
      }),
    );
    expect(parsed?.shoppingItems.map((i) => i.id)).toEqual(['jollof:1']);
  });

  it('strips unknown keys an attacker adds to an item', () => {
    const parsed = parseGuestState(state({ shoppingItems: [item({ isAdmin: true })] }));
    expect(parsed?.shoppingItems[0]).not.toHaveProperty('isAdmin');
  });

  it('keeps only well-formed, unique saved slugs', () => {
    const parsed = parseGuestState(
      state({ savedRecipeSlugs: ['dal-tadka', 'dal-tadka', '<script>', 7] }),
    );
    expect(parsed?.savedRecipeSlugs).toEqual(['dal-tadka']);
  });

  it('refuses absurdly large lists outright', () => {
    const huge = Array.from({ length: MAX_SHOPPING_ITEMS + 1 }, (_, i) => item({ id: `i${i}` }));
    expect(parseGuestState(state({ shoppingItems: huge }))).toBeNull();
  });

  it('keeps substitute alternatives on an item', () => {
    const parsed = parseGuestState(
      state({ shoppingItems: [item({ alternatives: ['Habanero'] })] }),
    );
    expect(parsed?.shoppingItems[0]?.alternatives).toEqual(['Habanero']);
  });
});
