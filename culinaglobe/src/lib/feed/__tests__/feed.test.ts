import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ALLERGEN_KEYS } from '@/lib/allergens';
import { DIETARY_TAGS } from '@/lib/dietary';
import { CAUTION_KEYS } from '@/lib/health/cautions';
import type { Difficulty } from '@/lib/data/types';
import {
  FOOD_NEEDS,
  emptyFoodProfile,
  type FoodNeed,
  type FoodProfile,
} from '@/lib/profile/foodProfile';
import { safetyCheck, safetyRulesFor, type FeedDish } from '../safety';
import { MAX_PER_CUISINE, SHELF_SIZE, buildFeed } from '../shelves';
import { buildTasteModel, parseEvents, type InteractionEvent } from '../taste';
import { syntheticCatalogue } from './synthetic';

const now = new Date('2026-11-25T12:00:00.000Z');
const profile = (patch: Partial<FoodProfile> = {}): FoodProfile => ({
  ...emptyFoodProfile(now),
  ...patch,
});
const event = (type: InteractionEvent['type'], slug: string, daysAgo = 0): InteractionEvent => ({
  type,
  slug,
  at: new Date(now.getTime() - daysAgo * 86_400_000).toISOString(),
});
const allSlugs = (feed: ReturnType<typeof buildFeed>) =>
  feed.shelves.flatMap((s) => s.items.map((i) => i.dish.slug));

const dish = (patch: Partial<FeedDish> & { slug: string }): FeedDish => ({
  cuisineSlug: 'nigerian',
  categorySlug: 'rice',
  tagSlugs: [],
  ingredientSlugs: [],
  allergens: [],
  cautions: [],
  dietary: [],
  totalMinutes: 60,
  difficulty: 'medium',
  popularity: 0.5,
  ...patch,
});

describe('safety filter', () => {
  it('removes allergens, avoided ingredients, unmet diets and ruled-out cautions', () => {
    const rules = safetyRulesFor(
      profile({
        allergens: ['peanut'],
        avoidIngredients: ['okra'],
        diet: ['vegetarian'],
        needs: ['no_alcohol'],
      }),
    );
    const veg = { dietary: ['vegetarian' as const] };
    expect(safetyCheck(dish({ slug: 'a', allergens: ['peanut'], ...veg }), rules)?.kind).toBe(
      'allergen',
    );
    expect(safetyCheck(dish({ slug: 'b', ingredientSlugs: ['okra'], ...veg }), rules)?.kind).toBe(
      'ingredient',
    );
    expect(safetyCheck(dish({ slug: 'c' }), rules)?.kind).toBe('diet');
    expect(safetyCheck(dish({ slug: 'd', cautions: ['alcohol'], ...veg }), rules)?.kind).toBe(
      'caution',
    );
    expect(safetyCheck(dish({ slug: 'e', ...veg }), rules)).toBeNull();
  });

  it('removes even featured, very popular dishes', () => {
    const feed = buildFeed({
      dishes: [dish({ slug: 'star', featured: true, popularity: 1, allergens: ['sesame'] })],
      profile: profile({ allergens: ['sesame'] }),
      now,
    });
    expect(allSlugs(feed)).toEqual([]);
    expect(feed.safety).toMatchObject({ checked: 1, excluded: 1, byKind: { allergen: 1 } });
  });

  // The rule that must hold for ANY user and ANY catalogue. fast-check
  // generates hundreds of random combinations and shrinks any failure to the
  // smallest example.
  it('never puts an unsafe dish on any shelf (property test)', () => {
    const arbDish = fc.record({
      slug: fc.integer({ min: 0, max: 10_000 }).map((n) => `d-${n}`),
      cuisineSlug: fc.constantFrom('a', 'b', 'c', 'd', 'e'),
      categorySlug: fc.constantFrom('soup', 'rice'),
      tagSlugs: fc.subarray(['party', 'spicy']),
      ingredientSlugs: fc.subarray(['okra', 'egusi', 'rice', 'beef']),
      allergens: fc.subarray([...ALLERGEN_KEYS]),
      cautions: fc.subarray([...CAUTION_KEYS]),
      dietary: fc.subarray([...DIETARY_TAGS]),
      totalMinutes: fc.integer({ min: 5, max: 300 }),
      difficulty: fc.constantFrom<Difficulty>('easy', 'medium', 'hard'),
      popularity: fc.double({ min: 0, max: 1, noNaN: true }),
      featured: fc.boolean(),
    });
    const arbProfile = fc.record({
      allergens: fc.subarray([...ALLERGEN_KEYS]),
      avoidIngredients: fc.subarray(['okra', 'egusi', 'rice', 'beef']),
      diet: fc.subarray([...DIETARY_TAGS]),
      needs: fc.subarray(Object.keys(FOOD_NEEDS) as FoodNeed[]),
      lovedCuisines: fc.subarray(['a', 'b', 'c']),
      spice: fc.constantFrom('none', 'mild', 'medium', 'hot' as const),
      personalise: fc.boolean(),
    });

    fc.assert(
      fc.property(
        fc.uniqueArray(arbDish, { selector: (d) => d.slug, maxLength: 80 }),
        arbProfile,
        (dishes, p) => {
          const userProfile = profile(p);
          const events = dishes.slice(0, 5).map((d) => event('save', d.slug));
          const feed = buildFeed({ dishes, profile: userProfile, events, country: 'NG', now });
          const rules = safetyRulesFor(userProfile);
          const slugs = allSlugs(feed);

          for (const s of feed.shelves) {
            expect(s.items.length).toBeLessThanOrEqual(SHELF_SIZE[s.id]);
            for (const item of s.items) expect(safetyCheck(item.dish, rules)).toBeNull();
            const perCuisine = new Map<string, number>();
            for (const item of s.items) {
              perCuisine.set(
                item.dish.cuisineSlug,
                (perCuisine.get(item.dish.cuisineSlug) ?? 0) + 1,
              );
            }
            for (const n of perCuisine.values())
              expect(n).toBeLessThanOrEqual(MAX_PER_CUISINE[s.id]);
          }
          expect(new Set(slugs).size).toBe(slugs.length); // one shelf per dish
        },
      ),
      { numRuns: 300 },
    );
  });
});

describe('taste model', () => {
  const dishes = [
    dish({ slug: 'suya', cuisineSlug: 'nigerian', categorySlug: 'grill' }),
    dish({ slug: 'jollof', cuisineSlug: 'nigerian' }),
    dish({ slug: 'ramen', cuisineSlug: 'japanese', categorySlug: 'soup', popularity: 0.9 }),
  ];
  const bySlug = new Map(dishes.map((d) => [d.slug, d]));

  it('learns cuisines from saves and cooks', () => {
    const model = buildTasteModel([event('save', 'suya'), event('cooked', 'suya')], bySlug, now);
    expect(model.topCuisines).toEqual(['nigerian']);
  });

  it('lets old activity fade (half after 14 days)', () => {
    const recent = buildTasteModel([event('save', 'suya', 0)], bySlug, now);
    const old = buildTasteModel([event('save', 'suya', 14)], bySlug, now);
    expect(old.features.get('c:nigerian')!).toBeCloseTo(recent.features.get('c:nigerian')! / 2);
  });

  it('"not interested" hides that dish for good', () => {
    const feed = buildFeed({
      dishes,
      profile: profile({ personalise: true }),
      events: [event('not_interested', 'ramen')],
      now,
    });
    expect(allSlugs(feed)).not.toContain('ramen');
  });

  it('ignores activity entirely when personalisation is off', () => {
    const events = [event('save', 'suya'), event('not_interested', 'ramen')];
    const feed = buildFeed({ dishes, profile: profile({ personalise: false }), events, now });
    expect(feed.shelves.map((s) => s.id)).not.toContain('for_you');
    expect(allSlugs(feed)).toContain('ramen');
  });

  it('drops malformed stored events one at a time', () => {
    const events = parseEvents([
      event('save', 'suya'),
      { type: 'save', slug: '<script>', at: now.toISOString() },
      { type: 'teleport', slug: 'suya', at: now.toISOString() },
      'garbage',
    ]);
    expect(events).toHaveLength(1);
  });
});

describe('shelves', () => {
  it('always gives every dish a reason', () => {
    const feed = buildFeed({
      dishes: syntheticCatalogue(500),
      profile: profile({ lovedCuisines: ['cuisine-3'] }),
      country: 'NG',
      now,
    });
    for (const s of feed.shelves) for (const i of s.items) expect(i.reason.code).toBeTruthy();
    expect(feed.shelves.map((s) => s.id)).toEqual([
      'featured',
      'for_you',
      'quick',
      'near_you',
      'explore',
    ]);
  });

  it('cold start: a loved cuisine from onboarding fills "for you" before any activity', () => {
    const feed = buildFeed({
      dishes: syntheticCatalogue(500),
      profile: profile({ lovedCuisines: ['cuisine-3'] }),
      now,
    });
    const forYou = feed.shelves.find((s) => s.id === 'for_you')!;
    expect(forYou.items.every((i) => i.dish.cuisineSlug === 'cuisine-3')).toBe(true);
  });

  it('"something new" shows one dish per cuisine the user has not tried', () => {
    const feed = buildFeed({
      dishes: syntheticCatalogue(500),
      profile: profile({ lovedCuisines: ['cuisine-3'] }),
      now,
    });
    const explore = feed.shelves.find((s) => s.id === 'explore')!.items;
    const cuisines = explore.map((i) => i.dish.cuisineSlug);
    expect(new Set(cuisines).size).toBe(cuisines.length);
    expect(cuisines).not.toContain('cuisine-3');
  });

  it('is deterministic: same input, same feed', () => {
    const input = { dishes: syntheticCatalogue(300), profile: profile(), country: 'GB', now };
    expect(allSlugs(buildFeed(input))).toEqual(allSlugs(buildFeed(input)));
  });
});
