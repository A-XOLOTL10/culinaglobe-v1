/**
 * Tutorial videos for dishes, from YouTube.
 *
 *   pnpm videos:find                      every dish without an approved video
 *   pnpm videos:find -- --dish jollof-rice one dish
 *   pnpm videos:find -- --limit 20        stop after 20 dishes (quota!)
 *   pnpm videos:find -- --dry-run         print what it would save, save nothing
 *   pnpm videos:refresh                   YouTube policy: refresh data older than 25 days
 *
 * Needs in .env.local: YOUTUBE_API_KEY, NEXT_PUBLIC_SUPABASE_URL,
 * SUPABASE_SECRET_KEY. Optional: VIDEO_LAUNCH_COUNTRIES=NG,GH,GB,US and
 * VIDEO_SEARCH_LANGUAGE=en.
 *
 * Quota: YouTube gives 10,000 units a day for free. One dish costs about
 * 101 units (search 100 + details 1), so ~95 dishes a day. Ask Google for a
 * higher quota (free, via the YouTube API audit form) before a big catalogue.
 *
 * Results are saved as status = 'candidate'. Nothing appears on the site
 * until someone sets status = 'approved' in Supabase → Table Editor → dish_videos.
 */
import { createClient } from '@supabase/supabase-js';
import { getRepositories } from '../src/lib/data/local/repositories';
import { SEED_DISHES } from '../src/content/seed-dishes';
import {
  SearchResponseSchema,
  VideosResponseSchema,
  scoreVideo,
  searchQueryFor,
  toCandidate,
  type DishForSearch,
  type VideoItem,
} from '../src/lib/media/youtube/candidates';

try {
  process.loadEnvFile('.env.local');
} catch {
  // Fine on CI / Vercel, where variables come from the environment.
}

const API = 'https://www.googleapis.com/youtube/v3';
const KEEP_PER_DISH = 5;
const REFRESH_AFTER_DAYS = 25;
let quotaUsed = 0;

function need(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing ${name} in .env.local — see docs/VIDEOS.md.`);
    process.exit(1);
  }
  return value;
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);

async function youtube(path: string, params: Record<string, string>, cost: number) {
  const url = new URL(`${API}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set('key', need('YOUTUBE_API_KEY'));
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url);
    if (res.ok) {
      quotaUsed += cost;
      return res.json();
    }
    const body = await res.text();
    if (res.status === 403 && /quotaExceeded|dailyLimitExceeded/.test(body)) {
      throw new Error(
        'YouTube daily quota used up. Run again tomorrow (it resets at midnight Pacific).',
      );
    }
    if (res.status >= 500 && attempt < 3) {
      await new Promise((r) => setTimeout(r, 1000 * attempt));
      continue;
    }
    // Never print the URL: it contains the API key.
    throw new Error(`YouTube ${path} failed: ${res.status} ${body.slice(0, 300)}`);
  }
}

async function videoDetails(ids: string[]): Promise<VideoItem[]> {
  const out: VideoItem[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const json = await youtube(
      'videos',
      {
        part: 'snippet,contentDetails,status,statistics',
        id: ids.slice(i, i + 50).join(','),
        maxResults: '50',
      },
      1,
    );
    out.push(...VideosResponseSchema.parse(json).items);
  }
  return out;
}

function supabase() {
  return createClient(need('NEXT_PUBLIC_SUPABASE_URL'), need('SUPABASE_SECRET_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function rowFrom(dishSlug: string, item: VideoItem, score: number | null) {
  const c = toCandidate(item)!;
  return {
    dish_slug: dishSlug,
    youtube_id: c.youtubeId,
    title: c.title,
    channel_id: c.channelId,
    channel_title: c.channelTitle,
    duration_seconds: c.durationSeconds,
    view_count: c.viewCount,
    like_count: c.likeCount,
    has_captions: c.hasCaptions,
    audio_language: c.audioLanguage?.slice(0, 16) ?? null,
    chapters: c.chapters,
    thumbnail_url: c.thumbnailUrl?.startsWith('https://i.ytimg.com/') ? c.thumbnailUrl : null,
    blocked_countries: c.blockedCountries,
    allowed_countries: c.allowedCountries,
    ...(score !== null ? { score } : {}),
    fetched_at: new Date().toISOString(),
  };
}

async function find() {
  const dryRun = flag('dry-run');
  const limit = Number(arg('limit') ?? Infinity);
  const onlyDish = arg('dish');
  const launchCountries = (process.env.VIDEO_LAUNCH_COUNTRIES ?? '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  const language = process.env.VIDEO_SEARCH_LANGUAGE ?? 'en';
  const db = dryRun ? null : supabase();

  const repos = getRepositories();
  const slugs = await repos.recipes.listSlugs();
  if (!slugs.ok) throw new Error('Could not list dishes.');

  let approved = new Set<string>();
  if (db) {
    const { data, error } = await db
      .from('dish_videos')
      .select('dish_slug')
      .eq('status', 'approved');
    if (error)
      throw new Error(`Supabase: ${error.message} — has the dish_videos migration been run?`);
    approved = new Set(data.map((r) => r.dish_slug as string));
  }

  let done = 0;
  for (const slug of slugs.value) {
    if (onlyDish && slug !== onlyDish) continue;
    if (!onlyDish && approved.has(slug)) continue;
    if (done >= limit) break;
    const recipe = await repos.recipes.getBySlug(slug);
    if (!recipe.ok) continue;

    // Search by the short, common name ("Beef Suya"), which is what video
    // titles use; the full recipe title ("Beef Suya Skewers with Yaji") also counts.
    const shortName = SEED_DISHES.find((d) => d.slug === slug)?.name;
    const otherNames = [recipe.value.title, recipe.value.subtitle].filter(
      (n): n is string => !!n && n !== shortName,
    );
    const dish: DishForSearch = {
      slug,
      title: shortName ?? recipe.value.title,
      cuisineName: recipe.value.cuisine.name,
      ...(otherNames.length ? { otherNames } : {}),
    };
    const q = searchQueryFor(dish);
    const search = SearchResponseSchema.parse(
      await youtube(
        'search',
        {
          part: 'id',
          type: 'video',
          q,
          maxResults: '15',
          videoEmbeddable: 'true',
          videoSyndicated: 'true',
          safeSearch: 'strict',
          relevanceLanguage: language,
        },
        100,
      ),
    );
    const ids = search.items.map((i) => i.id.videoId).filter((v): v is string => Boolean(v));
    const items = await videoDetails(ids);
    const scored = items.map((item) => ({ item, s: scoreVideo(item, dish, { launchCountries }) }));
    const keep = scored
      .filter((x) => x.s.ok)
      .sort((a, b) => (b.s.ok ? b.s.score : 0) - (a.s.ok ? a.s.score : 0))
      .slice(0, KEEP_PER_DISH);

    console.log(`\n${dish.title}  —  "${q}"  (${ids.length} found, ${keep.length} kept)`);
    for (const { item, s } of keep) {
      if (!s.ok) continue;
      console.log(
        `  ${s.score.toFixed(2).padStart(5)}  https://youtu.be/${item.id}  ${s.candidate.title.slice(0, 60)}  [${s.reasons.join(', ')}]`,
      );
    }
    for (const { s } of scored) if (!s.ok) console.log(`    skipped ${s.youtubeId}: ${s.rejected}`);

    if (db && keep.length > 0) {
      const rows = keep.map(({ item, s }) => rowFrom(slug, item, s.ok ? s.score : null));
      // Upsert keeps each row's status: a re-run never un-approves anything.
      const { error } = await db
        .from('dish_videos')
        .upsert(rows, { onConflict: 'dish_slug,youtube_id' });
      if (error) throw new Error(`Supabase: ${error.message}`);
    }
    done++;
  }
  console.log(
    `\n${done} dish(es) searched. YouTube quota used: ~${quotaUsed} of 10,000 today.` +
      (dryRun
        ? ' (dry run — nothing saved)'
        : '\nReview them in Supabase → Table Editor → dish_videos.'),
  );
}

async function refresh() {
  const db = supabase();
  const cutoff = new Date(Date.now() - REFRESH_AFTER_DAYS * 86_400_000).toISOString();
  const { data, error } = await db
    .from('dish_videos')
    .select('id, dish_slug, youtube_id')
    .lt('fetched_at', cutoff)
    .limit(5000);
  if (error) throw new Error(`Supabase: ${error.message}`);
  if (!data.length) return console.log('Nothing older than 25 days. All good.');

  const items = new Map(
    (await videoDetails([...new Set(data.map((r) => r.youtube_id as string))])).map((i) => [
      i.id,
      i,
    ]),
  );
  let updated = 0;
  let removed = 0;
  for (const row of data) {
    const item = items.get(row.youtube_id as string);
    // Deleted, made private, or embedding switched off: it must go.
    if (!item || item.status.embeddable === false || item.status.privacyStatus !== 'public') {
      await db.from('dish_videos').delete().eq('id', row.id);
      removed++;
      continue;
    }
    // Score is left alone: it only ordered candidates for review.
    await db
      .from('dish_videos')
      .update(rowFrom(row.dish_slug as string, item, null))
      .eq('id', row.id);
    updated++;
  }
  console.log(`Refreshed ${updated}, removed ${removed} unavailable. Quota used: ~${quotaUsed}.`);
}

const command = process.argv[2];
(command === 'refresh' ? refresh() : find()).catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
