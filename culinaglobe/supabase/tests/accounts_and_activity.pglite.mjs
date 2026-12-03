// Security test for the accounts + activity migration, on a real Postgres
// running in-process (PGlite) — no Docker, no Supabase project needed.
//
//   pnpm test:db
//
// It recreates the parts of Supabase the migration relies on (auth.users,
// auth.uid(), the anon / authenticated / service_role roles), runs the
// migration, then tries the attacks: reading other people's rows, passing
// your own age gate, inflating time on site, hijacking a session, reading
// admin reports from the browser.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const db = new PGlite();
const migration = readFileSync(
  process.argv[2] ??
    fileURLToPath(
      new URL('../migrations/20261202000000_accounts_and_activity.sql', import.meta.url),
    ),
  'utf8',
);

// Minimal stand-in for what Supabase provides.
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}',
    created_at timestamptz default now(), last_sign_in_at timestamptz);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  grant usage on schema public to anon, authenticated, service_role;
  grant all on all tables in schema public to service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
`);

try {
  await db.exec(migration);
} catch (e) {
  console.log('MIGRATION ERROR:', e.message, 'pos', e.position);
  process.exit(2);
}
await db.exec(`grant all on all tables in schema public to service_role;`);

let pass = 0,
  fail = 0;
const ok = (cond, name) => {
  cond ? pass++ : fail++;
  console.log(cond ? '  ✓' : '  ✗', name);
};
async function expectError(sql, name) {
  try {
    await db.exec(sql);
    ok(false, name + ' (no error)');
  } catch (e) {
    ok(true, name + ' → ' + e.message.split('\n')[0].slice(0, 70));
  }
  await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);");
}
const as = (role, uid) =>
  `set role ${role}; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false);`;
const reset = `reset role; select set_config('request.jwt.claim.sub', '', false);`;

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
const S = '33333333-3333-3333-3333-333333333333';
const V = '44444444-4444-4444-4444-444444444444';
const V2 = '55555555-5555-5555-5555-555555555555';

console.log('profiles');
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values
  ('${A}', 'a@x.com', '{"full_name":"Ada Obi","avatar_url":"https://lh3.googleusercontent.com/a"}'),
  ('${B}', 'b@x.com', '{"name":"Bola","picture":"javascript:alert(1)"}');`);
let r = await db.query(`select id, display_name, avatar_url from public.profiles order by id`);
ok(r.rows.length === 2, 'trigger creates a profile per new user');
ok(
  r.rows[0].display_name === 'Ada Obi' && r.rows[0].avatar_url.startsWith('https://'),
  'Google name + photo copied',
);
ok(r.rows[1].avatar_url === null, 'non-https avatar is dropped');

await db.exec(as('authenticated', A));
r = await db.query(`select id from public.profiles`);
ok(r.rows.length === 1 && r.rows[0].id === A, 'user A sees only their own profile');
await db.exec(`update public.profiles set display_name = 'Ada' where id = '${B}'`);
await db.exec(reset);
r = await db.query(`select display_name from public.profiles where id = '${B}'`);
ok(r.rows[0].display_name === 'Bola', 'user A cannot change user B');
await expectError(
  as('authenticated', A) + `update public.profiles set age_confirmed_at = now() where id = '${A}'`,
  'user cannot pass their own age gate',
);
await db.exec(
  as('authenticated', A) +
    `update public.profiles set display_name = 'Ada O.', analytics_consent = true where id = '${A}'`,
);
await db.exec(reset);
r = await db.query(`select display_name, analytics_consent from public.profiles where id = '${A}'`);
ok(
  r.rows[0].display_name === 'Ada O.' && r.rows[0].analytics_consent === true,
  'user can edit name + consent',
);
await expectError(as('anon') + `select * from public.profiles`, 'anon cannot read profiles');
await expectError(
  as('authenticated', A) + `insert into public.profiles (id) values (gen_random_uuid())`,
  'user cannot insert profiles',
);

console.log('activity');
await expectError(
  as('authenticated', A) +
    `select public.record_activity('${S}','${V}','${A}',30,'mobile','iOS','Safari','NG','/',null)`,
  'browser role cannot call record_activity',
);
await expectError(
  as('anon') + `insert into public.visit_sessions (id, visitor_id) values ('${S}','${V}')`,
  'anon cannot insert sessions',
);
await expectError(
  as('authenticated', A) +
    `insert into public.activity_events (session_id, event_type) values ('${S}','page_view')`,
  'user cannot insert events directly',
);

await db.exec(`set role service_role;`);
await db.query(
  `select public.record_activity($1,$2,$3,30,'mobile','iOS','Mobile Safari','NG','/recipes/jollof-rice',$4::jsonb)`,
  [
    S,
    V,
    null,
    JSON.stringify([
      { type: 'page_view', path: '/recipes/jollof-rice' },
      { type: 'dish_view', path: '/recipes/jollof-rice', dishSlug: 'jollof-rice' },
    ]),
  ],
);
r = await db.query(
  `select active_seconds, page_views, user_id from public.visit_sessions where id = '${S}'`,
);
ok(
  r.rows[0].active_seconds === 30 && r.rows[0].page_views === 1 && r.rows[0].user_id === null,
  'first beat credits 30 s and 1 page view (anonymous)',
);

// Inflation attempt: immediately claim 300 s more — only ~10 s really passed.
await db.query(
  `select public.record_activity($1,$2,$3,300,'mobile','iOS','Mobile Safari','NG','/',$4::jsonb)`,
  [S, V, A, '[]'],
);
r = await db.query(`select active_seconds, user_id from public.visit_sessions where id = '${S}'`);
ok(
  r.rows[0].active_seconds <= 41,
  `time inflation clamped (now ${r.rows[0].active_seconds}s, not 330s)`,
);
ok(r.rows[0].user_id === A, 'session attaches to the user once they sign in');

await expectError(
  `set role service_role; select public.record_activity('${S}','${V2}',null,10,'desktop',null,null,null,'/','[]')`,
  'another visitor cannot hijack a session id',
);
await expectError(
  `set role service_role; select public.record_activity('${S}','${V}',null,10,'desktop',null,null,null,'/','[{"type":"hack"}]')`,
  'unknown event type rejected',
);
await expectError(
  `set role service_role; select public.record_activity('${S}','${V}',null,10,'desktop',null,null,null,'/','[{"type":"dish_view","dishSlug":"../etc"}]')`,
  'bad dish slug rejected',
);
const many = JSON.stringify(Array.from({ length: 51 }, () => ({ type: 'page_view' })));
await expectError(
  `set role service_role; select public.record_activity('${S}','${V}',null,10,'desktop',null,null,null,'/','${many}')`,
  'more than 50 events rejected',
);
await db.exec('reset role;');

await db.exec(as('authenticated', A));
r = await db.query(`select count(*)::int n from public.activity_events`);
ok(r.rows[0].n === 0, 'events recorded while anonymous stay unlinked (A sees 0)');
r = await db.query(`select count(*)::int n from public.visit_sessions`);
ok(r.rows[0].n === 1, 'A sees their own session');
await db.exec(as('authenticated', B));
r = await db.query(`select count(*)::int n from public.visit_sessions`);
ok(r.rows[0].n === 0, "B cannot see A's session");
await db.exec(reset);

console.log('admin');
await expectError(
  as('authenticated', A) + `select * from admin.user_engagement`,
  'users cannot read admin reports',
);
await expectError(
  as('anon') + `select * from admin.platform_summary`,
  'anon cannot read admin reports',
);
r = await db.query(
  `select email, sessions, total_minutes, avg_minutes_per_session, usual_device from admin.user_engagement order by email`,
);
console.log('   ', JSON.stringify(r.rows));
ok(
  Number(r.rows[0].sessions) === 1 && r.rows[0].usual_device === 'mobile',
  'user_engagement works',
);
for (const v of ['daily_engagement', 'platform_summary', 'dish_interest', 'device_mix']) {
  r = await db.query(`select * from admin.${v}`);
  ok(Array.isArray(r.rows), `admin.${v} runs (${r.rows.length} rows)`);
}

console.log('deletion');
await db.exec(`delete from auth.users where id = '${A}'`);
r = await db.query(
  `select (select count(*) from public.profiles where id='${A}')::int p, (select count(*) from public.visit_sessions where user_id='${A}')::int s`,
);
ok(r.rows[0].p === 0 && r.rows[0].s === 0, 'deleting an account removes profile + sessions');
await db.exec(`set role service_role; select public.prune_activity(); reset role;`);
ok(true, 'prune_activity runs');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
