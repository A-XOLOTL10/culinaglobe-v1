import { describe, expect, it } from 'vitest';
import { ALLERGEN_KEYS, ALLERGEN_LABEL, deriveAllergens, formatAllergenList } from '../index';
import { getRepositories } from '@/lib/data/local/repositories';
import type { AllergenKey, RecipeIngredient } from '@/lib/data/types';

function line(allergenKey?: AllergenKey, optional = false): RecipeIngredient {
  return {
    id: `i-${allergenKey ?? 'none'}-${optional}`,
    position: 1,
    isQualitative: false,
    isOptional: optional,
    scaling: 'linear',
    quantity: 1,
    unit: 'g',
    ingredient: {
      id: 'x',
      slug: 'x',
      name: 'x',
      category: 'pantry',
      defaultUnit: 'g',
      isAllergen: allergenKey !== undefined,
      allergens: allergenKey ? [allergenKey] : [],
      cautions: [],
      substitutes: [],
      aliases: [],
    },
  };
}

describe('allergen derivation', () => {
  it('covers all 14 declarable allergens with a label each', () => {
    expect(ALLERGEN_KEYS).toHaveLength(14);
    for (const key of ALLERGEN_KEYS) expect(ALLERGEN_LABEL[key]).toBeTruthy();
  });

  it('reports what is present', () => {
    expect(deriveAllergens([line('dairy'), line('gluten')])).toEqual(['gluten', 'dairy']);
  });

  it('de-duplicates', () => {
    expect(deriveAllergens([line('dairy'), line('dairy')])).toEqual(['dairy']);
  });

  it('returns a stable canonical order regardless of ingredient order', () => {
    const a = deriveAllergens([line('sesame'), line('egg'), line('dairy')]);
    const b = deriveAllergens([line('dairy'), line('sesame'), line('egg')]);
    expect(a).toEqual(b);
  });

  it('still declares an allergen that is only in an optional ingredient', () => {
    // Optional is a cooking choice, not a safety exemption — if it is printed on
    // the page, it is declared.
    expect(deriveAllergens([line('peanut', true)])).toEqual(['peanut']);
  });

  it('returns nothing when nothing is declarable — never a safety claim', () => {
    expect(deriveAllergens([line(undefined), line(undefined)])).toEqual([]);
  });

  it('is derived, not stored: every seeded recipe matches its own ingredients', async () => {
    const repos = getRepositories();
    const slugs = await repos.recipes.listSlugs();
    expect(slugs.ok).toBe(true);
    if (!slugs.ok) return;
    for (const slug of slugs.value) {
      const result = await repos.recipes.getBySlug(slug);
      if (!result.ok) continue;
      expect(result.value.allergens, `${slug} allergens drifted`).toEqual(
        deriveAllergens(result.value.ingredients),
      );
    }
  });

  it('declares every allergen of a multi-allergen ingredient', () => {
    const soySauce = line('soy');
    soySauce.ingredient!.allergens = ['soy', 'gluten'];
    expect(deriveAllergens([soySauce])).toEqual(['gluten', 'soy']);
  });

  it('declares gluten for soy sauce in the real catalogue', async () => {
    const result = await getRepositories().taxonomy.ingredients();
    if (!result.ok) throw new Error('no ingredients');
    const soy = result.value.find((i) => i.slug === 'soy-sauce');
    expect(soy?.allergens).toEqual(expect.arrayContaining(['soy', 'gluten']));
  });

  it('formats a human list', () => {
    expect(formatAllergenList(['gluten', 'dairy'])).toBe('Gluten, Dairy');
    expect(formatAllergenList([])).toBe('');
  });
});
