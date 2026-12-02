import { describe, expect, it } from 'vitest';
import { CAUTION_KEYS, deriveCautions, HEALTH_CAUTIONS, isCautionKey } from '../cautions';
import { getRepositories } from '@/lib/data/local/repositories';
import type { HealthCautionKey, RecipeIngredient } from '@/lib/data/types';

function line(cautions: HealthCautionKey[], optional = false): RecipeIngredient {
  return {
    id: `l-${cautions.join('-')}-${optional}`,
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
      isAllergen: false,
      allergens: [],
      cautions,
      substitutes: [],
      aliases: [],
    },
  };
}

describe('health cautions', () => {
  it('has a title and guidance for every key', () => {
    for (const key of CAUTION_KEYS) {
      expect(HEALTH_CAUTIONS[key].title).toBeTruthy();
      expect(HEALTH_CAUTIONS[key].guidance.length).toBeGreaterThan(40);
    }
  });

  it('derives a de-duplicated, canonically ordered set', () => {
    expect(deriveCautions([line(['alcohol']), line(['raw_poultry']), line(['alcohol'])])).toEqual([
      'raw_poultry',
      'alcohol',
    ]);
  });

  it('includes cautions from optional ingredients', () => {
    expect(deriveCautions([line(['hot_chilli'], true)])).toEqual(['hot_chilli']);
  });

  it('recognises only known keys', () => {
    expect(isCautionKey('raw_egg')).toBe(true);
    expect(isCautionKey('raw_eggs')).toBe(false);
  });

  it('is derived, not stored: every recipe matches its own ingredients', async () => {
    const repos = getRepositories();
    const slugs = await repos.recipes.listSlugs();
    if (!slugs.ok) throw new Error('no slugs');
    for (const slug of slugs.value) {
      const result = await repos.recipes.getBySlug(slug);
      if (!result.ok) continue;
      expect(result.value.cautions, `${slug} cautions drifted`).toEqual(
        deriveCautions(result.value.ingredients),
      );
    }
  });

  it('warns about raw poultry on a real chicken recipe', async () => {
    const result = await getRepositories().recipes.getBySlug('butter-chicken');
    if (!result.ok) throw new Error('butter-chicken missing');
    expect(result.value.cautions).toContain('raw_poultry');
  });
});
