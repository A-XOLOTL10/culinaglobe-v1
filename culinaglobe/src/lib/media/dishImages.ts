/**
 * Dish images: one consistent house style, one size, one naming rule.
 *
 * Every image is stored as /images/dishes/<slug>.webp at MASTER_WIDTH ×
 * MASTER_HEIGHT (4:3, the shape of recipe cards). The 16:9 hero and square
 * thumbnails are crops of it, which is why the prompt keeps the whole dish
 * in the middle with empty space around it. Next.js serves smaller copies
 * to phones automatically.
 */

export const MASTER_WIDTH = 1600;
export const MASTER_HEIGHT = 1200;
export const DISH_IMAGE_DIR = '/images/dishes';

/** Shared by every prompt, so 100 images look like one photo shoot. */
export const HOUSE_STYLE =
  'Photorealistic professional food photograph. Camera at a 45-degree angle. ' +
  'The whole dish is fully visible and centred, filling about 60% of the frame, ' +
  'with empty margin on every side (the image will be cropped to 4:3, 16:9 and square). ' +
  'Soft natural window light from the left, gentle shadows, warm true-to-life colours, ' +
  'shallow depth of field. Dark charcoal stone table, simple matte ceramic or the ' +
  'traditional serving vessel for the dish. Appetising, freshly cooked, realistic portions. ' +
  'No text, no letters, no labels, no logos, no watermark, no hands, no people, ' +
  'no cutlery clutter, no props that hide the food. Landscape orientation.';

export interface PromptDish {
  name: string;
  /** Display name of the cuisine, e.g. "Nigerian". */
  cuisineName: string;
  visual: string;
}

/** The full prompt for one dish, ready to paste into an image generator. */
export function dishImagePrompt(dish: PromptDish): string {
  return `${dish.name}, a ${dish.cuisineName} dish: ${dish.visual}. ${HOUSE_STYLE}`;
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp'] as const;

export const MEALDB_CREDIT = 'Photo: TheMealDB';

export interface InboxName {
  slug: string;
  /** True for AI images; false for real photos (`.photo`) and TheMealDB photos (`.mealdb`). */
  illustration: boolean;
  /** Credit to show with the image, when its source requires one. */
  credit?: string;
}

/**
 * Reads a dropped file name: "jollof-rice.png" → { slug: 'jollof-rice' }.
 *   <slug>.png          an AI illustration (labelled as such)
 *   <slug>.photo.jpg    a real photograph
 *   <slug>.mealdb.jpg   a TheMealDB photo (credited, as their terms require)
 * Forgiving about case, spaces and a "(1)" that browsers add to repeat
 * downloads; strict about the result being a real slug.
 */
export function parseInboxName(fileName: string): InboxName | null {
  // A plain file name only — never a path.
  if (/[\\/]/.test(fileName)) return null;
  const lower = fileName.toLowerCase().trim();
  const ext = lower.split('.').pop() ?? '';
  if (!(EXTENSIONS as readonly string[]).includes(ext)) return null;
  let base = lower.slice(0, -(ext.length + 1));
  const kind = base.endsWith('.photo') ? 'photo' : base.endsWith('.mealdb') ? 'mealdb' : 'ai';
  if (kind !== 'ai') base = base.slice(0, base.lastIndexOf('.'));
  // "Nigerian Beef Suya (Platter) (1)" → "nigerian-beef-suya-platter"
  base = base
    .replace(/\s*\(\d+\)$/, '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!SLUG.test(base)) return null;
  return {
    slug: base,
    illustration: kind === 'ai',
    ...(kind === 'mealdb' ? { credit: MEALDB_CREDIT } : {}),
  };
}

export interface MatchableDish {
  slug: string;
  name: string;
  /** Words that only say which kitchen it is, e.g. ['nigerian'] or ['ghanaian']. */
  kitchenWords: readonly string[];
}

export type DishMatch =
  | { kind: 'exact'; slug: string }
  | { kind: 'guessed'; slug: string }
  | { kind: 'ambiguous'; slugs: string[] }
  | { kind: 'none' };

// Words image generators add that say nothing about which dish it is.
const FILLER = new Set([
  'a', 'an', 'and', 'the', 'with', 'on', 'in', 'of', 'served', 'serving', 'platter',
  'plate', 'bowl', 'dish', 'style', 'traditional', 'authentic', 'fresh', 'homemade',
  'image', 'photo', 'picture', 'food', 'meal', 'delicious', 'side', 'top', 'view',
]); // prettier-ignore

function stem(word: string): string {
  if (word === 'ghana' || word === 'ghanaian') return 'ghana';
  if (word === 'nigeria' || word === 'nigerian') return 'nigeria';
  return word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;
}

function words(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w && !FILLER.has(w))
      .map(stem),
  );
}

/**
 * Works out which dish a dropped image is, from its file name.
 *
 * An exact slug ("egusi-soup") wins. Otherwise the name is compared word by
 * word with each dish's slug and name, so "Nigerian Egusi Soup and Pounded
 * Yam" → egusi-soup. A guess must cover at least half of the dish's own words
 * and clearly beat the runner-up; if two dishes are close, nothing is chosen
 * (the person renames that file), so an image is never put on the wrong dish.
 */
export function matchDishSlug(baseSlug: string, dishes: readonly MatchableDish[]): DishMatch {
  if (dishes.some((d) => d.slug === baseSlug)) return { kind: 'exact', slug: baseSlug };
  const fileWords = words(baseSlug);
  const allKitchens = new Set(dishes.flatMap((d) => d.kitchenWords.flatMap((w) => [...words(w)])));
  const namesAKitchen = [...fileWords].some((w) => allKitchens.has(w));
  const scored: Array<{ slug: string; score: number }> = [];
  for (const dish of dishes) {
    const kitchen = new Set(dish.kitchenWords.flatMap((w) => [...words(w)]));
    let best = 0;
    // Score against the slug and the display name separately; keep the better.
    for (const source of [dish.slug, dish.name]) {
      const own = [...words(source)].filter((w) => !kitchen.has(w));
      if (own.length === 0) continue;
      const hits = own.filter((w) => fileWords.has(w)).length;
      if (hits === 0 || hits / own.length < 0.5) continue;
      best = Math.max(best, hits + hits / own.length);
    }
    if (best === 0) continue;
    // Naming the kitchen breaks ties (Ghana Jollof vs Party Jollof); naming a
    // different kitchen counts against the dish ("Ghanaian … Chicken" is not
    // Tandoori Chicken).
    if ([...kitchen].some((w) => fileWords.has(w))) best += 0.5;
    else if (namesAKitchen) best -= 1;
    if (best <= 0) continue;
    scored.push({ slug: dish.slug, score: best });
  }
  if (scored.length === 0) return { kind: 'none' };
  scored.sort((a, b) => b.score - a.score);
  const [first, second] = scored;
  if (second && first!.score - second.score < 0.5) {
    return {
      kind: 'ambiguous',
      slugs: scored.filter((s) => first!.score - s.score < 0.5).map((s) => s.slug),
    };
  }
  return { kind: 'guessed', slug: first!.slug };
}

/**
 * The output size: 4:3, at most MASTER_WIDTH × MASTER_HEIGHT, and never
 * larger than the source (enlarging only makes a photo blurry).
 */
export function outputSize(width: number, height: number): { width: number; height: number } {
  const w = Math.max(1, Math.min(MASTER_WIDTH, width, Math.floor((height * 4) / 3)));
  return { width: w, height: Math.round((w * 3) / 4) };
}

/** The small caption shown on a dish image, if any. */
export function imageCaption(entry: {
  illustration: boolean;
  credit?: string;
}): string | undefined {
  return entry.credit ?? (entry.illustration ? 'AI illustration' : undefined);
}

export function dishImagePath(slug: string): string {
  return `${DISH_IMAGE_DIR}/${slug}.webp`;
}
