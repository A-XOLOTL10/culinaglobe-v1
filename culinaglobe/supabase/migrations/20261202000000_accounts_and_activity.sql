-- ════════════════════════════════════════════════════════════════════════════
-- CulinaGlobe — accounts and activity tracking
--
-- Self-contained: needs only Supabase's built-in `auth` schema, so it can be
-- run before (or without) the catalogue migration.
--
-- Security model, in one paragraph:
--   * Every table has Row Level Security ON.
--   * Signed-in users can READ their own profile, sessions and events (so they
--     can see what we hold), and can UPDATE only harmless profile columns.
--   * Nobody writes activity from the browser. The website's server receives
--     the heartbeat, validates it, and calls `record_activity` with the secret
--     key; that function is not callable by `anon` or `authenticated`.
--   * Admin reports live in the `admin` schema, which the public API cannot
--     reach at all. Admins read them in the Supabase dashboard
--     (Table Editor → schema "admin", or the SQL editor).
--   * No health, allergy or diet data is stored here — that stays on the
--     user's device by design.
-- ════════════════════════════════════════════════════════════════════════════

-- ── Profiles ────────────────────────────────────────────────────────────────

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 80),
  avatar_url text check (
    avatar_url is null or (char_length(avatar_url) <= 500 and avatar_url ~ '^https://')
  ),
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  -- The age gate result. We deliberately do NOT store the date of birth.
  age_confirmed_at timestamptz,
  minimum_age smallint check (minimum_age is null or minimum_age between 10 and 21),
  -- Mirrors the cookie banner choice so reports only include people who agreed.
  analytics_consent boolean not null default false,
  consent_updated_at timestamptz,
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'One row per account. No health data and no date of birth — see the privacy notice.';

-- Create the profile automatically when Supabase Auth creates a user (Google,
-- Apple or email code). Name and photo come from the provider, if it sent them.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := nullif(btrim(coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    ''
  )), '');
  v_avatar text := coalesce(
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_user_meta_data ->> 'picture'
  );
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    left(v_name, 80),
    case
      when v_avatar ~ '^https://' and char_length(v_avatar) <= 500 then v_avatar
      else null
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

alter table public.profiles enable row level security;

create policy "users read their own profile" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "users update their own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Explicit grants: since Oct 2026 Supabase no longer exposes new tables to
-- the Data API automatically, so every role that needs a table is named here.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.profiles to service_role;
-- Column-level: a user can never mark their own age gate as passed, or change
-- timestamps. Those are set by the server with the secret key.
grant update (display_name, country_code, analytics_consent, consent_updated_at, onboarded_at)
  on public.profiles to authenticated;

-- ── Visit sessions (time on site) ───────────────────────────────────────────

create table public.visit_sessions (
  id uuid primary key,
  -- Random id from a first-party cookie, set only after the visitor accepts
  -- analytics. Not linked to a person unless they sign in.
  visitor_id uuid not null,
  user_id uuid references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  -- Seconds the tab was visible AND the person was active (scroll, tap, key,
  -- or a playing video). Not wall-clock time with the tab open.
  active_seconds integer not null default 0 check (active_seconds between 0 and 86400),
  page_views integer not null default 0 check (page_views >= 0),
  device_type text not null default 'unknown'
    check (device_type in ('mobile', 'tablet', 'desktop', 'tv', 'other', 'unknown')),
  os text check (os is null or char_length(os) <= 40),
  browser text check (browser is null or char_length(browser) <= 40),
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  entry_path text check (entry_path is null or char_length(entry_path) <= 300)
);

create index visit_sessions_user_started_idx on public.visit_sessions (user_id, started_at desc)
  where user_id is not null;
create index visit_sessions_visitor_idx on public.visit_sessions (visitor_id, started_at desc);
create index visit_sessions_started_idx on public.visit_sessions (started_at desc);

-- ── Activity events ─────────────────────────────────────────────────────────

create table public.activity_events (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.visit_sessions (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  event_type text not null check (event_type in (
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
    -- Reserved for the ads feature, so its data lands in the same place.
    'ad_impression',
    'ad_click',
    'ad_dismiss'
  )),
  path text check (path is null or char_length(path) <= 300),
  dish_slug text check (
    dish_slug is null or (char_length(dish_slug) <= 120 and dish_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
  ),
  detail jsonb check (
    detail is null or (jsonb_typeof(detail) = 'object' and pg_column_size(detail) <= 2048)
  ),
  occurred_at timestamptz not null default now()
);

create index activity_events_user_idx on public.activity_events (user_id, occurred_at desc)
  where user_id is not null;
create index activity_events_session_idx on public.activity_events (session_id);
create index activity_events_type_idx on public.activity_events (event_type, occurred_at desc);
create index activity_events_dish_idx on public.activity_events (dish_slug, occurred_at desc)
  where dish_slug is not null;

alter table public.visit_sessions enable row level security;
alter table public.activity_events enable row level security;

create policy "users read their own sessions" on public.visit_sessions
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "users read their own events" on public.activity_events
  for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.visit_sessions, public.activity_events from anon, authenticated;
grant select on public.visit_sessions, public.activity_events to authenticated;
grant select, insert, update, delete on public.visit_sessions, public.activity_events to service_role;

-- ── Writing activity (server only) ──────────────────────────────────────────

-- One heartbeat from the website's server. Called with the secret key only.
--
-- Time is never taken on trust: a beat can credit at most the seconds that
-- really passed since the previous beat (plus 10 s of slack), and never more
-- than 5 minutes, so a tampered client cannot inflate anyone's time.
create or replace function public.record_activity(
  p_session_id uuid,
  p_visitor_id uuid,
  p_user_id uuid,
  p_active_seconds integer,
  p_device_type text,
  p_os text,
  p_browser text,
  p_country_code text,
  p_entry_path text,
  p_events jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_seconds integer := least(greatest(coalesce(p_active_seconds, 0), 0), 300);
  v_events jsonb := coalesce(p_events, '[]'::jsonb);
  v_last timestamptz;
  v_owner uuid;
  v_credit integer;
begin
  if jsonb_typeof(v_events) <> 'array' or jsonb_array_length(v_events) > 50 then
    raise exception 'events must be an array of at most 50 items';
  end if;

  -- A brand-new session is back-dated by the time this first beat reports,
  -- so the first beat is credited like any other.
  insert into public.visit_sessions as s (
    id, visitor_id, user_id, started_at, last_seen_at, device_type, os, browser,
    country_code, entry_path
  )
  values (
    p_session_id,
    p_visitor_id,
    p_user_id,
    v_now - make_interval(secs => v_seconds),
    v_now - make_interval(secs => v_seconds),
    coalesce(p_device_type, 'unknown'),
    left(p_os, 40),
    left(p_browser, 40),
    p_country_code,
    left(p_entry_path, 300)
  )
  on conflict (id) do nothing;

  select s.last_seen_at, s.visitor_id
    into v_last, v_owner
    from public.visit_sessions s
   where s.id = p_session_id
   for update;

  if v_owner is distinct from p_visitor_id then
    raise exception 'session does not belong to this visitor';
  end if;

  v_credit := least(v_seconds, ceil(extract(epoch from (v_now - v_last)))::integer + 10);

  update public.visit_sessions s
     set last_seen_at = v_now,
         active_seconds = least(s.active_seconds + greatest(v_credit, 0), 86400),
         page_views = s.page_views + (
           select count(*)::integer
             from jsonb_array_elements(v_events) e
            where e ->> 'type' = 'page_view'
         ),
         user_id = coalesce(s.user_id, p_user_id)
   where s.id = p_session_id;

  insert into public.activity_events (session_id, user_id, event_type, path, dish_slug, detail, occurred_at)
  select
    p_session_id,
    p_user_id,
    e ->> 'type',
    left(e ->> 'path', 300),
    e ->> 'dishSlug',
    case when jsonb_typeof(e -> 'detail') = 'object' then e -> 'detail' else null end,
    -- Clamp client clocks: never in the future, never more than 10 minutes back.
    least(v_now, greatest(v_now - interval '10 minutes', coalesce((e ->> 'at')::timestamptz, v_now)))
  from jsonb_array_elements(v_events) e;
end;
$$;

revoke all on function public.record_activity(uuid, uuid, uuid, integer, text, text, text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.record_activity(uuid, uuid, uuid, integer, text, text, text, text, text, jsonb)
  to service_role;

-- Retention: raw events 180 days, anonymous sessions 400 days. Signed-in
-- users' session totals are kept until the account is deleted (the cascade
-- removes them). Schedule daily — see docs/STATUS.md (needs pg_cron).
create or replace function public.prune_activity()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.activity_events where occurred_at < now() - interval '180 days';
  delete from public.visit_sessions where user_id is null and last_seen_at < now() - interval '400 days';
$$;

revoke all on function public.prune_activity() from public, anon, authenticated;
grant execute on function public.prune_activity() to service_role;

-- ── Admin reports (dashboard only — not reachable through the public API) ──

create schema if not exists admin;
revoke all on schema admin from public, anon, authenticated;
comment on schema admin is
  'Read-only reports for CulinaGlobe staff. Open in Supabase → Table Editor → schema "admin".';

-- Every account, with how much they use CulinaGlobe.
create view admin.user_engagement with (security_invoker = true) as
select
  u.id as user_id,
  u.email,
  p.display_name,
  p.country_code,
  u.created_at as signed_up_at,
  u.last_sign_in_at,
  p.age_confirmed_at is not null as age_confirmed,
  p.analytics_consent,
  count(s.id) as sessions,
  count(distinct (s.started_at at time zone 'utc')::date) as active_days,
  round(coalesce(sum(s.active_seconds), 0) / 60.0, 1) as total_minutes,
  round(coalesce(avg(s.active_seconds), 0) / 60.0, 1) as avg_minutes_per_session,
  round(
    coalesce(sum(s.active_seconds), 0) / 60.0
      / nullif(count(distinct (s.started_at at time zone 'utc')::date), 0),
    1
  ) as avg_minutes_per_active_day,
  max(s.last_seen_at) as last_seen_at,
  mode() within group (order by s.device_type) as usual_device
from auth.users u
left join public.profiles p on p.id = u.id
left join public.visit_sessions s on s.user_id = u.id
group by u.id, u.email, u.created_at, u.last_sign_in_at, p.display_name, p.country_code,
  p.age_confirmed_at, p.analytics_consent;

-- One row per day: how many people came, and for how long.
create view admin.daily_engagement with (security_invoker = true) as
select
  (s.started_at at time zone 'utc')::date as day,
  count(distinct s.user_id) as signed_in_users,
  count(distinct s.visitor_id) filter (where s.user_id is null) as anonymous_visitors,
  count(*) as sessions,
  round(sum(s.active_seconds) / 60.0, 1) as total_minutes,
  round(avg(s.active_seconds) / 60.0, 1) as avg_minutes_per_session,
  round(sum(s.active_seconds) / 60.0 / nullif(count(distinct s.visitor_id), 0), 1)
    as avg_minutes_per_visitor
from public.visit_sessions s
group by 1
order by 1 desc;

-- The headline numbers for the last 30 days.
create view admin.platform_summary with (security_invoker = true) as
select
  (select count(*) from auth.users) as total_accounts,
  (select count(*) from auth.users where created_at > now() - interval '30 days') as new_accounts_30d,
  count(distinct s.user_id) as active_accounts_30d,
  count(distinct s.visitor_id) as active_visitors_30d,
  count(*) as sessions_30d,
  round(avg(s.active_seconds) / 60.0, 1) as avg_minutes_per_session_30d,
  round(sum(s.active_seconds) / 60.0 / nullif(count(distinct s.visitor_id), 0), 1)
    as avg_minutes_per_visitor_30d
from public.visit_sessions s
where s.started_at > now() - interval '30 days';

-- Which dishes people open, save and watch (last 30 days).
create view admin.dish_interest with (security_invoker = true) as
select
  e.dish_slug,
  count(*) filter (where e.event_type = 'dish_view') as views,
  count(distinct coalesce(e.user_id::text, s.visitor_id::text)) filter (where e.event_type = 'dish_view')
    as unique_viewers,
  count(*) filter (where e.event_type = 'dish_save') as saves,
  count(*) filter (where e.event_type = 'video_play') as video_plays,
  count(*) filter (where e.event_type = 'video_complete') as video_completions,
  count(*) filter (where e.event_type = 'resume_accepted') as resumed
from public.activity_events e
join public.visit_sessions s on s.id = e.session_id
where e.dish_slug is not null
  and e.occurred_at > now() - interval '30 days'
group by e.dish_slug
order by views desc;

-- Phone vs desktop etc., last 30 days.
create view admin.device_mix with (security_invoker = true) as
select
  s.device_type,
  s.os,
  s.browser,
  count(*) as sessions,
  round(avg(s.active_seconds) / 60.0, 1) as avg_minutes_per_session
from public.visit_sessions s
where s.started_at > now() - interval '30 days'
group by 1, 2, 3
order by sessions desc;

revoke all on all tables in schema admin from public, anon, authenticated;
