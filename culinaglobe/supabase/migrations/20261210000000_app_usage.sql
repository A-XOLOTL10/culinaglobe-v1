-- ════════════════════════════════════════════════════════════════════════════
-- CulinaGlobe — who installs and uses the app (PWA)
--
-- Run after 20261208000000_security_hardening.sql. Safe to run twice.
--
--   * Two new activity types: 'app_installed' (installed from a browser) and
--     'app_opened' (a visit that started from the home-screen app). Like all
--     activity, they are recorded only for people who accepted analytics.
--   * The installed app requires sign-in, so app activity is tied to an
--     account. Two staff reports (Supabase → Table Editor → schema "admin"):
--       admin.app_users  — every account that used the app, and how much
--       admin.app_daily  — installs and app visits per day
-- ════════════════════════════════════════════════════════════════════════════

-- 1. Allow the new event types. (The old check constraint is found by what it
--    checks rather than by name, so this works whatever Postgres named it.)
do $$
declare
  c record;
begin
  for c in
    select con.conname
      from pg_constraint con
     where con.conrelid = 'public.activity_events'::regclass
       and con.contype = 'c'
       and pg_get_constraintdef(con.oid) like '%event_type%'
  loop
    execute format('alter table public.activity_events drop constraint %I', c.conname);
  end loop;
end;
$$;

alter table public.activity_events
  add constraint activity_events_event_type_check check (event_type in (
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
    'app_installed',
    'app_opened'
  ));

-- 2. Staff reports (dashboard only; the admin schema is not reachable from the API).
create or replace view admin.app_users with (security_invoker = true) as
select
  u.id as user_id,
  u.email,
  p.display_name,
  min(e.occurred_at) filter (where e.event_type = 'app_installed') as installed_at,
  min(e.occurred_at) filter (where e.event_type = 'app_opened') as first_opened_at,
  max(e.occurred_at) filter (where e.event_type = 'app_opened') as last_opened_at,
  count(*) filter (
    where e.event_type = 'app_opened' and e.occurred_at > now() - interval '30 days'
  ) as app_visits_30d,
  mode() within group (order by s.device_type) as usual_device,
  mode() within group (order by s.os) as usual_os
from public.activity_events e
join auth.users u on u.id = e.user_id
join public.visit_sessions s on s.id = e.session_id
left join public.profiles p on p.id = u.id
where e.event_type in ('app_installed', 'app_opened')
group by u.id, u.email, p.display_name
order by last_opened_at desc nulls last;

create or replace view admin.app_daily with (security_invoker = true) as
select
  (e.occurred_at at time zone 'utc')::date as day,
  count(*) filter (where e.event_type = 'app_installed') as installs,
  count(*) filter (where e.event_type = 'app_opened') as app_visits,
  count(distinct e.user_id) filter (where e.event_type = 'app_opened') as app_users
from public.activity_events e
where e.event_type in ('app_installed', 'app_opened')
group by 1
order by 1 desc;

revoke all on admin.app_users, admin.app_daily from public, anon, authenticated;
