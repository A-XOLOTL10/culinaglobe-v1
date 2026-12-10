import { describe, expect, it } from 'vitest';
import { CUISINES } from '../cuisines';
import { ALL_RECIPE_SEEDS } from '../recipes';
import { SEED_DISHES } from '../seed-dishes';
import { DISH_IMAGES } from '../dish-images';
import { SLUG_PATTERN } from '@/lib/security/slug';
import {
  MEALDB_CREDIT,
  dishImagePrompt,
  imageCaption,
  matchDishSlug,
  outputSize,
  parseInboxName,
} from '@/lib/media/dishImages';
import { MEALDB_MATCHES } from '../mealdb-matches';
import { MEALDB_VIDEOS } from '../mealdb-videos';

describe('seed dish list', () => {
  it('has unique, valid slugs (they become file names and URLs)', () => {
    const slugs = SEED_DISHES.map((d) => d.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(SLUG_PATTERN);
  });

  it('uses only kitchens that exist', () => {
    const kitchens = new Set(CUISINES.map((c) => c.slug));
    for (const d of SEED_DISHES) expect(kitchens.has(d.kitchen)).toBe(true);
  });

  it('includes every recipe already written, under the same slug', () => {
    const seed = new Set(SEED_DISHES.map((d) => d.slug));
    for (const r of ALL_RECIPE_SEEDS) expect(seed.has(r.slug), r.slug).toBe(true);
  });

  it('every image in the manifest belongs to a seed dish', () => {
    const seed = new Set(SEED_DISHES.map((d) => d.slug));
    for (const slug of Object.keys(DISH_IMAGES)) expect(seed.has(slug)).toBe(true);
  });
});

describe('image prompts and file names', () => {
  it('builds a prompt with the dish, its look and the house style', () => {
    const p = dishImagePrompt({
      name: 'Egusi Soup',
      cuisineName: 'Nigerian',
      visual: 'golden soup',
    });
    expect(p).toMatch(/^Egusi Soup, a Nigerian dish: golden soup\./);
    expect(p).toContain('No text');
  });

  it.each([
    ['egusi-soup.png', 'egusi-soup', true],
    ['Egusi-Soup.PNG', 'egusi-soup', true],
    ['egusi soup (1).png', 'egusi-soup', true],
    ['egusi_soup.webp', 'egusi-soup', true],
    ['egusi-soup.photo.jpg', 'egusi-soup', false],
  ])('reads "%s"', (file, slug, illustration) => {
    expect(parseInboxName(file)).toEqual({ slug, illustration });
  });

  it.each(['egusi-soup.gif', 'notes.txt', '../../etc.png', '..\\etc.png', '.png'])(
    'refuses "%s"',
    (file) => {
      expect(parseInboxName(file)).toBeNull();
    },
  );

  it('reads ChatGPT-style names into a slug-shaped name', () => {
    expect(parseInboxName('Nigerian Beef Suya Platter.png')).toEqual({
      slug: 'nigerian-beef-suya-platter',
      illustration: true,
    });
    expect(parseInboxName('Crème Brûlée, Classic!.jpg')?.slug).toBe('creme-brulee-classic');
  });
});

describe('matching a dropped image to its dish', () => {
  const dishes = SEED_DISHES.map((d) => ({
    slug: d.slug,
    name: d.name,
    kitchenWords: [d.kitchen, CUISINES.find((c) => c.slug === d.kitchen)?.name ?? d.kitchen],
  }));
  const match = (file: string) => matchDishSlug(parseInboxName(file)!.slug, dishes);

  it('takes an exact slug as is', () => {
    expect(match('egusi-soup.png')).toEqual({ kind: 'exact', slug: 'egusi-soup' });
  });

  // The real names ChatGPT gave the first batch of images.
  it.each([
    ['Nigerian Beef Suya Platter.png', 'beef-suya-skewers'],
    ['Nigerian Efo Riro Stew Bowl.png', 'efo-riro'],
    ['Nigerian Egusi Soup and Pounded Yam.png', 'egusi-soup'],
    ['Nigerian Moi Moi with Egg on Banana Leaf.png', 'moi-moi'],
    ['Ghanaian Jollof with Chicken and Plantains.png', 'ghana-jollof-rice'],
    ['Nigerian Party Jollof Rice.png', 'smoky-party-jollof-rice'],
    ['Pad Thai with Prawns.jpg', 'pad-thai'],
  ])('recognises "%s"', (file, slug) => {
    expect(match(file)).toEqual({ kind: 'guessed', slug });
  });

  it('refuses to guess between close dishes', () => {
    expect(match('Jollof Rice.png').kind).toBe('ambiguous');
  });

  it('says so when nothing matches', () => {
    expect(match('IMG_2024.png')).toEqual({ kind: 'none' });
  });

  it('credits TheMealDB photos, as its terms require', () => {
    expect(parseInboxName('pad-thai.mealdb.jpg')).toEqual({
      slug: 'pad-thai',
      illustration: false,
      credit: MEALDB_CREDIT,
    });
    expect(imageCaption({ illustration: false, credit: MEALDB_CREDIT })).toBe('Photo: TheMealDB');
    expect(imageCaption({ illustration: true })).toBe('AI illustration');
    expect(imageCaption({ illustration: false })).toBeUndefined();
  });

  it('never enlarges a photo (no blur), always 4:3', () => {
    expect(outputSize(700, 700)).toEqual({ width: 700, height: 525 });
    expect(outputSize(1536, 1024)).toEqual({ width: 1365, height: 1024 });
    expect(outputSize(4000, 3000)).toEqual({ width: 1600, height: 1200 });
  });
});

describe('TheMealDB matches', () => {
  it('point at real seed dishes, once each', () => {
    const seed = new Set(SEED_DISHES.map((d) => d.slug));
    const slugs = MEALDB_MATCHES.map((m) => m.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(seed.has(s), s).toBe(true);
  });

  it('every recorded video belongs to a matched dish and is a YouTube link', () => {
    const matched = new Set(MEALDB_MATCHES.map((m) => m.slug));
    for (const [slug, v] of Object.entries(MEALDB_VIDEOS)) {
      expect(matched.has(slug)).toBe(true);
      expect(v.url).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/);
    }
  });
});
