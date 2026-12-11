import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { z } from 'zod';
import { getRepositories } from '@/lib/data/local/repositories';
import { requireAdmin } from '@/features/admin/requireAdmin';
import { VideoReviewCard, type ReviewVideo } from '@/features/admin/components/VideoReviewCard';

export const metadata: Metadata = {
  title: 'Review tutorial videos',
  robots: { index: false, follow: false },
};

const RowSchema = z.object({
  id: z.uuid(),
  dish_slug: z.string(),
  youtube_id: z.string(),
  title: z.string(),
  channel_title: z.string(),
  duration_seconds: z.number(),
  view_count: z.number().nullable(),
  has_captions: z.boolean(),
  chapters: z.array(z.unknown()).catch([]),
  thumbnail_url: z.string().nullable(),
  score: z.number(),
  status: z.enum(['candidate', 'approved', 'rejected']),
  is_primary: z.boolean(),
});

/**
 * Staff page: the YouTube videos `pnpm videos:find` found for each recipe.
 * Watch, then approve or reject. Only approved videos appear on the site.
 *
 * Not signed in → the proxy sends you to /sign-in first. Signed in but not
 * in ADMIN_EMAILS → this page does not exist (404), so it reveals nothing.
 */
export default async function AdminVideosPage() {
  // Decide per request, never at build time: otherwise an empty ADMIN_EMAILS
  // during the build would bake in a permanent 404 (or, worse, a stale page).
  await connection();
  const admin = await requireAdmin();
  if (!admin) notFound();

  const repos = getRepositories();
  const slugs = await repos.recipes.listSlugs();
  const recipes = (
    await Promise.all(
      (slugs.ok ? slugs.value : []).map(async (slug) => {
        const r = await repos.recipes.getBySlug(slug);
        return r.ok ? r.value : null;
      }),
    )
  ).filter((r) => r !== null);

  const { data, error } = await admin.db
    .from('dish_videos')
    .select(
      'id, dish_slug, youtube_id, title, channel_title, duration_seconds, view_count, has_captions, chapters, thumbnail_url, score, status, is_primary',
    )
    .order('score', { ascending: false })
    .limit(2000);

  const byDish = new Map<string, ReviewVideo[]>();
  for (const raw of data ?? []) {
    const row = RowSchema.safeParse(raw);
    if (!row.success) continue;
    const r = row.data;
    const list = byDish.get(r.dish_slug) ?? [];
    list.push({
      id: r.id,
      youtubeId: r.youtube_id,
      title: r.title,
      channelTitle: r.channel_title,
      durationSeconds: r.duration_seconds,
      viewCount: r.view_count,
      hasCaptions: r.has_captions,
      chapterCount: r.chapters.length,
      thumbnailUrl: r.thumbnail_url,
      score: r.score,
      status: r.status,
      isPrimary: r.is_primary,
    });
    byDish.set(r.dish_slug, list);
  }
  // Live first, then waiting, then rejected; best score first inside each.
  const rank = (v: ReviewVideo) =>
    v.isPrimary ? 0 : v.status === 'approved' ? 1 : v.status === 'candidate' ? 2 : 3;
  for (const list of byDish.values()) list.sort((a, b) => rank(a) - rank(b) || b.score - a.score);

  const live = recipes.filter((r) =>
    byDish.get(r.slug)?.some((v) => v.status === 'approved'),
  ).length;
  const waiting = [...byDish.values()].flat().filter((v) => v.status === 'candidate').length;
  const none = recipes.filter((r) => !byDish.has(r.slug)).length;

  return (
    <div className="mx-auto max-w-[1400px] space-y-10 px-4 py-8 sm:px-6 sm:py-10">
      <header className="space-y-3">
        <p className="eyebrow text-accent">Staff · signed in as {admin.email}</p>
        <h1 className="display-italic text-[clamp(1.9rem,4vw,2.6rem)] leading-tight">
          Tutorial videos
        </h1>
        <p className="text-text-muted max-w-2xl text-[15px] leading-relaxed">
          Press play to watch a video here. <strong>Approve</strong> puts it on the recipe page
          straight away. <strong>Make main video</strong> picks which one shows first. Nothing
          appears on the site until you approve it.
        </p>
        <p className="meta text-text-dim text-[12px]">
          {live} of {recipes.length} recipes have a live video · {waiting} waiting for review ·{' '}
          {none} with none found yet
        </p>
        {error ? (
          <p className="text-danger text-sm">
            Could not read the videos table ({error.code}). Has the dish_videos migration been run?
          </p>
        ) : null}
      </header>

      {recipes.map((recipe) => {
        const videos = byDish.get(recipe.slug) ?? [];
        return (
          <section key={recipe.slug} aria-labelledby={`dish-${recipe.slug}`} className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={`dish-${recipe.slug}`} className="text-xl font-medium">
                {recipe.title}{' '}
                <span className="text-text-dim text-sm font-normal">· {recipe.cuisine.name}</span>
              </h2>
              <Link href={`/recipes/${recipe.slug}`} className="text-text-muted text-sm underline">
                Open recipe page
              </Link>
            </div>
            {videos.length ? (
              <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {videos.map((v) => (
                  <VideoReviewCard key={v.id} video={v} kitchen={recipe.cuisine.themeKey} />
                ))}
              </ul>
            ) : (
              <p className="text-text-muted border-line rounded-(--radius-sm) border border-dashed p-4 text-sm">
                No videos found yet. Run <code>pnpm videos:find -- --dish {recipe.slug}</code>.
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
