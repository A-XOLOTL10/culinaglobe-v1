begin;

select plan(17);

select is(
  (
    select count(*)::integer
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in (
        'user_roles', 'user_preferences', 'countries', 'cuisines', 'categories', 'tags',
        'category_translations', 'tag_translations', 'cuisine_translations', 'ingredients',
        'ingredient_translations', 'recipes', 'recipe_ingredients',
        'recipe_instructions', 'recipe_tags',
        'ingredient_alternatives', 'partner_stores', 'ingredient_availability',
        'recipe_media', 'recipe_translations', 'chef_profiles', 'restaurants', 'chef_restaurants',
        'restaurant_dishes', 'recipe_comments', 'comment_reports', 'comment_media', 'chef_ratings'
      )
  ),
  28,
  'foundation tables exist'
);

select is(
  (
    select count(*)::integer
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in (
        'user_roles', 'user_preferences', 'countries', 'cuisines', 'categories', 'tags',
        'category_translations', 'tag_translations', 'cuisine_translations', 'ingredients',
        'ingredient_translations', 'recipes', 'recipe_ingredients',
        'recipe_instructions', 'recipe_tags',
        'ingredient_alternatives', 'partner_stores', 'ingredient_availability',
        'recipe_media', 'recipe_translations', 'chef_profiles', 'restaurants', 'chef_restaurants',
        'restaurant_dishes', 'recipe_comments', 'comment_reports', 'comment_media', 'chef_ratings'
      )
      and c.relrowsecurity
  ),
  28,
  'row-level security is enabled on every foundation table'
);

select ok(has_table_privilege('anon', 'public.recipes', 'SELECT'), 'visitors can query recipes');
select ok(not has_table_privilege('anon', 'public.recipes', 'INSERT'), 'visitors cannot insert recipes');
select ok(has_table_privilege('anon', 'public.recipe_comments', 'SELECT'), 'visitors can query moderated comments');
select ok(not has_table_privilege('anon', 'public.recipe_comments', 'INSERT'), 'visitors cannot post comments');
select ok(not has_table_privilege('authenticated', 'public.user_roles', 'INSERT'), 'users cannot grant themselves roles');
select ok(has_function_privilege('anon', 'public.is_editor()', 'EXECUTE'), 'public read policies can safely call the role predicate');
select ok(not has_table_privilege('anon', 'public.user_preferences', 'SELECT'), 'visitor preferences are private');
select ok(not has_table_privilege('anon', 'public.comment_media', 'INSERT'), 'visitors cannot upload comment media');
select ok(not has_table_privilege('anon', 'public.comment_reports', 'SELECT'), 'comment reports are private');
select ok(not has_table_privilege('anon', 'public.comment_reports', 'INSERT'), 'visitors cannot submit reports');
select ok(
  exists (
    select 1
    from pg_constraint
    where conrelid = 'public.recipes'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%rights_confirmed%'
  ),
  'recipe publication requires confirmed content rights'
);
select ok(
  exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'recipe_comments'
      and policyname = 'recipe authors read comments on own recipes'
  ),
  'recipe authors can read community comments'
);
select ok(
  exists (
    select 1
    from pg_constraint
    where conrelid = 'public.ingredient_alternatives'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%allergen_reviewed%'
  ),
  'publishing an ingredient alternative requires allergen review'
);
select ok(
  exists (
    select 1
    from pg_constraint
    where conrelid = 'public.recipe_translations'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%reviewed_by%'
  ),
  'publishing a recipe translation requires review'
);
select is(
  (
    select count(*)::integer
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relname = any (array[
        'user_roles', 'user_preferences', 'countries', 'cuisines', 'categories', 'tags',
        'category_translations', 'tag_translations', 'cuisine_translations', 'ingredients',
        'ingredient_translations', 'recipes', 'recipe_ingredients', 'recipe_instructions',
        'recipe_tags', 'ingredient_alternatives', 'partner_stores', 'ingredient_availability',
        'recipe_media', 'recipe_translations', 'chef_profiles', 'restaurants', 'chef_restaurants',
        'restaurant_dishes', 'recipe_comments', 'comment_reports', 'comment_media', 'chef_ratings'
      ])
      and (
        has_table_privilege('anon', c.oid, 'INSERT')
        or has_table_privilege('anon', c.oid, 'UPDATE')
        or has_table_privilege('anon', c.oid, 'DELETE')
      )
  ),
  0,
  'anonymous visitors have no write privileges on foundation tables'
);

select * from finish();
rollback;
