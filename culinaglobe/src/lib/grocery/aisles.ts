import type { IngredientCategory } from '@/lib/data/types';

/**
 * Shopping lists are ordered by where things sit in a shop, not alphabetically.
 * The order below is the walk: fresh first, freezer and drinks last.
 */
export const AISLE_ORDER: IngredientCategory[] = [
  'produce',
  'herbs_spices',
  'meat',
  'seafood',
  'dairy_eggs',
  'bakery',
  'grains_pasta',
  'pantry',
  'condiments',
  'frozen',
  'beverages',
  'other',
];

export const AISLE_LABEL: Record<IngredientCategory, string> = {
  produce: 'Fruit & vegetables',
  herbs_spices: 'Herbs & spices',
  meat: 'Meat & poultry',
  seafood: 'Fish & seafood',
  dairy_eggs: 'Dairy & eggs',
  bakery: 'Bakery',
  grains_pasta: 'Grains, rice & pasta',
  pantry: 'Pantry',
  condiments: 'Oils, sauces & condiments',
  frozen: 'Frozen',
  beverages: 'Drinks',
  other: 'Everything else',
};

export function aisleRank(aisle: string): number {
  const index = AISLE_ORDER.indexOf(aisle as IngredientCategory);
  return index === -1 ? AISLE_ORDER.length : index;
}

export function aisleLabel(aisle: string): string {
  return AISLE_LABEL[aisle as IngredientCategory] ?? AISLE_LABEL.other;
}
