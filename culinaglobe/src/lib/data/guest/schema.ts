import { z } from 'zod';
import { MAX_SLUG_LENGTH, SLUG_PATTERN } from '@/lib/security/slug';

/**
 * The shape of everything CulinaGlobe keeps in the browser.
 *
 * localStorage is user-controlled input: anyone can open devtools and write to
 * it, and a browser extension can too. So what comes back is validated with the
 * same rigour as a request body — slugs must be slugs, numbers must be finite
 * and bounded, strings and arrays are capped, and unknown keys are stripped.
 *
 * Items are validated ONE AT A TIME (see parseGuestState): a single tampered
 * line is dropped, not the user's whole list.
 *
 * When accounts arrive (V2), the server must NOT trust displayName/aisle from
 * this store when merging — it re-derives them from ingredientSlug.
 */

export const MAX_SHOPPING_ITEMS = 500;
export const MAX_SAVED_RECIPES = 500;

const slug = z.string().max(MAX_SLUG_LENGTH).regex(SLUG_PATTERN);
const shortText = z.string().max(160);
const amount = z.number().min(0).max(1_000_000);

export const GuestShoppingItemSchema = z.object({
  id: z.string().min(1).max(200),
  ingredientSlug: slug.optional(),
  displayName: shortText.min(1),
  quantity: amount.optional(),
  unit: z.string().max(24).optional(),
  qualitativeText: shortText.optional(),
  isChecked: z.boolean(),
  aisle: z.string().max(40),
  /** Substitutes to look for when the ingredient is not stocked locally. */
  alternatives: z.array(shortText).max(5).optional(),
  sources: z
    .array(
      z.object({
        recipeSlug: slug,
        recipeTitle: shortText,
        /** The recipe's kitchen (theme key), so list notifications use its colour. */
        cuisineKey: z
          .string()
          .max(40)
          .regex(/^[a-z0-9-]+$/)
          .optional(),
        servings: z.number().int().min(1).max(500),
        contributed: amount.optional(),
      }),
    )
    .min(1)
    .max(50),
});

export type GuestShoppingItem = z.infer<typeof GuestShoppingItemSchema>;

export interface GuestState {
  version: 1;
  savedRecipeSlugs: string[];
  shoppingItems: GuestShoppingItem[];
  /** Generated once and kept. It is what makes the V2 account merge idempotent. */
  mergeToken: string;
  updatedAt: string;
}

const EnvelopeSchema = z.object({
  version: z.literal(1),
  savedRecipeSlugs: z.array(z.unknown()).max(MAX_SAVED_RECIPES),
  shoppingItems: z.array(z.unknown()).max(MAX_SHOPPING_ITEMS),
  mergeToken: z.string().min(1).max(100),
  updatedAt: z.string().max(40).optional(),
});

/**
 * Returns a clean GuestState, or null when the envelope itself is unusable
 * (wrong version, not an object, absurd sizes) — the caller then starts fresh.
 */
export function parseGuestState(value: unknown): GuestState | null {
  const envelope = EnvelopeSchema.safeParse(value);
  if (!envelope.success) return null;

  const savedRecipeSlugs = [
    ...new Set(
      envelope.data.savedRecipeSlugs.filter((s): s is string => slug.safeParse(s).success),
    ),
  ];

  const shoppingItems: GuestShoppingItem[] = [];
  for (const raw of envelope.data.shoppingItems) {
    const item = GuestShoppingItemSchema.safeParse(raw);
    if (item.success) shoppingItems.push(item.data);
  }

  return {
    version: 1,
    savedRecipeSlugs,
    shoppingItems,
    mergeToken: envelope.data.mergeToken,
    updatedAt: envelope.data.updatedAt ?? new Date(0).toISOString(),
  };
}
