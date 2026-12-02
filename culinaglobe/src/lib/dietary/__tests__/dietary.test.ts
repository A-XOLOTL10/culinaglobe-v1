import { describe, expect, it } from 'vitest';
import { animalProductsOf, checkDietaryTags } from '../index';
import { getRepositories } from '@/lib/data/local/repositories';
import type { Ingredient } from '@/lib/data/types';

type Facts = Parameters<typeof checkDietaryTags>[1][number];

const fact = (over: Partial<Facts> & { slug: string }): Facts => ({
  name: over.slug,
  category: 'pantry',
  allergens: [],
  ...over,
});

const beefStock = fact({ slug: 'beef-stock', animalProduct: 'meat' });
const butter = fact({ slug: 'butter', category: 'dairy_eggs', allergens: ['dairy'] });
const egg = fact({ slug: 'egg', category: 'dairy_eggs', allergens: ['egg'] });
const fishSauce = fact({ slug: 'fish-sauce', category: 'condiments', allergens: ['fish'] });
const chicken = fact({ slug: 'chicken-thigh', category: 'meat' });
const flour = fact({ slug: 'flour', allergens: ['gluten'] });
const onion = fact({ slug: 'onion', category: 'produce' });

describe('dietary tag checks', () => {
  it('catches the onion-soup bug: vegetarian with beef stock', () => {
    expect(checkDietaryTags(['vegetarian'], [onion, beefStock])).toEqual([
      { tag: 'vegetarian', ingredientSlug: 'beef-stock', ingredientName: 'beef-stock' },
    ]);
  });

  it('treats fish sauce as not vegetarian, via its allergen', () => {
    expect(checkDietaryTags(['vegetarian'], [fishSauce])).toHaveLength(1);
  });

  it('allows dairy and egg in vegetarian, but not in vegan', () => {
    expect(checkDietaryTags(['vegetarian'], [butter, egg])).toEqual([]);
    expect(checkDietaryTags(['vegan'], [butter, egg]).map((v) => v.ingredientSlug)).toEqual([
      'butter',
      'egg',
    ]);
  });

  it('checks dairy-free and gluten-free against allergens', () => {
    expect(checkDietaryTags(['dairy-free'], [butter])).toHaveLength(1);
    expect(checkDietaryTags(['gluten-free'], [flour])).toHaveLength(1);
    expect(checkDietaryTags(['gluten-free'], [chicken, onion])).toEqual([]);
  });

  it('ignores non-dietary tags', () => {
    expect(checkDietaryTags(['spicy', 'weeknight'], [chicken])).toEqual([]);
  });

  it('collects every animal-product kind', () => {
    expect([...animalProductsOf(chicken)]).toEqual(['meat']);
    expect([...animalProductsOf(onion)]).toEqual([]);
  });

  it('holds for every recipe in the catalogue', async () => {
    const repos = getRepositories();
    const slugs = await repos.recipes.listSlugs();
    if (!slugs.ok) throw new Error('no slugs');
    for (const slug of slugs.value) {
      const result = await repos.recipes.getBySlug(slug);
      if (!result.ok) continue;
      const ingredients = result.value.ingredients
        .map((l) => l.ingredient)
        .filter((i): i is Ingredient => i !== undefined);
      expect(
        checkDietaryTags(
          result.value.tags.map((t) => t.slug),
          ingredients,
        ),
        slug,
      ).toEqual([]);
    }
  });
});
