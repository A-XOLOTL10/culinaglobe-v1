import { z } from 'zod';
import { MAX_SLUG_LENGTH, SLUG_PATTERN } from '@/lib/security/slug';
import type { FeedDish } from './safety';

/**
 * The "taste model": what this person's activity on this device says they
 * enjoy. Built from interaction events that the tracker records and keeps on
 * the device, only when the user has turned personalisation on.
 *
 * Plain weighted counts with time decay — no machine learning. With few users
 * this is the right tool: it works from the first click, it is easy to
 * explain ("because you saved suya"), and the backtest proves it learns. A
 * learned model can replace `scoreTaste` later without touching the rest.
 */

export const INTERACTION_TYPES = [
  'impression', // card was at least half on screen for 1 second
  'open', // opened the recipe
  'read', // stayed on the recipe 30+ seconds
  'video_half', // watched at least half the video
  'save',
  'unsave',
  'add_to_list', // added ingredients to the shopping list
  'cooked', // pressed "I cooked this"
  'not_interested',
] as const;

export type InteractionType = (typeof INTERACTION_TYPES)[number];

/** How much each action says about taste. Impressions are counted separately (fatigue). */
export const EVENT_WEIGHTS: Record<InteractionType, number> = {
  impression: 0,
  open: 1,
  read: 1,
  video_half: 2,
  save: 3,
  unsave: -1,
  add_to_list: 3,
  cooked: 5,
  not_interested: -4,
};

/** Older activity counts for less: worth half after two weeks. */
export const HALF_LIFE_DAYS = 14;
/** Most recent events kept on the device. Older ones barely count anyway. */
export const MAX_STORED_EVENTS = 2000;

export const InteractionEventSchema = z.object({
  type: z.enum(INTERACTION_TYPES),
  slug: z.string().max(MAX_SLUG_LENGTH).regex(SLUG_PATTERN),
  at: z.iso.datetime(),
});

export type InteractionEvent = z.infer<typeof InteractionEventSchema>;

/** Validates stored or incoming events one by one; a bad event is dropped, not the batch. */
export function parseEvents(raw: unknown): InteractionEvent[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(-MAX_STORED_EVENTS).flatMap((e) => {
    const r = InteractionEventSchema.safeParse(e);
    return r.success ? [r.data] : [];
  });
}

/** How strongly each dish feature (cuisine, category, tag, ingredient) carries taste. */
const FEATURE_WEIGHT = { cuisine: 1, category: 0.6, tag: 0.3, ingredient: 0.15 } as const;

export interface TasteModel {
  /** Feature key → decayed weight. Keys: `c:cuisine`, `k:category`, `t:tag`, `i:ingredient`. */
  features: Map<string, number>;
  /** Cuisines with a positive taste signal, strongest first. */
  topCuisines: string[];
  /** Dishes the user said "not interested" to — never shown again. */
  hidden: Set<string>;
  /** Times each dish was shown without being opened (to avoid repeating the same card). */
  ignored: Map<string, number>;
}

function featuresOf(dish: FeedDish): Array<[string, number]> {
  return [
    [`c:${dish.cuisineSlug}`, FEATURE_WEIGHT.cuisine],
    [`k:${dish.categorySlug}`, FEATURE_WEIGHT.category],
    ...dish.tagSlugs.map((t): [string, number] => [`t:${t}`, FEATURE_WEIGHT.tag]),
    ...dish.ingredientSlugs.map((i): [string, number] => [`i:${i}`, FEATURE_WEIGHT.ingredient]),
  ];
}

export function buildTasteModel(
  events: readonly InteractionEvent[],
  dishesBySlug: ReadonlyMap<string, FeedDish>,
  now: Date,
): TasteModel {
  const features = new Map<string, number>();
  const hidden = new Set<string>();
  const shown = new Map<string, number>();
  const opened = new Set<string>();

  for (const event of events) {
    if (event.type === 'impression') {
      shown.set(event.slug, (shown.get(event.slug) ?? 0) + 1);
      continue;
    }
    if (event.type === 'open') opened.add(event.slug);
    if (event.type === 'not_interested') hidden.add(event.slug);

    const dish = dishesBySlug.get(event.slug);
    if (!dish) continue; // removed from the catalogue since

    const ageDays = Math.max(0, (now.getTime() - Date.parse(event.at)) / 86_400_000);
    const weight = EVENT_WEIGHTS[event.type] * 0.5 ** (ageDays / HALF_LIFE_DAYS);
    for (const [key, w] of featuresOf(dish))
      features.set(key, (features.get(key) ?? 0) + weight * w);
  }

  const ignored = new Map<string, number>();
  for (const [slug, count] of shown) if (!opened.has(slug)) ignored.set(slug, count);

  const topCuisines = [...features]
    .filter(([key, w]) => key.startsWith('c:') && w > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([key]) => key.slice(2));

  return { features, topCuisines, hidden, ignored };
}

/** -1..1: how well a dish matches the taste model (tanh keeps one heavy feature from dominating). */
export function scoreTaste(dish: FeedDish, model: TasteModel): number {
  let raw = 0;
  for (const [key] of featuresOf(dish)) raw += model.features.get(key) ?? 0;
  return Math.tanh(raw / 6);
}
