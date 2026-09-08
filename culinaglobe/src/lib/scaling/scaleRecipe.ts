import type { RecipeDetail, RecipeIngredient } from '@/lib/data/types';
import { clamp } from '@/lib/utils';
import { DIMENSION_OF } from '@/lib/units/table';
import { WARNING_TEXT, type ScalingWarning } from './warnings';

export interface ScaledIngredient extends RecipeIngredient {
  scaledQuantity?: number;
  scaledQuantityMax?: number;
  wasScaled: boolean;
  warning?: ScalingWarning['code'];
}

export interface ScaledRecipe {
  scaleFactor: number;
  targetServings: number;
  ingredients: ScaledIngredient[];
  warnings: ScalingWarning[];
  timing: { prepMinutes: number; cookMinutes: number };
}

const nearlyWhole = (n: number): boolean => Math.abs(n - Math.round(n)) < 0.05;

/**
 * Scale a recipe to a target number of servings.
 *
 * Returns canonical numbers — no formatting, no unit promotion. That is the
 * formatter's job (lib/units/format), which keeps these assertions exact.
 *
 * Timing is never scaled: cooking time is a function of geometry and heat
 * transfer, not of quantity. Doubling a stew does not double its simmer.
 */
export function scaleRecipe(recipe: RecipeDetail, requestedServings: number): ScaledRecipe {
  const target = clamp(Math.round(requestedServings), recipe.minServings, recipe.maxServings);
  const warnings: ScalingWarning[] = [];

  if (target !== Math.round(requestedServings)) {
    warnings.push({ code: 'CLAMPED_SERVINGS', message: WARNING_TEXT.CLAMPED_SERVINGS() });
  }

  const scaleFactor = target / recipe.servings;
  const timing = { prepMinutes: recipe.prepTimeMinutes, cookMinutes: recipe.cookTimeMinutes };

  if (scaleFactor === 1) {
    return {
      scaleFactor,
      targetServings: target,
      timing,
      warnings,
      ingredients: recipe.ingredients.map((i) => ({ ...i, wasScaled: false })),
    };
  }

  const ingredients: ScaledIngredient[] = recipe.ingredients.map((line) => {
    const name = line.ingredient?.name ?? line.displayOverride;

    // Qualitative amounts pass through untouched. "Salt to taste" stays "to taste".
    if (line.isQualitative || line.quantity === undefined) {
      return { ...line, wasScaled: false };
    }

    if (line.scaling === 'fixed') {
      warnings.push({
        code: 'FIXED_INGREDIENT',
        ingredientSlug: line.ingredient?.slug,
        message: WARNING_TEXT.FIXED_INGREDIENT(name),
      });
      return { ...line, wasScaled: false, warning: 'FIXED_INGREDIENT' };
    }

    const scaled = line.quantity * scaleFactor;
    const scaledMax = line.quantityMax === undefined ? undefined : line.quantityMax * scaleFactor;

    let warning: ScaledIngredient['warning'];

    if (line.scaling === 'nonlinear_warn') {
      warning = 'NONLINEAR_INGREDIENT';
      warnings.push({
        code: 'NONLINEAR_INGREDIENT',
        ingredientSlug: line.ingredient?.slug,
        message: WARNING_TEXT.NONLINEAR_INGREDIENT(name),
      });
    } else if (line.unit && DIMENSION_OF[line.unit] === 'count' && !nearlyWhole(scaled)) {
      warning = 'PARTIAL_COUNT';
      warnings.push({
        code: 'PARTIAL_COUNT',
        ingredientSlug: line.ingredient?.slug,
        message: WARNING_TEXT.PARTIAL_COUNT(name),
      });
    }

    return {
      ...line,
      scaledQuantity: scaled,
      ...(scaledMax !== undefined ? { scaledQuantityMax: scaledMax } : {}),
      wasScaled: true,
      ...(warning ? { warning } : {}),
    };
  });

  if (scaleFactor >= 2) {
    warnings.push({ code: 'TIMING_ADVISORY', message: WARNING_TEXT.TIMING_ADVISORY() });
  }

  return { scaleFactor, targetServings: target, ingredients, warnings, timing };
}
