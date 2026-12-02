import type { Difficulty } from '@/lib/data/types';
import type { FoodProfile } from '@/lib/profile/foodProfile';
import { safetyCheck, safetyRulesFor, type ExclusionReason, type FeedDish } from './safety';
import { buildTasteModel, scoreTaste, type InteractionEvent, type TasteModel } from './taste';

/**
 * The home feed: a small set of SHELVES, each with a clear purpose, rather
 * than one endless scroll. The design aim is calm, intentional choice:
 *
 *   featured   — editors' featured & special dishes (always present)
 *   for_you    — from your activity on this device and the cuisines you love
 *   quick      — on the table in 30 minutes or less
 *   near_you   — popular where you are
 *   explore    — one dish each from cuisines you have not tried yet
 *
 * A dish appears on one shelf only, every dish carries the reason it is
 * there, and the pipeline is the same every time:
 *
 *   1 safety filter → 2 score → 3 sort → 4 fill shelves with variety rules
 *
 * Pure and synchronous, so it runs identically in a Web Worker, on the
 * server and in tests. ~10,000 dishes take a few milliseconds.
 */

export type ShelfId = 'featured' | 'for_you' | 'quick' | 'near_you' | 'explore';

export type ReasonCode =
  | 'featured'
  | 'taste' // matches your activity
  | 'loved_cuisine' // a cuisine you picked at onboarding
  | 'quick'
  | 'popular_near_you'
  | 'popular'
  | 'new_cuisine';

export interface Reason {
  code: ReasonCode;
  cuisineSlug?: string;
  country?: string;
}

export interface RankedDish {
  dish: FeedDish;
  score: number;
  reason: Reason;
}

export interface Shelf {
  id: ShelfId;
  items: RankedDish[];
}

export interface FeedResult {
  shelves: Shelf[];
  /**
   * Counts only — what the safety filter removed, for the insights dashboard
   * and the tests. Deliberately no dish list and no profile details, so this
   * can be logged without revealing anyone's allergies.
   */
  safety: { checked: number; excluded: number; byKind: Record<ExclusionReason['kind'], number> };
}

export interface FeedInput {
  dishes: readonly FeedDish[];
  profile: FoodProfile | null;
  events?: readonly InteractionEvent[];
  /** ISO country the user is browsing as (detected or chosen). */
  country?: string;
  now?: Date;
}

export const SHELF_SIZE: Record<ShelfId, number> = {
  featured: 8,
  for_you: 12,
  quick: 8,
  near_you: 8,
  explore: 8,
};

/**
 * Variety rule: at most this many dishes from one cuisine on a shelf. "For you"
 * allows a third of the shelf, so someone who loves two cuisines mostly sees
 * them (the backtest caught that 3 capped it at half); "something new" is one
 * per cuisine by definition.
 */
export const MAX_PER_CUISINE: Record<ShelfId, number> = {
  featured: 3,
  for_you: 4,
  quick: 3,
  near_you: 3,
  explore: 1,
};
export const QUICK_MINUTES = 30;

const DIFFICULTY_RANK: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 };

function popularityFor(dish: FeedDish, country?: string): number {
  const local = country ? dish.popularityByCountry?.[country] : undefined;
  return local ?? dish.popularity;
}

interface Scored {
  dish: FeedDish;
  score: number;
  taste: number;
  loved: boolean;
}

function scoreAll(
  dishes: readonly FeedDish[],
  profile: FoodProfile | null,
  model: TasteModel | null,
  country: string | undefined,
  now: Date,
): Scored[] {
  const loved = new Set(profile?.lovedCuisines ?? []);
  const skill = DIFFICULTY_RANK[profile?.skill ?? 'hard'];

  return dishes.map((dish) => {
    const taste = model ? scoreTaste(dish, model) : 0;
    const isLoved = loved.has(dish.cuisineSlug);
    const fresh = dish.publishedAt
      ? Math.max(0, 1 - (now.getTime() - Date.parse(dish.publishedAt)) / (30 * 86_400_000))
      : 0;
    const tooHard = DIFFICULTY_RANK[dish.difficulty] > skill ? 0.5 : 0;
    const mildPenalty = profile?.spice === 'mild' && dish.cautions.includes('hot_chilli') ? 0.5 : 0;
    const fatigue = model ? Math.min(1, 0.15 * (model.ignored.get(dish.slug) ?? 0)) : 0;

    const score =
      3 * taste +
      (isLoved ? 1.5 : 0) +
      popularityFor(dish, country) +
      0.3 * fresh -
      tooHard -
      mildPenalty -
      fatigue;

    return { dish, score, taste, loved: isLoved };
  });
}

/** Best-first, ties broken by slug so the same input always gives the same feed. */
function byScore(a: Scored, b: Scored): number {
  return b.score - a.score || a.dish.slug.localeCompare(b.dish.slug);
}

function fill(
  pool: readonly Scored[],
  used: Set<string>,
  size: number,
  maxPerCuisine: number,
  accept: (s: Scored) => boolean,
  reason: (s: Scored) => Reason,
): RankedDish[] {
  const perCuisine = new Map<string, number>();
  const out: RankedDish[] = [];
  for (const s of pool) {
    if (out.length >= size) break;
    if (used.has(s.dish.slug) || !accept(s)) continue;
    const n = perCuisine.get(s.dish.cuisineSlug) ?? 0;
    if (n >= maxPerCuisine) continue;
    perCuisine.set(s.dish.cuisineSlug, n + 1);
    used.add(s.dish.slug);
    out.push({ dish: s.dish, score: s.score, reason: reason(s) });
  }
  return out;
}

export function buildFeed(input: FeedInput): FeedResult {
  const now = input.now ?? new Date();
  const { profile, country } = input;
  const personalise = profile?.personalise === true;

  // 1 — safety filter
  const rules = safetyRulesFor(profile);
  const byKind: FeedResult['safety']['byKind'] = {
    allergen: 0,
    ingredient: 0,
    diet: 0,
    caution: 0,
  };
  const safe: FeedDish[] = [];
  for (const dish of input.dishes) {
    const why = safetyCheck(dish, rules);
    if (why) byKind[why.kind] += 1;
    else safe.push(dish);
  }

  // Taste only from activity the user agreed to have used.
  const model =
    personalise && input.events?.length
      ? buildTasteModel(input.events, new Map(safe.map((d) => [d.slug, d])), now)
      : null;
  const visible = model ? safe.filter((d) => !model.hidden.has(d.slug)) : safe;

  // 2, 3 — score and sort once; every shelf reads from this one ordering
  const ranked = scoreAll(visible, profile, model, country, now).sort(byScore);
  const used = new Set<string>();
  const shelves: Shelf[] = [];
  const push = (id: ShelfId, items: RankedDish[]) => {
    if (items.length > 0) shelves.push({ id, items });
  };

  // 4 — shelves, in display order
  push(
    'featured',
    fill(
      ranked,
      used,
      SHELF_SIZE.featured,
      MAX_PER_CUISINE.featured,
      (s) => s.dish.featured === true,
      () => ({
        code: 'featured',
      }),
    ),
  );

  const knowsTaste = model !== null || (profile?.lovedCuisines.length ?? 0) > 0;
  if (knowsTaste) {
    push(
      'for_you',
      fill(
        ranked,
        used,
        SHELF_SIZE.for_you,
        MAX_PER_CUISINE.for_you,
        (s) => s.taste > 0 || s.loved,
        (s) =>
          s.taste > 0
            ? { code: 'taste', cuisineSlug: s.dish.cuisineSlug }
            : { code: 'loved_cuisine', cuisineSlug: s.dish.cuisineSlug },
      ),
    );
  }

  push(
    'quick',
    fill(
      ranked,
      used,
      SHELF_SIZE.quick,
      MAX_PER_CUISINE.quick,
      (s) => s.dish.totalMinutes <= QUICK_MINUTES,
      () => ({
        code: 'quick',
      }),
    ),
  );

  // Popular where you are: ordered by local popularity, not personal score.
  const byLocal = [...ranked].sort(
    (a, b) =>
      popularityFor(b.dish, country) - popularityFor(a.dish, country) ||
      a.dish.slug.localeCompare(b.dish.slug),
  );
  push(
    'near_you',
    fill(
      byLocal,
      used,
      SHELF_SIZE.near_you,
      MAX_PER_CUISINE.near_you,
      () => true,
      () => (country ? { code: 'popular_near_you', country } : { code: 'popular' }),
    ),
  );

  // Something new: one dish per cuisine the user has shown no interest in yet.
  const familiar = new Set([...(profile?.lovedCuisines ?? []), ...(model?.topCuisines ?? [])]);
  push(
    'explore',
    fill(
      ranked,
      used,
      SHELF_SIZE.explore,
      MAX_PER_CUISINE.explore,
      (s) => !familiar.has(s.dish.cuisineSlug),
      (s) => ({
        code: 'new_cuisine',
        cuisineSlug: s.dish.cuisineSlug,
      }),
    ),
  );

  return {
    shelves,
    safety: { checked: input.dishes.length, excluded: input.dishes.length - safe.length, byKind },
  };
}
