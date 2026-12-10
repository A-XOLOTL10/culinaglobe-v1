// Security test for the hardening migration on a real Postgres (PGlite).
//   pnpm test:db
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const db = new PGlite();
const file = (name) =>
  readFileSync(fileURLToPath(new URL(`../migrations/${name}`, import.meta.url)), 'utf8');

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}',
    created_at timestamptz default now(), last_sign_in_at timestamptz);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  grant usage on schema public to anon, authenticated, service_role;
`);
// Same order as production.
for (const m of [
  '20261202000000_accounts_and_activity.sql',
  '20261203000000_dish_videos.sql',
  '20261203010000_user_kitchen.sql',
  '20261208000000_security_hardening.sql',
]) {
  await db.exec(file(m));
}
// Running it twice must be harmless.
await db.exec(file('20261208000000_security_hardening.sql'));

let pass = 0;
let fail = 0;
const ok = (cond, name) => {
  cond ? pass++ : fail++;
  console.log(cond ? '  ✓' : '  ✗', name);
};
const can = async (role, fn) =>
  (await db.query(`select has_function_privilege('${role}', '${fn}', 'execute') as x`)).rows[0].x;

console.log('functions');
for (const fn of [
  'public.touch_updated_at()',
  'public.dish_videos_stamp_review()',
  'public.limit_saved_recipes()',
  'public.handle_new_user()',
  'public.prune_activity()',
  'public.record_activity(uuid, uuid, uuid, integer, text, text, text, text, text, jsonb)',
]) {
  ok(!(await can('anon', fn)), `visitors cannot call ${fn.split('(')[0]}`);
  ok(!(await can('authenticated', fn)), `signed-in users cannot call ${fn.split('(')[0]}`);
}
ok(
  await can(
    'service_role',
    'public.record_activity(uuid, uuid, uuid, integer, text, text, text, text, text, jsonb)',
  ),
  'the server can still record activity',
);
ok(await can('service_role', 'public.prune_activity()'), 'the server can still prune activity');

console.log('things created later start private');
await db.exec(`
  create function public.later_fn() returns int language sql as $$ select 1 $$;
  create table public.later_table (id int);
`);
ok(!(await can('anon', 'public.later_fn()')), 'a new function is not callable by visitors');
ok(!(await can('authenticated', 'public.later_fn()')), 'a new function is not callable by users');
let r = await db.query(
  `select has_table_privilege('anon', 'public.later_table', 'select') a,
          has_table_privilege('authenticated', 'public.later_table', 'select') b`,
);
ok(!r.rows[0].a && !r.rows[0].b, 'a new table is not readable through the API');

console.log('triggers still work');
const U = '33333333-3333-3333-3333-333333333333';
await db.exec(`insert into auth.users (id, email) values ('${U}', 'u@x.com')`);
r = await db.query(`select count(*)::int n from public.profiles where id = '${U}'`);
ok(r.rows[0].n === 1, 'signing up still creates a profile');
await db.exec(
  `set role authenticated; select set_config('request.jwt.claim.sub', '${U}', false);
   insert into public.user_saved_recipes (dish_slug) values ('egusi-soup');
   reset role;`,
);
r = await db.query(`select count(*)::int n from public.user_saved_recipes where user_id = '${U}'`);
ok(r.rows[0].n === 1, 'a signed-in user can still save a recipe (limit trigger runs)');

console.log('schema');
r = await db.query(
  `select has_schema_privilege('anon', 'public', 'create') a,
          has_schema_privilege('anon', 'admin', 'usage') b,
          has_schema_privilege('authenticated', 'admin', 'usage') c`,
);
ok(!r.rows[0].a, 'visitors cannot create objects');
ok(!r.rows[0].b && !r.rows[0].c, 'nobody outside the server can reach the admin reports');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
