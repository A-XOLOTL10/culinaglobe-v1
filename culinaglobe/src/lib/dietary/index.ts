import type { AnimalProduct, Ingredient } from '@/lib/data/types';

/**
 * Dietary tags are claims a reader may rely on for health or belief, so they are
 * checked against the ingredient list rather than trusted.
 *
 * This is the check that would have caught French onion soup (beef stock)
 * being tagged vegetarian. Optional ingredients count — "optional" is a cooking
 * choice, not an exemption, and the tag has to hold for the recipe as printed.
 */

export type DietaryTag = 'vegetarian' | 'vegan' | 'dairy-free' | 'gluten-free';

export const DIETARY_TAGS: readonly DietaryTag[] = [
  'vegetarian',
  'vegan',
  'dairy-free',
  'gluten-free',
] as const;

export function isDietaryTag(slug: string): slug is DietaryTag {
  return (DIETARY_TAGS as readonly string[]).includes(slug);
}

type IngredientFacts = Pick<Ingredient, 'slug' | 'name' | 'category' | 'allergens'> & {
  animalProduct?: AnimalProduct | undefined;
};

/** Every animal-product kind an ingredient represents, from all the evidence we have. */
export function animalProductsOf(ingredient: IngredientFacts): Set<AnimalProduct> {
  const kinds = new Set<AnimalProduct>();
  if (ingredient.animalProduct) kinds.add(ingredient.animalProduct);
  if (ingredient.category === 'meat') kinds.add('meat');
  if (ingredient.category === 'seafood') kinds.add('seafood');
  for (const allergen of ingredient.allergens) {
    if (allergen === 'fish' || allergen === 'crustacean' || allergen === 'mollusc') {
      kinds.add('seafood');
    }
    if (allergen === 'dairy') kinds.add('dairy');
    if (allergen === 'egg') kinds.add('egg');
  }
  return kinds;
}

function violates(tag: DietaryTag, ingredient: IngredientFacts): boolean {
  const kinds = animalProductsOf(ingredient);
  switch (tag) {
    case 'vegetarian':
      return kinds.has('meat') || kinds.has('seafood');
    case 'vegan':
      return kinds.size > 0;
    case 'dairy-free':
      return kinds.has('dairy');
    case 'gluten-free':
      return ingredient.allergens.includes('gluten');
  }
}

export interface DietaryViolation {
  tag: DietaryTag;
  ingredientSlug: string;
  ingredientName: string;
}

/** Returns every (tag, ingredient) pair that contradicts a claimed dietary tag. */
export function checkDietaryTags(
  tagSlugs: readonly string[],
  ingredients: readonly IngredientFacts[],
): DietaryViolation[] {
  const violations: DietaryViolation[] = [];
  for (const tag of tagSlugs.filter(isDietaryTag)) {
    for (const ingredient of ingredients) {
      if (violates(tag, ingredient)) {
        violations.push({ tag, ingredientSlug: ingredient.slug, ingredientName: ingredient.name });
      }
    }
  }
  return violations;
}
