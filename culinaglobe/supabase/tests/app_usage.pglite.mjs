// Test for the app-usage migration on a real Postgres (PGlite).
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
for (const m of [
  '20261202000000_accounts_and_activity.sql',
  '20261203000000_dish_videos.sql',
  '20261203010000_user_kitchen.sql',
  '20261208000000_security_hardening.sql',
  '20261210000000_app_usage.sql',
]) {
  await db.exec(file(m));
}
await db.exec(file('20261210000000_app_usage.sql')); // running twice is harmless

let pass = 0;
let fail = 0;
const ok = (cond, name) => {
  cond ? pass++ : fail++;
  console.log(cond ? '  ✓' : '  ✗', name);
};

const U = '44444444-4444-4444-4444-444444444444';
const S = '55555555-5555-5555-5555-555555555555';
const V = '66666666-6666-6666-6666-666666666666';
await db.exec(`insert into auth.users (id, email) values ('${U}', 'app@x.com')`);

console.log('recording app use');
await db.query(
  `select public.record_activity($1, $2, $3, 10, 'mobile', 'iOS', 'Mobile Safari', 'NG', '/', $4::jsonb)`,
  [
    S,
    V,
    U,
    JSON.stringify([
      { type: 'app_installed', path: '/' },
      { type: 'app_opened', path: '/' },
      { type: 'page_view', path: '/' },
    ]),
  ],
);
let r = await db.query(
  `select count(*)::int n from public.activity_events where event_type in ('app_installed', 'app_opened')`,
);
ok(r.rows[0].n === 2, 'app_installed and app_opened are accepted');

try {
  await db.query(
    `select public.record_activity($1, $2, $3, 0, 'mobile', null, null, null, null, $4::jsonb)`,
    [S, V, U, JSON.stringify([{ type: 'not_a_real_event' }])],
  );
  ok(false, 'unknown event types are still refused (no error)');
} catch {
  ok(true, 'unknown event types are still refused');
}

console.log('reports');
r = await db.query(`select * from admin.app_users`);
ok(r.rows.length === 1 && r.rows[0].email === 'app@x.com', 'app_users lists the account');
ok(
  r.rows[0].installed_at !== null && Number(r.rows[0].app_visits_30d) === 1,
  'with install time and visits',
);
ok(r.rows[0].usual_os === 'iOS', 'and the device it uses');
r = await db.query(`select * from admin.app_daily`);
ok(
  Number(r.rows[0].installs) === 1 && Number(r.rows[0].app_users) === 1,
  'app_daily counts per day',
);

console.log('privacy');
r = await db.query(
  `select has_table_privilege('anon', 'admin.app_users', 'select') a,
          has_table_privilege('authenticated', 'admin.app_users', 'select') b,
          has_schema_privilege('authenticated', 'admin', 'usage') c`,
);
ok(!r.rows[0].a && !r.rows[0].b && !r.rows[0].c, 'visitors and users cannot read the app reports');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
