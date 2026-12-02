import type { HealthCautionKey, RecipeIngredient } from '@/lib/data/types';

/**
 * Health & food-safety cautions, derived from ingredients like allergens are.
 *
 * Every line here is mainstream public food-safety guidance (USDA FSIS safe
 * minimum internal temperatures and alcohol-retention table, UK FSA / NHS advice
 * on eggs and whole nuts). It is general information, not medical advice — the
 * Health & Allergy notice says so, and the recipe page links to it.
 *
 * Adding a key means: add it to HealthCautionKey, add a row here, and the
 * exhaustive Record type makes the compiler insist on the wording.
 */
export interface HealthCaution {
  title: string;
  guidance: string;
}

export const CAUTION_KEYS: readonly HealthCautionKey[] = [
  'raw_poultry',
  'raw_meat',
  'raw_egg',
  'hot_chilli',
  'alcohol',
  'high_salt',
  'whole_nuts',
] as const;

export const HEALTH_CAUTIONS: Record<HealthCautionKey, HealthCaution> = {
  raw_poultry: {
    title: 'Raw poultry',
    guidance:
      'Raw chicken can carry Salmonella and Campylobacter. Keep it away from ready-to-eat food, do not rinse it under the tap, wash hands and boards after handling, and cook until the thickest part reaches 74 °C (165 °F).',
  },
  raw_meat: {
    title: 'Raw meat',
    guidance:
      'Keep raw meat away from ready-to-eat food and wash hands and surfaces after handling. Whole cuts of beef and pork are safe at 63 °C (145 °F) followed by a 3-minute rest; minced meat needs 71 °C (160 °F).',
  },
  raw_egg: {
    title: 'Eggs',
    guidance:
      'Runny or lightly cooked eggs can carry Salmonella. If you are pregnant, elderly, cooking for a young child or have a weakened immune system, cook eggs until the white and yolk are firm unless your local food authority says otherwise for the eggs you buy.',
  },
  hot_chilli: {
    title: 'Very hot chillies',
    guidance:
      'Hot chillies can burn skin and eyes. Wear gloves or wash your hands well after cutting them and keep them away from your face. Strong heat can upset sensitive stomachs — reduce it for children.',
  },
  alcohol: {
    title: 'Alcohol',
    guidance:
      'Cooking does not remove all the alcohol — a dish simmered for an hour can still hold around a quarter of it. Leave it out or use a substitute if you are pregnant, cooking for children, avoiding alcohol, or taking medication that interacts with it.',
  },
  high_salt: {
    title: 'High in salt',
    guidance:
      'This ingredient is very salty. If you have been advised to limit salt (for example for blood pressure or kidney conditions), use a reduced-salt version or less of it, and taste before adding more salt.',
  },
  whole_nuts: {
    title: 'Whole nuts',
    guidance:
      'Whole or roughly chopped nuts are a choking hazard for children under five — grind them finely for young children. Peanuts are also a common cause of severe allergic reactions.',
  },
};

export function isCautionKey(value: string): value is HealthCautionKey {
  return (CAUTION_KEYS as readonly string[]).includes(value);
}

/**
 * Derived, never stored. Optional ingredients count: if it is printed on the
 * page, its caution is shown. Returned in canonical order so the UI is stable.
 */
export function deriveCautions(ingredients: readonly RecipeIngredient[]): HealthCautionKey[] {
  const found = new Set<HealthCautionKey>();
  for (const line of ingredients) {
    for (const key of line.ingredient?.cautions ?? []) found.add(key);
  }
  return CAUTION_KEYS.filter((k) => found.has(k));
}
