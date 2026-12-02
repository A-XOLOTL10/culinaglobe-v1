create extension if not exists pgcrypto;

create type public.content_status as enum ('draft', 'pending_review', 'published', 'rejected');
create type public.verification_status as enum ('unverified', 'in_review', 'verified', 'rejected');
create type public.recipe_origin as enum ('curated', 'chef', 'user');
create type public.media_kind as enum ('image', 'youtube', 'private_video');
create type public.media_readiness as enum ('not_planned', 'coming_soon', 'available');
create type public.availability_status as enum ('unknown', 'available', 'limited', 'unavailable');
create type public.report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');
create type public.difficulty as enum ('easy', 'medium', 'hard');
create type public.scaling_policy as enum ('linear', 'fixed', 'nonlinear_warn');
create type public.tag_kind as enum ('dietary', 'technique', 'occasion', 'mealtime', 'texture', 'other');

create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('editor', 'admin')),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.countries (
  code char(2) primary key check (code = upper(code)),
  name text not null,
  native_name text,
  is_active boolean not null default true
);

create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  country_code char(2) references public.countries(code),
  locale text not null default 'en' check (locale ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
  updated_at timestamptz not null default now()
);

create table public.cuisines (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  country_code char(2) not null references public.countries(code),
  name text not null,
  code char(2) not null,
  native_name text,
  region text not null default '',
  strapline text not null default '',
  greeting text not null default '',
  short_description text not null default '',
  long_description text not null default '',
  flavor_profile text[] not null default '{}',
  culinary_tools text[] not null default '{}',
  staple_ingredients text[] not null default '{}',
  iconic_dishes text[] not null default '{}',
  master_technique text not null default '',
  sort_order integer not null default 0,
  status public.content_status not null default 'pending_review',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (length(code) = 2)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  sort_order integer not null default 0,
  status public.content_status not null default 'published'
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  kind public.tag_kind not null,
  status public.content_status not null default 'published'
);

create table public.category_translations (
  category_id uuid not null references public.categories(id) on delete cascade,
  locale text not null check (locale ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
  name text not null,
  status public.content_status not null default 'pending_review',
  reviewed_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (category_id, locale),
  check (status <> 'published' or reviewed_by is not null)
);

create table public.tag_translations (
  tag_id uuid not null references public.tags(id) on delete cascade,
  locale text not null check (locale ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
  name text not null,
  status public.content_status not null default 'pending_review',
  reviewed_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (tag_id, locale),
  check (status <> 'published' or reviewed_by is not null)
);

create table public.cuisine_translations (
  cuisine_id uuid not null references public.cuisines(id) on delete cascade,
  locale text not null check (locale ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
  name text not null,
  strapline text not null default '',
  greeting text not null default '',
  short_description text not null default '',
  long_description text not null default '',
  flavor_profile text[] not null default '{}',
  culinary_tools text[] not null default '{}',
  staple_ingredients text[] not null default '{}',
  iconic_dishes text[] not null default '{}',
  master_technique text not null default '',
  status public.content_status not null default 'pending_review',
  reviewed_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (cuisine_id, locale),
  check (status <> 'published' or reviewed_by is not null)
);

create table public.ingredients (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  plural_name text,
  category text not null,
  default_unit text not null,
  density_g_per_ml numeric check (density_g_per_ml > 0),
  grams_per_piece numeric check (grams_per_piece > 0),
  aliases text[] not null default '{}',
  allergen_keys text[] not null default '{}'
    check (allergen_keys <@ array[
      'gluten', 'crustacean', 'egg', 'fish', 'peanut', 'soy', 'dairy',
      'tree_nut', 'celery', 'mustard', 'sesame', 'sulphite', 'lupin', 'mollusc'
    ]::text[]),
  source_name text,
  source_url text,
  status public.content_status not null default 'pending_review',
  created_at timestamptz not null default now(),
  check (source_url is null or source_url ~ '^https://')
);

create table public.ingredient_translations (
  ingredient_id uuid not null references public.ingredients(id) on delete cascade,
  locale text not null check (locale ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
  name text not null,
  plural_name text,
  aliases text[] not null default '{}',
  status public.content_status not null default 'pending_review',
  reviewed_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (ingredient_id, locale),
  check (status <> 'published' or reviewed_by is not null)
);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  cuisine_id uuid not null references public.cuisines(id),
  category_id uuid not null references public.categories(id),
  title text not null,
  subtitle text not null default '',
  description text not null,
  long_description text,
  origin public.recipe_origin not null default 'curated',
  difficulty public.difficulty not null default 'easy',
  status public.content_status not null default 'draft',
  verification public.verification_status not null default 'unverified',
  created_by uuid references auth.users(id) on delete set null,
  source_name text,
  source_url text,
  license text,
  attribution text,
  rights_confirmed boolean not null default false,
  editorial_note text not null default '',
  popularity_basis text,
  popularity_checked_at date,
  prep_minutes integer not null check (prep_minutes > 0),
  cook_minutes integer not null check (cook_minutes >= 0),
  servings integer not null check (servings > 0),
  servings_noun text not null default 'servings',
  min_servings integer not null default 1 check (min_servings > 0),
  max_servings integer not null default 24 check (max_servings > 0),
  dish_group text,
  heritage text not null default '',
  pairing text not null default '',
  secrets text[] not null default '{}',
  safety_notice text,
  safety_notice_at timestamptz,
  video_status public.media_readiness not null default 'not_planned',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (min_servings <= servings and servings <= max_servings),
  check (status <> 'published' or (verification = 'verified' and rights_confirmed)),
  check (source_url is null or source_url ~ '^https://')
);

create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  ingredient_id uuid not null references public.ingredients(id),
  position integer not null check (position >= 0),
  quantity numeric check (quantity > 0),
  quantity_max numeric,
  unit text,
  scaling public.scaling_policy not null default 'linear',
  qualitative_text text,
  is_optional boolean not null default false,
  group_label text,
  preparation_note text,
  display_override text,
  unique (recipe_id, position),
  check (
    (quantity is not null and unit is not null and qualitative_text is null)
    or (quantity is null and unit is null and qualitative_text is not null)
  ),
  check (quantity_max is null or (quantity is not null and quantity_max > quantity))
);

create table public.recipe_instructions (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  step_number integer not null check (step_number > 0),
  title text,
  body text not null check (length(trim(body)) > 0),
  duration_minutes integer check (duration_minutes is null or duration_minutes >= 0),
  tip text,
  unique (recipe_id, step_number)
);

create table public.recipe_tags (
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  tag_id uuid not null references public.tags(id),
  primary key (recipe_id, tag_id)
);

create table public.ingredient_alternatives (
  id uuid primary key default gen_random_uuid(),
  ingredient_id uuid not null references public.ingredients(id) on delete cascade,
  alternative_ingredient_id uuid not null references public.ingredients(id),
  country_code char(2) references public.countries(code),
  note text not null,
  safety_note text not null,
  source_name text,
  source_url text,
  status public.content_status not null default 'pending_review',
  allergen_reviewed boolean not null default false,
  created_at timestamptz not null default now(),
  check (ingredient_id <> alternative_ingredient_id),
  check (status <> 'published' or allergen_reviewed),
  check (source_url is null or source_url ~ '^https://'),
  unique (ingredient_id, alternative_ingredient_id, country_code)
);

create unique index ingredient_alternatives_global_unique
  on public.ingredient_alternatives (ingredient_id, alternative_ingredient_id)
  where country_code is null;

create table public.partner_stores (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  country_code char(2) not null references public.countries(code),
  website_url text not null check (website_url ~ '^https://'),
  relationship_disclosure text not null default '',
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.ingredient_availability (
  id uuid primary key default gen_random_uuid(),
  ingredient_id uuid not null references public.ingredients(id) on delete cascade,
  country_code char(2) not null references public.countries(code),
  store_id uuid references public.partner_stores(id) on delete set null,
  status public.availability_status not null default 'unknown',
  product_url text check (product_url is null or product_url ~ '^https://'),
  checked_at timestamptz
);

create unique index ingredient_availability_general_unique
  on public.ingredient_availability (ingredient_id, country_code)
  where store_id is null;
create unique index ingredient_availability_store_unique
  on public.ingredient_availability (ingredient_id, country_code, store_id)
  where store_id is not null;

create table public.recipe_media (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  kind public.media_kind not null,
  provider_url text,
  storage_path text,
  alt_text text,
  attribution text,
  license text,
  rights_confirmed boolean not null default false,
  status public.content_status not null default 'pending_review',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (
    (provider_url is not null and provider_url ~ '^https://' and storage_path is null)
    or (provider_url is null and storage_path is not null)
  ),
  check (kind <> 'image' or nullif(trim(alt_text), '') is not null),
  check (status <> 'published' or rights_confirmed),
  check (
    kind <> 'youtube'
    or provider_url like 'https://www.youtube.com/%'
    or provider_url like 'https://youtu.be/%'
  ),
  check (kind <> 'private_video' or storage_path is not null)
);

create table public.recipe_translations (
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  locale text not null check (locale ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
  title text not null,
  subtitle text not null default '',
  description text not null,
  long_description text,
  heritage text not null default '',
  pairing text not null default '',
  secrets text[] not null default '{}',
  instructions jsonb not null default '[]'::jsonb check (jsonb_typeof(instructions) = 'array'),
  status public.content_status not null default 'pending_review',
  reviewed_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (recipe_id, locale),
  check (status <> 'published' or reviewed_by is not null)
);

create table public.chef_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  display_name text not null,
  bio text not null default '',
  country_code char(2) references public.countries(code),
  status public.content_status not null default 'pending_review',
  created_at timestamptz not null default now()
);

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid references auth.users(id) on delete set null,
  name text not null,
  country_code char(2) not null references public.countries(code),
  address text not null,
  website_url text check (website_url is null or website_url ~ '^https://'),
  relationship_disclosure text not null default '',
  status public.content_status not null default 'pending_review',
  last_verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.chef_restaurants (
  chef_id uuid not null references public.chef_profiles(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  description text not null default '',
  status public.content_status not null default 'pending_review',
  primary key (chef_id, restaurant_id)
);

create table public.restaurant_dishes (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  menu_name text,
  last_verified_at timestamptz,
  primary key (restaurant_id, recipe_id)
);

create table public.recipe_comments (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid,
  is_chef_reply boolean not null default false,
  body text not null check (length(trim(body)) between 1 and 5000),
  status public.content_status not null default 'pending_review',
  created_at timestamptz not null default now(),
  unique (id, recipe_id),
  foreign key (parent_id, recipe_id)
    references public.recipe_comments(id, recipe_id) on delete cascade
);

create table public.comment_reports (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.recipe_comments(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (length(trim(reason)) between 3 and 120),
  details text not null default '' check (length(details) <= 2000),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  unique (comment_id, reporter_id)
);

create table public.comment_media (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.recipe_comments(id) on delete cascade,
  storage_path text not null,
  alt_text text not null check (length(trim(alt_text)) between 1 and 500),
  rights_confirmed boolean not null default false,
  status public.content_status not null default 'pending_review',
  created_at timestamptz not null default now(),
  check (status <> 'published' or rights_confirmed)
);

create table public.chef_ratings (
  id uuid primary key default gen_random_uuid(),
  chef_id uuid not null references public.chef_profiles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  unique (chef_id, user_id)
);

create or replace function public.is_editor()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = auth.uid()
      and role in ('editor', 'admin')
  );
$$;

create or replace function public.can_edit_recipe(target_recipe_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select public.is_editor() or exists (
    select 1
    from public.recipes
    where id = target_recipe_id
      and created_by = auth.uid()
      and status in ('draft', 'pending_review')
  );
$$;

revoke all on function public.is_editor() from public;
revoke all on function public.can_edit_recipe(uuid) from public;
grant execute on function public.is_editor() to authenticated;
grant execute on function public.is_editor() to anon;
grant execute on function public.can_edit_recipe(uuid) to authenticated;

alter table public.user_roles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.countries enable row level security;
alter table public.cuisines enable row level security;
alter table public.categories enable row level security;
alter table public.tags enable row level security;
alter table public.category_translations enable row level security;
alter table public.tag_translations enable row level security;
alter table public.cuisine_translations enable row level security;
alter table public.ingredients enable row level security;
alter table public.ingredient_translations enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.recipe_instructions enable row level security;
alter table public.recipe_tags enable row level security;
alter table public.ingredient_alternatives enable row level security;
alter table public.partner_stores enable row level security;
alter table public.ingredient_availability enable row level security;
alter table public.recipe_media enable row level security;
alter table public.recipe_translations enable row level security;
alter table public.chef_profiles enable row level security;
alter table public.restaurants enable row level security;
alter table public.chef_restaurants enable row level security;
alter table public.restaurant_dishes enable row level security;
alter table public.recipe_comments enable row level security;
alter table public.comment_reports enable row level security;
alter table public.comment_media enable row level security;
alter table public.chef_ratings enable row level security;

create policy "users read own role rows" on public.user_roles
  for select to authenticated using (user_id = auth.uid());
create policy "users manage own preferences" on public.user_preferences
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
create policy "active countries are public" on public.countries
  for select to anon, authenticated using (is_active);
create policy "editors manage countries" on public.countries
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy "published cuisines are public" on public.cuisines
  for select to anon, authenticated using (status = 'published');
create policy "editors manage cuisines" on public.cuisines
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy "published categories are public" on public.categories
  for select to anon, authenticated using (status = 'published');
create policy "editors manage categories" on public.categories
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy "published tags are public" on public.tags
  for select to anon, authenticated using (status = 'published');
create policy "editors manage tags" on public.tags
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy "published category translations are public" on public.category_translations
  for select to anon, authenticated
  using (
    status = 'published'
    and exists (select 1 from public.categories c where c.id = category_id and c.status = 'published')
  );
create policy "editors manage category translations" on public.category_translations
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy "published tag translations are public" on public.tag_translations
  for select to anon, authenticated
  using (
    status = 'published'
    and exists (select 1 from public.tags t where t.id = tag_id and t.status = 'published')
  );
create policy "editors manage tag translations" on public.tag_translations
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy "published cuisine translations are public" on public.cuisine_translations
  for select to anon, authenticated
  using (
    status = 'published'
    and exists (select 1 from public.cuisines c where c.id = cuisine_id and c.status = 'published')
  );
create policy "editors manage cuisine translations" on public.cuisine_translations
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy "published ingredients are public" on public.ingredients
  for select to anon, authenticated using (status = 'published');
create policy "editors manage ingredients" on public.ingredients
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy "published ingredient translations are public" on public.ingredient_translations
  for select to anon, authenticated
  using (
    status = 'published'
    and exists (select 1 from public.ingredients i where i.id = ingredient_id and i.status = 'published')
  );
create policy "editors manage ingredient translations" on public.ingredient_translations
  for all to authenticated using (public.is_editor()) with check (public.is_editor());

create policy "published recipes and own drafts are visible" on public.recipes
  for select to anon, authenticated
  using (status = 'published' or created_by = auth.uid() or public.is_editor());
create policy "authors submit recipes for review" on public.recipes
  for insert to authenticated
  with check (
    created_by = auth.uid()
    and status in ('draft', 'pending_review')
    and verification = 'unverified'
    and origin in ('chef', 'user')
  );
create policy "authors edit unreviewed recipes" on public.recipes
  for update to authenticated
  using (created_by = auth.uid() and status in ('draft', 'pending_review'))
  with check (
    created_by = auth.uid()
    and status in ('draft', 'pending_review')
    and verification = 'unverified'
    and origin in ('chef', 'user')
  );
create policy "editors manage recipes" on public.recipes
  for all to authenticated using (public.is_editor()) with check (public.is_editor());

create policy "recipe lines follow recipe visibility" on public.recipe_ingredients
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.recipes r
      where r.id = recipe_id
        and (r.status = 'published' or r.created_by = auth.uid() or public.is_editor())
    )
  );
create policy "recipe authors manage recipe lines" on public.recipe_ingredients
  for all to authenticated
  using (public.can_edit_recipe(recipe_id))
  with check (public.can_edit_recipe(recipe_id));
create policy "recipe instructions follow recipe visibility" on public.recipe_instructions
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.recipes r
      where r.id = recipe_id
        and (r.status = 'published' or r.created_by = auth.uid() or public.is_editor())
    )
  );
create policy "recipe authors manage instructions" on public.recipe_instructions
  for all to authenticated
  using (public.can_edit_recipe(recipe_id))
  with check (public.can_edit_recipe(recipe_id));
create policy "recipe tags follow recipe visibility" on public.recipe_tags
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.recipes r
      where r.id = recipe_id
        and (r.status = 'published' or r.created_by = auth.uid() or public.is_editor())
    )
  );
create policy "recipe authors manage tags" on public.recipe_tags
  for all to authenticated
  using (public.can_edit_recipe(recipe_id))
  with check (public.can_edit_recipe(recipe_id));

create policy "reviewed alternatives are public" on public.ingredient_alternatives
  for select to anon, authenticated using (status = 'published');
create policy "editors manage alternatives" on public.ingredient_alternatives
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy "active stores are public" on public.partner_stores
  for select to anon, authenticated using (is_active);
create policy "editors manage stores" on public.partner_stores
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy "availability is public" on public.ingredient_availability
  for select to anon, authenticated
  using (
    store_id is null
    or exists (select 1 from public.partner_stores s where s.id = store_id and s.is_active)
  );
create policy "editors manage availability" on public.ingredient_availability
  for all to authenticated using (public.is_editor()) with check (public.is_editor());

create policy "approved recipe media is public" on public.recipe_media
  for select to anon, authenticated
  using (
    status = 'published'
    and rights_confirmed
    and kind <> 'private_video'
    and exists (select 1 from public.recipes r where r.id = recipe_id and r.status = 'published')
  );
create policy "recipe authors manage media" on public.recipe_media
  for all to authenticated
  using (public.can_edit_recipe(recipe_id))
  with check (public.can_edit_recipe(recipe_id) and created_by = auth.uid());

create policy "reviewed translations are public" on public.recipe_translations
  for select to anon, authenticated
  using (
    status = 'published'
    and exists (select 1 from public.recipes r where r.id = recipe_id and r.status = 'published')
  );
create policy "editors manage translations" on public.recipe_translations
  for all to authenticated using (public.is_editor()) with check (public.is_editor());

create policy "approved chefs are public" on public.chef_profiles
  for select to anon, authenticated using (status = 'published' or user_id = auth.uid());
create policy "users submit own chef profile" on public.chef_profiles
  for insert to authenticated with check (user_id = auth.uid() and status = 'pending_review');
create policy "chefs edit own pending profile" on public.chef_profiles
  for update to authenticated
  using (user_id = auth.uid() and status = 'pending_review')
  with check (user_id = auth.uid() and status = 'pending_review');
create policy "editors manage chef profiles" on public.chef_profiles
  for all to authenticated using (public.is_editor()) with check (public.is_editor());

create policy "published restaurants are public" on public.restaurants
  for select to anon, authenticated
  using (status = 'published' or owner_user_id = auth.uid() or public.is_editor());
create policy "owners submit restaurants" on public.restaurants
  for insert to authenticated
  with check (owner_user_id = auth.uid() and status = 'pending_review');
create policy "owners edit pending restaurants" on public.restaurants
  for update to authenticated
  using (owner_user_id = auth.uid() and status = 'pending_review')
  with check (owner_user_id = auth.uid() and status = 'pending_review');
create policy "editors manage restaurants" on public.restaurants
  for all to authenticated using (public.is_editor()) with check (public.is_editor());
create policy "published chef restaurant links are public" on public.chef_restaurants
  for select to anon, authenticated
  using (
    status = 'published'
    and exists (select 1 from public.chef_profiles c where c.id = chef_id and c.status = 'published')
    and exists (select 1 from public.restaurants r where r.id = restaurant_id and r.status = 'published')
  );
create policy "editors manage chef restaurant links" on public.chef_restaurants
  for all to authenticated using (public.is_editor()) with check (public.is_editor());

create policy "restaurant dishes follow restaurant visibility" on public.restaurant_dishes
  for select to anon, authenticated
  using (exists (select 1 from public.restaurants r where r.id = restaurant_id and r.status = 'published'));
create policy "editors manage restaurant dishes" on public.restaurant_dishes
  for all to authenticated using (public.is_editor()) with check (public.is_editor());

create policy "approved comments are public" on public.recipe_comments
  for select to anon, authenticated
  using (status = 'published' or user_id = auth.uid() or public.is_editor());
create policy "recipe authors read comments on own recipes" on public.recipe_comments
  for select to authenticated
  using (exists (
    select 1 from public.recipes r
    where r.id = recipe_id and r.created_by = auth.uid()
  ));
create policy "signed-in users submit pending comments" on public.recipe_comments
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'pending_review'
    and exists (select 1 from public.recipes r where r.id = recipe_id and r.status = 'published')
    and (
      not is_chef_reply
      or exists (
        select 1
        from public.chef_profiles c
        join public.recipes r on r.id = recipe_id
        where c.user_id = auth.uid()
          and c.status = 'published'
          and r.created_by = auth.uid()
      )
    )
  );
create policy "users remove own comments" on public.recipe_comments
  for delete to authenticated using (user_id = auth.uid() or public.is_editor());
create policy "editors moderate comments" on public.recipe_comments
  for update to authenticated using (public.is_editor()) with check (public.is_editor());
create policy "users report published comments" on public.comment_reports
  for insert to authenticated
  with check (
    reporter_id = auth.uid()
    and exists (
      select 1 from public.recipe_comments c
      where c.id = comment_id and c.status = 'published'
    )
  );
create policy "users read own reports" on public.comment_reports
  for select to authenticated using (reporter_id = auth.uid() or public.is_editor());
create policy "editors triage reports" on public.comment_reports
  for update to authenticated using (public.is_editor()) with check (public.is_editor());
create policy "users read media attached to own comments" on public.comment_media
  for select to authenticated
  using (
    exists (
      select 1 from public.recipe_comments c
      where c.id = comment_id and c.user_id = auth.uid()
    )
  );
create policy "approved comment media is public" on public.comment_media
  for select to anon, authenticated
  using (
    status = 'published'
    and rights_confirmed
    and exists (
      select 1 from public.recipe_comments c
      where c.id = comment_id and c.status = 'published'
    )
  );
create policy "users submit media with own pending comments" on public.comment_media
  for insert to authenticated
  with check (
    status = 'pending_review'
    and exists (
      select 1 from public.recipe_comments c
      where c.id = comment_id and c.user_id = auth.uid() and c.status = 'pending_review'
    )
  );
create policy "editors moderate comment media" on public.comment_media
  for all to authenticated using (public.is_editor()) with check (public.is_editor());

create policy "users read own ratings" on public.chef_ratings
  for select to authenticated using (user_id = auth.uid() or public.is_editor());
create policy "signed-in users rate approved chefs" on public.chef_ratings
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.chef_profiles c
      where c.id = chef_id
        and c.status = 'published'
        and c.user_id <> auth.uid()
    )
  );
create policy "users update own ratings" on public.chef_ratings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "users remove own ratings" on public.chef_ratings
  for delete to authenticated using (user_id = auth.uid() or public.is_editor());

revoke all on public.user_roles, public.user_preferences, public.countries, public.cuisines,
  public.categories, public.tags, public.category_translations, public.tag_translations,
  public.ingredients, public.recipes, public.recipe_ingredients,
  public.recipe_instructions, public.recipe_tags, public.ingredient_alternatives,
  public.partner_stores, public.ingredient_availability, public.recipe_media,
  public.cuisine_translations, public.ingredient_translations, public.recipe_translations,
  public.chef_profiles, public.restaurants, public.chef_restaurants, public.restaurant_dishes,
  public.recipe_comments, public.comment_reports, public.comment_media, public.chef_ratings
from anon, authenticated;

grant select on public.countries, public.cuisines, public.categories, public.tags,
  public.category_translations, public.tag_translations,
  public.ingredients, public.recipes, public.recipe_ingredients, public.recipe_instructions,
  public.recipe_tags, public.ingredient_alternatives, public.partner_stores,
  public.ingredient_availability, public.recipe_media, public.recipe_translations,
  public.cuisine_translations, public.ingredient_translations, public.chef_profiles,
  public.restaurants, public.chef_restaurants, public.restaurant_dishes, public.recipe_comments,
  public.comment_media to anon;
grant select on public.user_roles, public.user_preferences, public.countries, public.cuisines,
  public.categories, public.tags, public.ingredients, public.recipes, public.recipe_ingredients,
  public.category_translations, public.tag_translations, public.recipe_instructions,
  public.recipe_tags, public.ingredient_alternatives,
  public.partner_stores, public.ingredient_availability, public.recipe_media,
  public.cuisine_translations, public.ingredient_translations, public.recipe_translations,
  public.chef_profiles, public.restaurants, public.chef_restaurants, public.restaurant_dishes,
  public.recipe_comments, public.comment_reports, public.comment_media, public.chef_ratings to authenticated;
grant insert, update, delete on public.countries, public.cuisines, public.categories,
  public.tags, public.category_translations, public.tag_translations, public.ingredients,
  public.recipes, public.recipe_ingredients,
  public.recipe_instructions, public.recipe_tags, public.ingredient_alternatives,
  public.partner_stores, public.ingredient_availability, public.recipe_media,
  public.cuisine_translations, public.ingredient_translations, public.recipe_translations,
  public.user_preferences, public.chef_profiles, public.restaurants, public.chef_restaurants, public.restaurant_dishes,
  public.recipe_comments, public.comment_reports, public.comment_media, public.chef_ratings to authenticated;
