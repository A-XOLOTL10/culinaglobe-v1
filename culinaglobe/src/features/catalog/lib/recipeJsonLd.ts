import { formatQuantity, formatRange } from '@/lib/units/format';
import type { RecipeDetail, RecipeIngredient } from '@/lib/data/types';

function isoDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `PT${h > 0 ? `${h}H` : ''}${m > 0 || h === 0 ? `${m}M` : ''}`;
}

function ingredientLine(line: RecipeIngredient): string {
  const name = line.ingredient?.name ?? line.displayOverride ?? '';
  if (line.isQualitative) return `${name}, ${line.qualitativeText ?? 'to taste'}`;
  if (line.quantity === undefined || !line.unit) return name;
  const f =
    line.quantityMax !== undefined
      ? formatRange(line.quantity, line.quantityMax, line.unit)
      : formatQuantity(line.quantity, line.unit);
  return `${f.amount} ${f.unit} ${name}`;
}

export function recipeJsonLd(recipe: RecipeDetail): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: recipe.title,
    description: recipe.description,
    ...(recipe.heroImageUrl ? { image: [recipe.heroImageUrl] } : {}),
    recipeCuisine: recipe.cuisine.name,
    recipeCategory: recipe.category.name,
    keywords: recipe.tags.map((t) => t.name).join(', '),
    prepTime: isoDuration(recipe.prepTimeMinutes),
    cookTime: isoDuration(recipe.cookTimeMinutes),
    totalTime: isoDuration(recipe.totalTimeMinutes),
    recipeYield: `${recipe.servings} ${recipe.servingsNoun}`,
    recipeIngredient: recipe.ingredients.map(ingredientLine),
    recipeInstructions: recipe.instructions.map((step) => ({
      '@type': 'HowToStep',
      name: step.title,
      text: step.body,
    })),
    // nutrition is OMITTED rather than zero-filled — a nutrition object with no
    // values is rejected by structured-data validators.
    ...(recipe.publishedAt ? { datePublished: recipe.publishedAt } : {}),
  };
}
