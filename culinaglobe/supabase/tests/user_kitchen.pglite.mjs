// Security test for the user_kitchen migration on a real Postgres (PGlite).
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
// Run after the accounts migration, as in production (it creates the admin schema).
await db.exec(file('20261202000000_accounts_and_activity.sql'));
await db.exec(file('20261203010000_user_kitchen.sql'));

let pass = 0;
let fail = 0;
const ok = (cond, name) => {
  cond ? pass++ : fail++;
  console.log(cond ? '  ✓' : '  ✗', name);
};
const as = (uid) =>
  `set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`;
const reset = `reset role; select set_config('request.jwt.claim.sub', '', false);`;
async function rejects(sql, name) {
  try {
    await db.exec(sql);
    ok(false, `${name} (no error)`);
  } catch (e) {
    ok(true, `${name} → ${e.message.split('\n')[0].slice(0, 60)}`);
  }
  await db.exec(reset);
}

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
await db.exec(
  `insert into auth.users (id, email) values ('${A}', 'a@x.com'), ('${B}', 'b@x.com');`,
);

console.log('saved recipes');
await db.exec(
  as(A) +
    `insert into public.user_saved_recipes (dish_slug) values ('jollof-rice'), ('egusi-soup');` +
    reset,
);
await db.exec(
  as(B) + `insert into public.user_saved_recipes (dish_slug) values ('ramen');` + reset,
);
await db.exec(as(A));
let r = await db.query(`select dish_slug from public.user_saved_recipes order by dish_slug`);
ok(
  r.rows.map((x) => x.dish_slug).join() === 'egusi-soup,jollof-rice',
  'user A sees only their own saves',
);
await db.exec(`delete from public.user_saved_recipes where dish_slug = 'ramen'`);
await db.exec(reset);
r = await db.query(`select count(*)::int n from public.user_saved_recipes where user_id = '${B}'`);
ok(r.rows[0].n === 1, "user A cannot delete user B's saves");
await rejects(
  as(A) + `insert into public.user_saved_recipes (user_id, dish_slug) values ('${B}', 'x')`,
  "user A cannot save into B's account",
);
await rejects(
  as(A) + `insert into public.user_saved_recipes (dish_slug) values ('../hack')`,
  'bad dish slug rejected',
);
await rejects(
  `set role anon; select * from public.user_saved_recipes`,
  'signed-out visitors cannot read saves',
);

console.log('shopping list');
await db.exec(
  as(A) +
    `insert into public.user_shopping_lists (items) values ('[{"id":"1"}]'); update public.user_shopping_lists set items = '[{"id":"1"},{"id":"2"}]';` +
    reset,
);
r = await db.query(
  `select jsonb_array_length(items) n, updated_at > now() - interval '1 minute' fresh from public.user_shopping_lists where user_id = '${A}'`,
);
ok(
  r.rows[0].n === 2 && r.rows[0].fresh,
  'user can create and update their list (updated_at stamped)',
);
await db.exec(as(B));
r = await db.query(`select count(*)::int n from public.user_shopping_lists`);
ok(r.rows[0].n === 0, "user B cannot see A's list");
await db.exec(`update public.user_shopping_lists set items = '[]' where user_id = '${A}'`);
await db.exec(reset);
r = await db.query(
  `select jsonb_array_length(items) n from public.user_shopping_lists where user_id = '${A}'`,
);
ok(r.rows[0].n === 2, "user B cannot change A's list");
await rejects(
  as(A) + `update public.user_shopping_lists set items = '{"not":"array"}'`,
  'list must be an array',
);
const huge = JSON.stringify(Array.from({ length: 501 }, (_, i) => ({ id: String(i) })));
await rejects(
  as(A) + `update public.user_shopping_lists set items = '${huge}'`,
  'more than 500 items rejected',
);

console.log('preferences');
await db.exec(
  as(A) +
    `insert into public.user_food_preferences (loved_cuisines, spice) values ('{nigerian,thai}', 'hot');` +
    reset,
);
await rejects(
  as(A) + `update public.user_food_preferences set spice = 'volcanic'`,
  'invalid spice level rejected',
);
const cols = await db.query(
  `select column_name from information_schema.columns where table_name = 'user_food_preferences'`,
);
ok(
  !cols.rows.some((c) => /allerg|diet|need|health|medical/.test(c.column_name)),
  'no health columns exist in the account',
);

console.log('deletion + admin');
r = await db.query(`select dish_slug, saves from admin.most_saved_dishes order by dish_slug`);
ok(r.rows.length === 3, 'admin.most_saved_dishes report works');
await rejects(
  as(A) + `select * from admin.most_saved_dishes`,
  'users cannot read the admin report',
);
await db.exec(`delete from auth.users where id = '${A}'`);
r = await db.query(`select
  (select count(*) from public.user_saved_recipes where user_id = '${A}')::int s,
  (select count(*) from public.user_shopping_lists where user_id = '${A}')::int l,
  (select count(*) from public.user_food_preferences where user_id = '${A}')::int p`);
ok(
  r.rows[0].s + r.rows[0].l + r.rows[0].p === 0,
  'deleting the account deletes saves, list and preferences',
);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
