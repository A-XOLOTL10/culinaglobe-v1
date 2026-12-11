import { z } from 'zod';
import { MAX_SLUG_LENGTH, SLUG_PATTERN } from '@/lib/security/slug';

/**
 * The activity heartbeat: what the browser sends to POST /api/activity.
 *
 * One schema, three uses — the browser builds it, the API route validates it,
 * and the OpenAPI document (Swagger) describes it. Keep it in step with the
 * `event_type` check constraint, last redefined in
 * supabase/migrations/20261210000000_app_usage.sql.
 *
 * Deliberately absent: anything about health, allergies or diet. That stays
 * on the device.
 */

export const ACTIVITY_EVENT_TYPES = [
  'page_view',
  'dish_view',
  'dish_save',
  'dish_unsave',
  'video_play',
  'video_progress',
  'video_complete',
  'search',
  'resume_shown',
  'resume_accepted',
  'resume_dismissed',
  'ad_impression',
  'ad_click',
  'ad_dismiss',
  // The installed app (PWA): installed from this browser / opened from the home screen.
  'app_installed',
  'app_opened',
] as const;

export type ActivityEventType = (typeof ACTIVITY_EVENT_TYPES)[number];

/** Seconds of activity one heartbeat may report. The database clamps it again. */
export const MAX_BEAT_SECONDS = 300;
export const MAX_EVENTS_PER_BEAT = 50;
/** Heartbeat interval in the browser. */
export const BEAT_INTERVAL_MS = 30_000;
/** No input for this long and the visitor no longer counts as active. */
export const IDLE_AFTER_MS = 60_000;

const DetailValue = z.union([z.string().max(200), z.number().finite(), z.boolean()]);

export const ActivityEventSchema = z
  .object({
    type: z.enum(ACTIVITY_EVENT_TYPES),
    path: z
      .string()
      .max(300)
      .regex(/^\/[^\s]*$/, 'must be a site path starting with /')
      .optional(),
    dishSlug: z.string().max(MAX_SLUG_LENGTH).regex(SLUG_PATTERN).optional(),
    /** Small flat key → value map, e.g. { seconds: 132, duration: 600 }. */
    detail: z
      .record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/), DetailValue)
      .refine((d) => Object.keys(d).length <= 8, 'at most 8 detail fields')
      .optional(),
    at: z.iso.datetime({ offset: true }).optional(),
  })
  .strict();

export type ActivityEvent = z.infer<typeof ActivityEventSchema>;

export const HeartbeatSchema = z
  .object({
    activeSeconds: z.number().int().min(0).max(MAX_BEAT_SECONDS),
    events: z.array(ActivityEventSchema).max(MAX_EVENTS_PER_BEAT),
    /** The page the visit started on; only read for a new session. */
    entryPath: z.string().max(300).regex(/^\//).optional(),
  })
  .strict();

export type Heartbeat = z.infer<typeof HeartbeatSchema>;

/** Largest request body the route accepts, in bytes. */
export const MAX_HEARTBEAT_BYTES = 16 * 1024;

/** Remove query strings and fragments: they can hold search text or tokens. */
export function cleanPath(pathname: string): string {
  const path = pathname.split(/[?#]/, 1)[0] ?? '/';
  return (path.startsWith('/') ? path : `/${path}`).slice(0, 300);
}
