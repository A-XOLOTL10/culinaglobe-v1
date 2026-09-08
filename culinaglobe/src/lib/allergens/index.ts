import type { AllergenKey, RecipeDetail, RecipeIngredient } from '@/lib/data/types';

/**
 * The 14 declarable allergens (EU/UK). A published standard rather than an
 * invented one, which is the whole reason this list is defensible. ADR-022.
 */
export const ALLERGEN_KEYS: readonly AllergenKey[] = [
  'gluten',
  'crustacean',
  'egg',
  'fish',
  'peanut',
  'soy',
  'dairy',
  'tree_nut',
  'celery',
  'mustard',
  'sesame',
  'sulphite',
  'lupin',
  'mollusc',
] as const;

export const ALLERGEN_LABEL: Record<AllergenKey, string> = {
  gluten: 'Gluten',
  crustacean: 'Crustaceans',
  egg: 'Egg',
  fish: 'Fish',
  peanut: 'Peanut',
  soy: 'Soy',
  dairy: 'Dairy',
  tree_nut: 'Tree nuts',
  celery: 'Celery',
  mustard: 'Mustard',
  sesame: 'Sesame',
  sulphite: 'Sulphites',
  lupin: 'Lupin',
  mollusc: 'Molluscs',
};

export function isAllergenKey(value: string): value is AllergenKey {
  return (ALLERGEN_KEYS as readonly string[]).includes(value);
}

/**
 * Derived, never stored. A recipe's allergen set is a pure function of its
 * ingredients, so it cannot drift away from what is actually printed on the page.
 *
 * Note what this does NOT do: it makes no claim about cross-contact, shared
 * equipment or brand variation, because the platform has no way to know those.
 * See ALLERGEN_DISCLAIMER.
 */
export function deriveAllergens(ingredients: readonly RecipeIngredient[]): AllergenKey[] {
  const found = new Set<AllergenKey>();
  for (const line of ingredients) {
    const key = line.ingredient?.allergenKey;
    if (key) found.add(key);
  }
  return ALLERGEN_KEYS.filter((k) => found.has(k));
}

export function recipeAllergens(recipe: RecipeDetail): AllergenKey[] {
  return deriveAllergens(recipe.ingredients);
}

export function formatAllergenList(keys: readonly AllergenKey[]): string {
  return keys.map((k) => ALLERGEN_LABEL[k]).join(', ');
}
