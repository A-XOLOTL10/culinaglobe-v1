import { z } from 'zod';
import { MAX_SLUG_LENGTH, SLUG_PATTERN } from '@/lib/security/slug';

/**
 * "Continue where you left off".
 *
 * Each dish someone spends time on leaves a small resume point: how far down
 * the page they read, which step they were on, and how far into the video
 * they got. Points live on the device only (IndexedDB), compressed, newest
 * first, capped at MAX_POINTS.
 *
 * `pickSuggestion` decides whether one is worth offering, and which. Interest
 * is measured by how often someone came back to a dish and how long they
 * spent on it — not by anything sent to a server.
 */

export const MAX_POINTS = 20;
/** Too fresh to suggest: they probably just navigated away on purpose. */
export const MIN_AGE_MS = 2 * 60_000;
/** Too old to suggest: nobody wants to resume a recipe from last month. */
export const MAX_AGE_MS = 14 * 86_400_000;

export const ResumePointSchema = z.object({
  slug: z.string().max(MAX_SLUG_LENGTH).regex(SLUG_PATTERN),
  title: z.string().min(1).max(160),
  imageUrl: z.string().max(500).optional(),
  cuisineKey: z.string().max(60),
  /** 0 = top of the page, 1 = the end. */
  scroll: z.number().min(0).max(1),
  /** The method step last on screen (1-based). */
  step: z.number().int().min(1).max(200).optional(),
  stepCount: z.number().int().min(1).max(200).optional(),
  videoSeconds: z.number().min(0).max(86_400).optional(),
  videoDuration: z.number().min(0).max(86_400).optional(),
  /** Seconds spent on this dish in total, across visits. */
  secondsSpent: z.number().min(0).max(1_000_000),
  visits: z.number().int().min(1).max(100_000),
  updatedAt: z.number().int().min(0),
});

export type ResumePoint = z.infer<typeof ResumePointSchema>;

export const ResumeStateSchema = z.object({
  version: z.literal(1),
  points: z.array(ResumePointSchema).max(MAX_POINTS),
  /** Slugs the user said "no thanks" to, and when. */
  dismissed: z.record(z.string(), z.number()).default({}),
});

export type ResumeState = z.infer<typeof ResumeStateSchema>;

export function emptyResumeState(): ResumeState {
  return { version: 1, points: [], dismissed: {} };
}

/** Merge an update for one dish in; newest first; oldest dropped past the cap. */
export function upsertPoint(
  state: ResumeState,
  update: Omit<ResumePoint, 'visits' | 'secondsSpent'> & {
    addSeconds?: number;
    newVisit?: boolean;
  },
): ResumeState {
  const existing = state.points.find((p) => p.slug === update.slug);
  const { addSeconds = 0, newVisit = false, ...fields } = update;
  const merged: ResumePoint = {
    ...existing,
    ...fields,
    secondsSpent: Math.min(1_000_000, (existing?.secondsSpent ?? 0) + Math.max(0, addSeconds)),
    visits: (existing?.visits ?? 0) + (newVisit || !existing ? 1 : 0),
  };
  const rest = state.points.filter((p) => p.slug !== update.slug);
  const dismissed = { ...state.dismissed };
  // Coming back to a dish on purpose cancels an earlier "no thanks".
  if (newVisit) delete dismissed[update.slug];
  return { ...state, points: [merged, ...rest].slice(0, MAX_POINTS), dismissed };
}

export function dismiss(state: ResumeState, slug: string, now: number): ResumeState {
  return { ...state, dismissed: { ...state.dismissed, [slug]: now } };
}

export function forget(state: ResumeState, slug: string): ResumeState {
  return { ...state, points: state.points.filter((p) => p.slug !== slug) };
}

/** True when the person stopped part-way, so there is something to resume. */
export function isUnfinished(p: ResumePoint): boolean {
  const video =
    p.videoSeconds !== undefined &&
    p.videoDuration !== undefined &&
    p.videoDuration > 0 &&
    p.videoSeconds >= 15 &&
    p.videoSeconds < p.videoDuration - 30;
  const steps = p.step !== undefined && p.stepCount !== undefined && p.step < p.stepCount;
  const reading = p.scroll >= 0.1 && p.scroll < 0.9;
  return video || steps || reading;
}

export interface Suggestion {
  point: ResumePoint;
  kind: 'video' | 'step' | 'reading';
}

/**
 * The single dish to offer, or null. Ranked by interest (time spent, return
 * visits) and recency, among dishes left part-way within the last two weeks
 * that the user has not dismissed and is not looking at right now.
 */
export function pickSuggestion(
  state: ResumeState,
  opts: { now: number; currentSlug?: string },
): Suggestion | null {
  let best: { point: ResumePoint; score: number } | null = null;
  for (const p of state.points) {
    const age = opts.now - p.updatedAt;
    if (age < MIN_AGE_MS || age > MAX_AGE_MS) continue;
    if (p.slug === opts.currentSlug) continue;
    if (state.dismissed[p.slug] !== undefined && state.dismissed[p.slug]! >= p.updatedAt) continue;
    if (!isUnfinished(p)) continue;

    const interest = Math.log1p(p.secondsSpent / 60) + 0.5 * Math.log1p(p.visits);
    const recency = 1 - age / MAX_AGE_MS; // 1 = just now, 0 = two weeks ago
    const score = interest + 2 * recency;
    if (!best || score > best.score) best = { point: p, score };
  }
  if (!best) return null;
  const p = best.point;
  const kind: Suggestion['kind'] =
    p.videoSeconds !== undefined && p.videoSeconds >= 15
      ? 'video'
      : p.step !== undefined
        ? 'step'
        : 'reading';
  return { point: p, kind };
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

// ── Compact storage ─────────────────────────────────────────────────────────

/**
 * Gzip the state with the browser's built-in CompressionStream (no library).
 * Twenty points is a few KB of JSON; compressed it is well under one. Falls
 * back to plain JSON text where CompressionStream does not exist (old
 * browsers, some test environments).
 */
export async function encodeState(state: ResumeState): Promise<Uint8Array | string> {
  const json = JSON.stringify(state);
  const body = typeof CompressionStream === 'undefined' ? null : new Response(json).body;
  if (!body) return json;
  const stream = body.pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Anything unreadable becomes an empty state — never an exception. */
export async function decodeState(stored: unknown): Promise<ResumeState> {
  try {
    let json: string;
    if (typeof stored === 'string') json = stored;
    else if (stored instanceof Uint8Array && typeof DecompressionStream !== 'undefined') {
      const body = new Response(stored as BodyInit).body;
      if (!body) return emptyResumeState();
      json = await new Response(body.pipeThrough(new DecompressionStream('gzip'))).text();
    } else return emptyResumeState();
    const parsed = ResumeStateSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : emptyResumeState();
  } catch {
    return emptyResumeState();
  }
}
