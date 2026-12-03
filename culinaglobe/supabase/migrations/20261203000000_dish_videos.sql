-- ════════════════════════════════════════════════════════════════════════════
-- CulinaGlobe — tutorial videos for dishes (YouTube, until our own chefs film)
--
-- How it works:
--   1. `pnpm videos:find` searches YouTube for each dish and inserts the best
--      few as status = 'candidate' (server, secret key).
--   2. A person watches them and sets status to 'approved' or 'rejected' in
--      Supabase → Table Editor → dish_videos. Optionally ticks is_primary.
--   3. The website shows the approved video with is_primary first, then the
--      highest score. Nothing reaches the site unreviewed.
--
-- YouTube API policy: data from the API (titles, view counts…) must be
-- refreshed or deleted within 30 days. `pnpm videos:refresh` re-fetches every
-- row older than 25 days and deletes videos that were removed or stopped
-- allowing embedding. `fetched_at` records when each row was last refreshed.
--
-- Self-contained: no dependency on the catalogue migration. dish_slug matches
-- the recipe slug used by the website.
-- ════════════════════════════════════════════════════════════════════════════

create table public.dish_videos (
  id uuid primary key default gen_random_uuid(),
  dish_slug text not null
    check (char_length(dish_slug) <= 120 and dish_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  youtube_id text not null check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text not null check (char_length(title) <= 200),
  channel_id text not null check (char_length(channel_id) <= 64),
  channel_title text not null check (char_length(channel_title) <= 120),
  duration_seconds integer not null check (duration_seconds > 0),
  view_count bigint check (view_count >= 0),
  like_count bigint check (like_count >= 0),
  has_captions boolean not null default false,
  audio_language text check (audio_language is null or char_length(audio_language) <= 16),
  -- [{ "start": 0, "title": "Intro" }, …] read from the description timestamps.
  chapters jsonb not null default '[]'
    check (jsonb_typeof(chapters) = 'array' and pg_column_size(chapters) <= 16384),
  thumbnail_url text check (thumbnail_url is null or thumbnail_url ~ '^https://i\.ytimg\.com/'),
  blocked_countries text[] not null default '{}',
  -- null = allowed everywhere; otherwise only these countries can play it.
  allowed_countries text[],
  score real not null default 0,
  status text not null default 'candidate' check (status in ('candidate', 'approved', 'rejected')),
  is_primary boolean not null default false,
  review_note text check (review_note is null or char_length(review_note) <= 500),
  reviewed_at timestamptz,
  fetched_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (dish_slug, youtube_id)
);

comment on table public.dish_videos is
  'YouTube tutorial candidates per dish. Approve or reject by editing status. The site shows approved videos only.';

create index dish_videos_dish_idx on public.dish_videos (dish_slug, status, is_primary desc, score desc);
create index dish_videos_fetched_idx on public.dish_videos (fetched_at);

-- At most one primary video per dish.
create unique index dish_videos_one_primary on public.dish_videos (dish_slug) where is_primary;

-- Stamp when a person changed the status, so reviews are traceable.
create or replace function public.dish_videos_stamp_review()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    new.reviewed_at := now();
  end if;
  return new;
end;
$$;

create trigger dish_videos_stamp_review
  before update on public.dish_videos
  for each row execute function public.dish_videos_stamp_review();

alter table public.dish_videos enable row level security;

-- Everyone (signed in or not) can read APPROVED videos — that is what the
-- recipe page shows. Candidates and rejected ones stay private.
create policy "approved videos are public" on public.dish_videos
  for select to anon, authenticated
  using (status = 'approved');

-- Explicit grants (Supabase no longer exposes new tables automatically).
-- The public can read only the columns the player needs — not review notes.
revoke all on public.dish_videos from anon, authenticated;
grant select (
  dish_slug, youtube_id, title, channel_id, channel_title, duration_seconds,
  has_captions, audio_language, chapters, thumbnail_url, blocked_countries,
  allowed_countries, is_primary, score, status
) on public.dish_videos to anon, authenticated;
grant select, insert, update, delete on public.dish_videos to service_role;
