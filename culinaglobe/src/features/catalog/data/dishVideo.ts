import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { authConfigured, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/features/auth/config';

/**
 * The tutorial video for a dish: the approved row in `dish_videos` (primary
 * first, then highest score). Read with the public key and no cookies, so
 * recipe pages stay static and are simply refreshed hourly (ISR).
 *
 * Returns null — and the page falls back to the recipe's own video, or
 * "Video coming soon" — when nothing is approved, Supabase is not set up, or
 * the table does not exist yet.
 */

const ChapterSchema = z.object({ start: z.number().min(0), title: z.string().max(100) });

const RowSchema = z.object({
  youtube_id: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  title: z.string(),
  channel_id: z.string(),
  channel_title: z.string(),
  duration_seconds: z.number(),
  has_captions: z.boolean(),
  audio_language: z.string().nullable(),
  chapters: z.array(ChapterSchema).catch([]),
});

export interface DishVideo {
  youtubeId: string;
  title: string;
  channelId: string;
  channelTitle: string;
  durationSeconds: number;
  hasCaptions: boolean;
  audioLanguage: string | null;
  chapters: { start: number; title: string }[];
}

export async function getDishVideo(dishSlug: string): Promise<DishVideo | null> {
  if (!authConfigured) return null;
  const db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db
    .from('dish_videos')
    .select(
      'youtube_id, title, channel_id, channel_title, duration_seconds, has_captions, audio_language, chapters',
    )
    .eq('dish_slug', dishSlug)
    .eq('status', 'approved')
    .order('is_primary', { ascending: false })
    .order('score', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    // PGRST205 = table not found (migration not run yet): quietly no video.
    if (error.code !== 'PGRST205')
      console.error('[videos] lookup failed', error.code, error.message);
    return null;
  }
  const row = RowSchema.safeParse(data);
  if (!row.success) return null;
  const r = row.data;
  return {
    youtubeId: r.youtube_id,
    title: r.title,
    channelId: r.channel_id,
    channelTitle: r.channel_title,
    durationSeconds: r.duration_seconds,
    hasCaptions: r.has_captions,
    audioLanguage: r.audio_language,
    chapters: r.chapters,
  };
}
