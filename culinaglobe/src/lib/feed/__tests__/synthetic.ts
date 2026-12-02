import { ALLERGEN_KEYS } from '@/lib/allergens';
import { DIETARY_TAGS } from '@/lib/dietary';
import { CAUTION_KEYS } from '@/lib/health/cautions';
import type { Difficulty } from '@/lib/data/types';
import type { FeedDish } from '../safety';

/**
 * Synthetic data for testing the feed at real scale before real content and
 * real users exist. Seeded, so every run produces exactly the same world and
 * a failing test can be reproduced.
 */

/** mulberry32 — a tiny, well-known seeded random generator (test-only). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export const CUISINES = Array.from({ length: 20 }, (_, i) => `cuisine-${i}`);
const CATEGORIES = ['soup', 'rice', 'grill', 'stew', 'snack', 'dessert', 'bread', 'salad'];
const TAGS = ['party', 'weeknight', 'street-food', 'festive', 'one-pot', 'spicy', 'breakfast'];
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

export function syntheticCatalogue(count: number, seed = 1): FeedDish[] {
  const r = seededRandom(seed);
  const pick = <T>(list: readonly T[]) => list[Math.floor(r() * list.length)]!;
  const some = <T>(list: readonly T[], p: number) => list.filter(() => r() < p);

  return Array.from({ length: count }, (_, i) => {
    const cuisineSlug = pick(CUISINES);
    return {
      slug: `dish-${i}`,
      cuisineSlug,
      categorySlug: pick(CATEGORIES),
      tagSlugs: some(TAGS, 0.2),
      // Ingredients partly shared within a cuisine, like real kitchens.
      ingredientSlugs: Array.from({ length: 6 }, () =>
        r() < 0.6
          ? `${cuisineSlug}-staple-${Math.floor(r() * 8)}`
          : `common-${Math.floor(r() * 60)}`,
      ),
      allergens: some(ALLERGEN_KEYS, 0.08),
      cautions: some(CAUTION_KEYS, 0.06),
      dietary: some(DIETARY_TAGS, 0.25),
      totalMinutes: 10 + Math.floor(r() * 170),
      difficulty: pick(DIFFICULTIES),
      popularity: r() ** 2,
      popularityByCountry: { NG: r() ** 2, GB: r() ** 2 },
      featured: r() < 0.02,
    };
  });
}
