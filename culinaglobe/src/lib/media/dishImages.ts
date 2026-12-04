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

export interface InboxName {
  slug: string;
  /** `<slug>.photo.jpg` marks a real photograph; anything else is an AI illustration. */
  illustration: boolean;
}

/**
 * Reads a dropped file name: "jollof-rice.png" → { slug: 'jollof-rice' }.
 * Forgiving about case, spaces and a "(1)" that browsers add to repeat
 * downloads; strict about the result being a real slug.
 */
export function parseInboxName(fileName: string): InboxName | null {
  const lower = fileName.toLowerCase().trim();
  const ext = lower.split('.').pop() ?? '';
  if (!(EXTENSIONS as readonly string[]).includes(ext)) return null;
  let base = lower.slice(0, -(ext.length + 1));
  const photo = base.endsWith('.photo');
  if (photo) base = base.slice(0, -'.photo'.length);
  base = base
    .replace(/\s*\(\d+\)$/, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-');
  return SLUG.test(base) ? { slug: base, illustration: !photo } : null;
}

export function dishImagePath(slug: string): string {
  return `${DISH_IMAGE_DIR}/${slug}.webp`;
}
