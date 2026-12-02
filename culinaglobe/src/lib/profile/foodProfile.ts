import { z } from 'zod';
import { isAllergenKey } from '@/lib/allergens';
import { isDietaryTag, type DietaryTag } from '@/lib/dietary';
import type { AllergenKey, Difficulty, HealthCautionKey } from '@/lib/data/types';
import { MAX_SLUG_LENGTH, SLUG_PATTERN } from '@/lib/security/slug';

/**
 * The food profile: allergies, diet and taste.
 *
 * PRIVACY DECISION: this never leaves the user's device. It is not sent to
 * our servers, our analytics or advertisers. Everything that needs it (the
 * feed's safety filter, the ad filter) runs in the browser. That keeps
 * CulinaGlobe out of "sensitive health data" rules (NDPA, GDPR Art. 9)
 * instead of having to comply with them.
 *
 * Deliberately NOT collected: diagnoses or medical conditions. Only food
 * needs a cooking site can act on (e.g. "low salt", not "hypertension").
 *
 * Like the guest store, what comes back from the device is user-controlled
 * input, so it is validated, capped and stripped of unknown keys every time.
 */

export const FOOD_PROFILE_VERSION = 1;

/** Food needs we can act on, each mapped to the recipe cautions it rules out. */
export const FOOD_NEEDS = {
  no_alcohol: { label: 'No alcohol', avoids: ['alcohol'] },
  low_salt: { label: 'Low salt', avoids: ['high_salt'] },
  pregnancy_safe: {
    label: 'Pregnancy-safe (no raw egg, meat, poultry or alcohol)',
    avoids: ['raw_egg', 'raw_meat', 'raw_poultry', 'alcohol'],
  },
  no_whole_nuts: { label: 'No whole nuts (young children)', avoids: ['whole_nuts'] },
} as const satisfies Record<string, { label: string; avoids: readonly HealthCautionKey[] }>;

export type FoodNeed = keyof typeof FOOD_NEEDS;

export type SpiceLevel = 'none' | 'mild' | 'medium' | 'hot';

const slug = z.string().max(MAX_SLUG_LENGTH).regex(SLUG_PATTERN);
const allergen = z.custom<AllergenKey>((v) => typeof v === 'string' && isAllergenKey(v));
const diet = z.custom<DietaryTag>((v) => typeof v === 'string' && isDietaryTag(v));
const need = z.custom<FoodNeed>((v) => typeof v === 'string' && Object.hasOwn(FOOD_NEEDS, v));

/** Duplicates removed, order kept — a tampered list with repeats is still usable. */
const unique = <T>(list: T[]) => [...new Set(list)];

export const FoodProfileSchema = z.object({
  version: z.literal(FOOD_PROFILE_VERSION),
  allergens: z.array(allergen).max(14).transform(unique),
  /** Specific ingredients to avoid that are not one of the 14 allergens. */
  avoidIngredients: z.array(slug).max(100).transform(unique),
  diet: z.array(diet).max(4).transform(unique),
  needs: z.array(need).max(10).transform(unique),
  lovedCuisines: z.array(slug).max(30).transform(unique),
  spice: z.enum(['none', 'mild', 'medium', 'hot']),
  skill: z.enum(['easy', 'medium', 'hard']),
  /**
   * The user's own choice to let their activity on this device shape the
   * feed. Off means a non-personalised feed (still safety-filtered).
   */
  personalise: z.boolean(),
  /** When the user last confirmed the allergy list (onboarding shows what the AI understood first). */
  allergiesConfirmedAt: z.iso.datetime().optional(),
  updatedAt: z.iso.datetime(),
});

export type FoodProfile = z.infer<typeof FoodProfileSchema>;

export function emptyFoodProfile(now = new Date()): FoodProfile {
  return {
    version: FOOD_PROFILE_VERSION,
    allergens: [],
    avoidIngredients: [],
    diet: [],
    needs: [],
    lovedCuisines: [],
    spice: 'medium',
    skill: 'medium' satisfies Difficulty,
    personalise: false,
    updatedAt: now.toISOString(),
  };
}

/** Validates anything read from storage or an imported file. Invalid → null, never a throw. */
export function parseFoodProfile(raw: unknown): FoodProfile | null {
  const result = FoodProfileSchema.safeParse(raw);
  return result.success ? result.data : null;
}

/** Every recipe caution this profile rules out, from its needs and spice level. */
export function excludedCautions(profile: FoodProfile): Set<HealthCautionKey> {
  const out = new Set<HealthCautionKey>();
  for (const key of profile.needs) for (const c of FOOD_NEEDS[key].avoids) out.add(c);
  if (profile.spice === 'none') out.add('hot_chilli');
  return out;
}
