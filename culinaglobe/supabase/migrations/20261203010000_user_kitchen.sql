-- ════════════════════════════════════════════════════════════════════════════
-- CulinaGlobe — each user's kitchen, synced to their account
--
-- What lives here (follows the user to every device):
--   user_saved_recipes     — dishes they bookmarked
--   user_shopping_lists    — their shopping list (one document per user)
--   user_food_preferences  — taste only: favourite cuisines, spice, skill,
--                            units, whether to personalise
--
-- What deliberately does NOT live here: allergies, foods to avoid, diets
-- (gluten-free / dairy-free can reveal a medical condition) and health
-- needs such as pregnancy-safe. Those stay on the user's device, behind
-- sign-in, so CulinaGlobe never holds health data.
--
-- Security: Row Level Security on every table; a signed-in user can read
-- and change ONLY their own rows; signed-out visitors can do nothing.
-- Deleting the account deletes all of it (on delete cascade).
-- ════════════════════════════════════════════════════════════════════════════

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

-- ── Saved recipes ───────────────────────────────────────────────────────────

create table public.user_saved_recipes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dish_slug text not null
    check (char_length(dish_slug) <= 120 and dish_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  saved_at timestamptz not null default now(),
  primary key (user_id, dish_slug)
);

create index user_saved_recipes_dish_idx on public.user_saved_recipes (dish_slug);

-- At most 500 saved recipes per person (matches the app's own limit).
create or replace function public.limit_saved_recipes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.user_saved_recipes where user_id = new.user_id) >= 500 then
    raise exception 'saved recipe limit reached (500)';
  end if;
  return new;
end;
$$;

create trigger user_saved_recipes_limit
  before insert on public.user_saved_recipes
  for each row execute function public.limit_saved_recipes();

-- ── Shopping list ───────────────────────────────────────────────────────────

create table public.user_shopping_lists (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- The same item shape the app validates (lib/data/guest/schema.ts). The
  -- app re-validates every item it reads back; the database caps the size.
  items jsonb not null default '[]'
    check (
      jsonb_typeof(items) = 'array'
      and jsonb_array_length(items) <= 500
      and pg_column_size(items) <= 262144
    ),
  updated_at timestamptz not null default now()
);

create trigger user_shopping_lists_touch
  before update on public.user_shopping_lists
  for each row execute function public.touch_updated_at();

-- ── Taste preferences (no health data) ─────────────────────────────────────

create table public.user_food_preferences (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  loved_cuisines text[] not null default '{}' check (cardinality(loved_cuisines) <= 30),
  spice text not null default 'medium' check (spice in ('none', 'mild', 'medium', 'hot')),
  skill text not null default 'medium' check (skill in ('easy', 'medium', 'hard')),
  units text not null default 'metric' check (units in ('metric', 'imperial')),
  personalise boolean not null default true,
  updated_at timestamptz not null default now()
);

create trigger user_food_preferences_touch
  before update on public.user_food_preferences
  for each row execute function public.touch_updated_at();

-- ── Row Level Security: own rows only ───────────────────────────────────────

alter table public.user_saved_recipes enable row level security;
alter table public.user_shopping_lists enable row level security;
alter table public.user_food_preferences enable row level security;

create policy "own saved recipes: read" on public.user_saved_recipes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "own saved recipes: add" on public.user_saved_recipes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own saved recipes: remove" on public.user_saved_recipes
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "own shopping list: read" on public.user_shopping_lists
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "own shopping list: create" on public.user_shopping_lists
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own shopping list: change" on public.user_shopping_lists
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "own shopping list: delete" on public.user_shopping_lists
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "own preferences: read" on public.user_food_preferences
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "own preferences: create" on public.user_food_preferences
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own preferences: change" on public.user_food_preferences
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Explicit grants (Supabase no longer exposes new tables automatically).
revoke all on public.user_saved_recipes, public.user_shopping_lists, public.user_food_preferences
  from anon, authenticated;
grant select, insert, delete on public.user_saved_recipes to authenticated;
grant select, insert, update, delete on public.user_shopping_lists to authenticated;
grant select, insert, update on public.user_food_preferences to authenticated;
grant select, insert, update, delete
  on public.user_saved_recipes, public.user_shopping_lists, public.user_food_preferences
  to service_role;
revoke all on function public.limit_saved_recipes() from public, anon, authenticated;

-- ── Admin report: what people save (dashboard only) ─────────────────────────
-- Only created if the accounts migration (which makes the admin schema) ran.
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'admin') then
    execute $view$
      create or replace view admin.most_saved_dishes with (security_invoker = true) as
      select dish_slug, count(*) as saves, max(saved_at) as last_saved_at
      from public.user_saved_recipes
      group by dish_slug
      order by saves desc
    $view$;
    execute 'revoke all on admin.most_saved_dishes from public, anon, authenticated';
  end if;
end;
$$;
