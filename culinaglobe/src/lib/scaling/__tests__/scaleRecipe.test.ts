import { describe, expect, it } from 'vitest';
import { scaleRecipe } from '../scaleRecipe';
import type { Ingredient, RecipeDetail, RecipeIngredient } from '@/lib/data/types';

function ingredient(slug: string, over: Partial<Ingredient> = {}): Ingredient {
  return {
    id: slug,
    slug,
    name: slug,
    category: 'pantry',
    defaultUnit: 'g',
    isAllergen: false,
    allergens: [],
    cautions: [],
    substitutes: [],
    aliases: [],
    ...over,
  };
}

function line(over: Partial<RecipeIngredient> & { id: string }): RecipeIngredient {
  return {
    position: 1,
    isQualitative: false,
    isOptional: false,
    scaling: 'linear',
    ...over,
  };
}

/** A fixture with one of every scaling behaviour, so the assertions are exact. */
function fixture(): RecipeDetail {
  return {
    id: 'r1',
    slug: 'test-dish',
    title: 'Test Dish',
    description: 'A fixture.',
    cuisine: { slug: 'nigerian', name: 'Nigerian', code: 'NG', themeKey: 'nigerian' },
    category: { slug: 'main', name: 'Main' },
    difficulty: 'easy',
    prepTimeMinutes: 15,
    cookTimeMinutes: 45,
    totalTimeMinutes: 60,
    servings: 4,
    servingsNoun: 'servings',
    minServings: 2,
    maxServings: 12,
    nutrition: null,
    tags: [],
    origin: 'curated',
    verification: 'verified',
    heritage: '',
    pairing: '',
    secrets: [],
    allergens: [],
    cautions: [],
    instructions: [{ id: 's1', stepNumber: 1, body: 'Cook it.' }],
    ingredients: [
      line({ id: 'rice', ingredient: ingredient('rice'), quantity: 600, unit: 'g' }),
      line({
        id: 'bay',
        ingredient: ingredient('bay-leaf'),
        quantity: 3,
        unit: 'leaf',
        scaling: 'fixed',
      }),
      line({
        id: 'salt',
        ingredient: ingredient('salt'),
        isQualitative: true,
        qualitativeText: 'to taste',
      }),
      line({
        id: 'yeast',
        ingredient: ingredient('yeast'),
        quantity: 7,
        unit: 'g',
        scaling: 'nonlinear_warn',
      }),
      line({ id: 'egg', ingredient: ingredient('egg'), quantity: 3, unit: 'piece' }),
      line({
        id: 'stock',
        ingredient: ingredient('stock'),
        quantity: 500,
        quantityMax: 600,
        unit: 'ml',
      }),
    ],
  };
}

const find = (r: ReturnType<typeof scaleRecipe>, id: string) =>
  r.ingredients.find((i) => i.id === id)!;

describe('scaleRecipe', () => {
  it('scales linear quantities exactly', () => {
    const result = scaleRecipe(fixture(), 6);
    expect(result.scaleFactor).toBe(1.5);
    expect(find(result, 'rice').scaledQuantity).toBe(900);
  });

  it('leaves a fixed ingredient alone and says why', () => {
    const result = scaleRecipe(fixture(), 12);
    const bay = find(result, 'bay');
    expect(bay.wasScaled).toBe(false);
    expect(bay.scaledQuantity).toBeUndefined();
    expect(bay.quantity).toBe(3);
    expect(result.warnings.some((w) => w.code === 'FIXED_INGREDIENT')).toBe(true);
  });

  it('passes qualitative amounts through untouched', () => {
    const result = scaleRecipe(fixture(), 12);
    const salt = find(result, 'salt');
    expect(salt.wasScaled).toBe(false);
    expect(salt.qualitativeText).toBe('to taste');
    expect(salt.scaledQuantity).toBeUndefined();
  });

  it('scales a nonlinear ingredient but flags it', () => {
    const result = scaleRecipe(fixture(), 8);
    const yeast = find(result, 'yeast');
    expect(yeast.scaledQuantity).toBe(14);
    expect(yeast.warning).toBe('NONLINEAR_INGREDIENT');
  });

  it('warns when a count lands on a fraction, but does not silently round', () => {
    const result = scaleRecipe(fixture(), 6);
    const egg = find(result, 'egg');
    expect(egg.scaledQuantity).toBe(4.5);
    expect(egg.warning).toBe('PARTIAL_COUNT');
  });

  it('does not warn when a count lands whole', () => {
    const result = scaleRecipe(fixture(), 8);
    expect(find(result, 'egg').scaledQuantity).toBe(6);
    expect(find(result, 'egg').warning).toBeUndefined();
  });

  it('scales both ends of a range', () => {
    const result = scaleRecipe(fixture(), 2);
    const stock = find(result, 'stock');
    expect(stock.scaledQuantity).toBe(250);
    expect(stock.scaledQuantityMax).toBe(300);
  });

  it('never scales timing — heat transfer is not linear in volume', () => {
    const result = scaleRecipe(fixture(), 12);
    expect(result.timing).toEqual({ prepMinutes: 15, cookMinutes: 45 });
  });

  it('advises on timing once the batch doubles', () => {
    expect(scaleRecipe(fixture(), 8).warnings.some((w) => w.code === 'TIMING_ADVISORY')).toBe(true);
    expect(scaleRecipe(fixture(), 6).warnings.some((w) => w.code === 'TIMING_ADVISORY')).toBe(
      false,
    );
  });

  it('clamps out-of-range servings and says so', () => {
    const result = scaleRecipe(fixture(), 100);
    expect(result.targetServings).toBe(12);
    expect(result.warnings.some((w) => w.code === 'CLAMPED_SERVINGS')).toBe(true);
  });

  it('is a no-op at the original serving count', () => {
    const result = scaleRecipe(fixture(), 4);
    expect(result.scaleFactor).toBe(1);
    expect(result.ingredients.every((i) => !i.wasScaled)).toBe(true);
    expect(result.warnings).toEqual([]);
  });

  it('round-trips: scale up then back down returns the original quantity', () => {
    const up = scaleRecipe(fixture(), 12);
    const rice = find(up, 'rice').scaledQuantity!;
    const back = (rice / 12) * 4;
    expect(back).toBe(600);
  });
});
