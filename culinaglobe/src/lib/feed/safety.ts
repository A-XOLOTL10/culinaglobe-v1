import type { DietaryTag } from '@/lib/dietary';
import type { AllergenKey, Difficulty, HealthCautionKey } from '@/lib/data/types';
import { excludedCautions, type FoodProfile } from '@/lib/profile/foodProfile';

/**
 * Stage 1 of the feed: the safety filter.
 *
 * It REMOVES a dish; it never just ranks it lower. A dish that conflicts with
 * the user's allergies, diet or food needs cannot reach any shelf, however
 * popular or featured it is. Runs in the browser, because the food profile
 * never leaves the device (see lib/profile/foodProfile.ts).
 *
 * What it cannot know, and the recipe page still says: brand differences,
 * cross-contact and shared equipment. This is a filter, not a guarantee.
 */

/** The facts about a dish the feed needs — small enough to send 10,000 of them. */
export interface FeedDish {
  slug: string;
  cuisineSlug: string;
  categorySlug: string;
  tagSlugs: string[];
  ingredientSlugs: string[];
  /** Derived from ingredients (lib/allergens), never typed in by hand. */
  allergens: AllergenKey[];
  cautions: HealthCautionKey[];
  /** Dietary claims, already checked against ingredients by validate:content. */
  dietary: DietaryTag[];
  totalMinutes: number;
  difficulty: Difficulty;
  /** 0..1, worldwide. */
  popularity: number;
  /** 0..1 per ISO country code, where we have data. */
  popularityByCountry?: Record<string, number>;
  featured?: boolean;
  publishedAt?: string;
}

export type ExclusionReason =
  | { kind: 'allergen'; key: AllergenKey }
  | { kind: 'ingredient'; slug: string }
  | { kind: 'diet'; tag: DietaryTag }
  | { kind: 'caution'; key: HealthCautionKey };

/** Precomputed once per feed build rather than once per dish. */
export interface SafetyRules {
  allergens: ReadonlySet<AllergenKey>;
  ingredients: ReadonlySet<string>;
  diet: readonly DietaryTag[];
  cautions: ReadonlySet<HealthCautionKey>;
}

export function safetyRulesFor(profile: FoodProfile | null): SafetyRules {
  return {
    allergens: new Set(profile?.allergens ?? []),
    ingredients: new Set(profile?.avoidIngredients ?? []),
    diet: profile?.diet ?? [],
    cautions: profile ? excludedCautions(profile) : new Set(),
  };
}

/** Why this dish must not be shown to this user, or null when it is fine. */
export function safetyCheck(dish: FeedDish, rules: SafetyRules): ExclusionReason | null {
  for (const key of dish.allergens) if (rules.allergens.has(key)) return { kind: 'allergen', key };
  for (const slug of dish.ingredientSlugs) {
    if (rules.ingredients.has(slug)) return { kind: 'ingredient', slug };
  }
  for (const tag of rules.diet) if (!dish.dietary.includes(tag)) return { kind: 'diet', tag };
  for (const key of dish.cautions) if (rules.cautions.has(key)) return { kind: 'caution', key };
  return null;
}
