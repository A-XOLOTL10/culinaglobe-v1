import { z } from 'zod';
import { parseChapters, parseIsoDuration, type Chapter } from './chapters';

/**
 * Finding a tutorial video for a dish, from YouTube Data API v3 responses.
 *
 *   1. search.list   — 100 quota units: up to 25 candidate video ids.
 *   2. videos.list   — 1 unit per 50 ids: duration, captions, embeddability,
 *                      region blocks, views, likes, full description.
 *   3. scoreVideo    — throw out the unusable, rank the rest.
 *
 * Only the fields we use are validated; YouTube adds fields freely.
 */

const Thumb = z.object({ url: z.string().url() }).partial();

export const SearchResponseSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.object({
          videoId: z
            .string()
            .regex(/^[A-Za-z0-9_-]{11}$/)
            .optional(),
        }),
      }),
    )
    .default([]),
});

export const VideoItemSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  snippet: z.object({
    title: z.string(),
    description: z.string().default(''),
    channelId: z.string(),
    channelTitle: z.string(),
    publishedAt: z.string(),
    liveBroadcastContent: z.string().optional(),
    defaultAudioLanguage: z.string().optional(),
    defaultLanguage: z.string().optional(),
    thumbnails: z.object({ high: Thumb.optional(), medium: Thumb.optional() }).partial().optional(),
  }),
  contentDetails: z.object({
    duration: z.string(),
    caption: z.enum(['true', 'false']).optional(),
    regionRestriction: z
      .object({ allowed: z.array(z.string()).optional(), blocked: z.array(z.string()).optional() })
      .optional(),
  }),
  status: z.object({
    embeddable: z.boolean().optional(),
    privacyStatus: z.string().optional(),
    madeForKids: z.boolean().optional(),
  }),
  statistics: z
    .object({ viewCount: z.string().optional(), likeCount: z.string().optional() })
    .default({}),
});

export const VideosResponseSchema = z.object({ items: z.array(VideoItemSchema).default([]) });

export type VideoItem = z.infer<typeof VideoItemSchema>;

export interface DishForSearch {
  slug: string;
  title: string;
  /** e.g. "Nigerian" */
  cuisineName: string;
  /** Other names the dish is known by, local and international. */
  otherNames?: string[];
}

/** The search phrase: "Jollof Rice Nigerian recipe". */
export function searchQueryFor(dish: DishForSearch): string {
  const name = dish.title.toLowerCase().includes(dish.cuisineName.toLowerCase())
    ? dish.title
    : `${dish.title} ${dish.cuisineName}`;
  return `${name} recipe`;
}

export interface Candidate {
  youtubeId: string;
  title: string;
  channelId: string;
  channelTitle: string;
  durationSeconds: number;
  viewCount: number | null;
  likeCount: number | null;
  hasCaptions: boolean;
  audioLanguage: string | null;
  chapters: Chapter[];
  blockedCountries: string[];
  allowedCountries: string[] | null;
  thumbnailUrl: string | null;
  publishedAt: string;
}

export type Scored =
  | { ok: true; candidate: Candidate; score: number; reasons: string[] }
  | { ok: false; youtubeId: string; rejected: string };

const MIN_SECONDS = 90; // shorter is a Short or a teaser, not a tutorial
const MAX_SECONDS = 60 * 60;
const TUTORIAL_WORDS = /\b(recipe|how to (make|cook)|cook(ing)?|tutorial|step by step|homemade)\b/i;
const AVOID_WORDS = /\b(mukbang|asmr|reaction|challenge|prank|eating show|taste test|vs\.?)\b/i;

function normalise(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ');
}

// Words that describe a dish but do not identify it. "Beef Suya Skewers with
// Yaji" is identified by "suya"; a video called "Suya Recipe" is the right one.
const GENERIC_WORDS = new Set(
  (
    'with and the for rice soup stew sauce chicken beef goat meat fish fried grilled roasted ' +
    'baked steamed party smoky classic spicy sweet crispy easy quick best authentic traditional ' +
    'homemade style recipe skewers pepper curry bread cake pasta spaghetti noodles yaji'
  ).split(' '),
);

/**
 * True when the title names the dish: every identifying word of one of its
 * names appears ("jollof" for Party Jollof Rice, "suya" for Beef Suya). A
 * name made only of generic words ("Fried Rice") must appear in full.
 */
export function mentionsDish(title: string, dish: DishForSearch): boolean {
  const t = ` ${normalise(title)} `;
  const has = (w: string) => t.includes(` ${w}`);
  return [dish.title, ...(dish.otherNames ?? [])].some((name) => {
    const all = normalise(name)
      .split(' ')
      .filter((w) => w.length > 2);
    if (all.length === 0) return false;
    const identifying = all.filter((w) => !GENERIC_WORDS.has(w));
    return (identifying.length > 0 ? identifying : all).every(has);
  });
}

export function toCandidate(item: VideoItem): Candidate | null {
  const duration = parseIsoDuration(item.contentDetails.duration);
  if (duration === null) return null;
  const n = (v?: string) => (v !== undefined && /^\d+$/.test(v) ? Number(v) : null);
  return {
    youtubeId: item.id,
    title: item.snippet.title.slice(0, 200),
    channelId: item.snippet.channelId,
    channelTitle: item.snippet.channelTitle.slice(0, 120),
    durationSeconds: duration,
    viewCount: n(item.statistics.viewCount),
    likeCount: n(item.statistics.likeCount),
    hasCaptions: item.contentDetails.caption === 'true',
    audioLanguage: item.snippet.defaultAudioLanguage ?? item.snippet.defaultLanguage ?? null,
    chapters: parseChapters(item.snippet.description, duration),
    blockedCountries: item.contentDetails.regionRestriction?.blocked ?? [],
    allowedCountries: item.contentDetails.regionRestriction?.allowed ?? null,
    thumbnailUrl:
      item.snippet.thumbnails?.high?.url ?? item.snippet.thumbnails?.medium?.url ?? null,
    publishedAt: item.snippet.publishedAt,
  };
}

/**
 * Reject what cannot or should not be used; score the rest. Scores only
 * order candidates for a human to approve — nothing goes live unreviewed.
 */
export function scoreVideo(
  item: VideoItem,
  dish: DishForSearch,
  opts: { launchCountries?: readonly string[]; now?: Date } = {},
): Scored {
  const reject = (rejected: string): Scored => ({ ok: false, youtubeId: item.id, rejected });

  if (item.status.embeddable === false) return reject('owner does not allow embedding');
  if (item.status.privacyStatus && item.status.privacyStatus !== 'public')
    return reject('not public');
  if (item.snippet.liveBroadcastContent && item.snippet.liveBroadcastContent !== 'none') {
    return reject('live or upcoming stream');
  }
  const c = toCandidate(item);
  if (!c) return reject('unreadable duration');
  if (c.durationSeconds < MIN_SECONDS) return reject('too short to be a tutorial');
  if (c.durationSeconds > MAX_SECONDS) return reject('longer than an hour');
  if (!mentionsDish(c.title, dish)) return reject('title does not name the dish');
  if (AVOID_WORDS.test(c.title)) return reject('not a cooking tutorial');

  const launch = opts.launchCountries ?? [];
  const blockedEverywhere =
    launch.length > 0 &&
    launch.every(
      (cc) =>
        c.blockedCountries.includes(cc) ||
        (c.allowedCountries !== null && !c.allowedCountries.includes(cc)),
    );
  if (blockedEverywhere) return reject('blocked in every launch country');

  const reasons: string[] = [];
  let score = 0;

  if (TUTORIAL_WORDS.test(c.title)) {
    score += 2;
    reasons.push('titled as a recipe');
  }
  if (c.viewCount !== null) {
    score += Math.min(3, Math.log10(Math.max(1, c.viewCount)) / 2); // 1M views ≈ +3
    reasons.push(`${c.viewCount.toLocaleString('en')} views`);
  }
  if (c.viewCount && c.likeCount !== null) {
    const ratio = c.likeCount / c.viewCount;
    score += Math.min(1.5, ratio * 50); // 3 % likes ≈ +1.5
  }
  if (c.hasCaptions) {
    score += 1;
    reasons.push('has captions');
  }
  if (c.chapters.length > 0) {
    score += 1;
    reasons.push(`${c.chapters.length} chapters`);
  }
  if (c.durationSeconds >= 240 && c.durationSeconds <= 25 * 60) {
    score += 1;
    reasons.push('tutorial length');
  }
  if (item.status.madeForKids) score -= 0.5; // comments and some player features are off
  if (c.blockedCountries.length > 0 || c.allowedCountries !== null) {
    score -= 0.5;
    reasons.push('region-restricted somewhere');
  }

  return { ok: true, candidate: c, score: Math.round(score * 100) / 100, reasons };
}
