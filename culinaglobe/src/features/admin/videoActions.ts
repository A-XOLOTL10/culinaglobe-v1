'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from './requireAdmin';

/**
 * Staff actions on tutorial videos. Each one re-checks requireAdmin(): a
 * Server Action is a public endpoint and can be called without the page.
 * Inputs are validated; the row's dish is read from the database, never
 * taken from the browser.
 */

export type ReviewResult = { ok: true } | { ok: false; message: string };

const Input = z.object({
  id: z.uuid(),
  decision: z.enum(['approve', 'reject', 'undo', 'primary']),
  note: z.string().trim().max(500).optional(),
});

export async function reviewVideo(input: {
  id: string;
  decision: 'approve' | 'reject' | 'undo' | 'primary';
  note?: string;
}): Promise<ReviewResult> {
  const parsed = Input.safeParse(input);
  if (!parsed.success) return { ok: false, message: 'Invalid request.' };
  const admin = await requireAdmin();
  if (!admin) return { ok: false, message: 'Not allowed.' };
  const { db } = admin;
  const { id, decision, note } = parsed.data;

  const { data: row, error: readError } = await db
    .from('dish_videos')
    .select('dish_slug, status')
    .eq('id', id)
    .maybeSingle();
  if (readError || !row) return { ok: false, message: 'Video not found.' };
  const slug = row.dish_slug as string;

  if (decision === 'primary') {
    // One primary per dish (a unique index enforces it): clear, then set.
    // Making a video primary also approves it.
    const clear = await db
      .from('dish_videos')
      .update({ is_primary: false })
      .eq('dish_slug', slug)
      .eq('is_primary', true);
    if (clear.error) return { ok: false, message: 'Could not update. Try again.' };
    const set = await db
      .from('dish_videos')
      .update({ is_primary: true, status: 'approved' })
      .eq('id', id);
    if (set.error) return { ok: false, message: 'Could not update. Try again.' };
  } else {
    const status =
      decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : 'candidate';
    const { error } = await db
      .from('dish_videos')
      .update({
        status,
        ...(status !== 'approved' ? { is_primary: false } : {}),
        ...(note !== undefined ? { review_note: note || null } : {}),
      })
      .eq('id', id);
    if (error) return { ok: false, message: 'Could not update. Try again.' };
  }

  // Show the change on the recipe page now, not at the next hourly refresh.
  revalidatePath(`/recipes/${slug}`);
  revalidatePath('/admin/videos');
  return { ok: true };
}
