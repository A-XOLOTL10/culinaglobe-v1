// Security test for the dish_videos migration on a real Postgres (PGlite).
//   pnpm test:db
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const db = new PGlite();
const sql = readFileSync(
  fileURLToPath(new URL('../migrations/20261203000000_dish_videos.sql', import.meta.url)),
  'utf8',
);

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
`);
await db.exec(sql);

let pass = 0;
let fail = 0;
const ok = (cond, name) => {
  cond ? pass++ : fail++;
  console.log(cond ? '  ✓' : '  ✗', name);
};
async function rejects(statement, name) {
  try {
    await db.exec(statement);
    ok(false, `${name} (no error)`);
  } catch (e) {
    ok(true, `${name} → ${e.message.split('\n')[0].slice(0, 60)}`);
  }
  await db.exec('reset role;');
}

const row = (id, status, extra = '') =>
  `('jollof-rice', '${id}', 'Jollof Rice recipe', 'UC1', 'Chef A', 600, '${status}'${extra})`;

console.log('dish_videos');
await db.exec(`set role service_role;
  insert into public.dish_videos (dish_slug, youtube_id, title, channel_id, channel_title, duration_seconds, status)
  values ${row('aaaaaaaaaaa', 'approved')}, ${row('bbbbbbbbbbb', 'candidate')}, ${row('ccccccccccc', 'rejected')};
  reset role;`);
ok(true, 'the finder (service role) can insert candidates');

await db.exec('set role anon;');
let r = await db.query(`select youtube_id, title, chapters from public.dish_videos`);
ok(
  r.rows.length === 1 && r.rows[0].youtube_id === 'aaaaaaaaaaa',
  'the public sees approved videos only',
);
await rejects(
  `set role anon; select review_note from public.dish_videos`,
  'review notes are not public',
);
await rejects(
  `set role anon; select * from public.dish_videos`,
  'select * is refused (columns are allow-listed)',
);
await rejects(
  `set role authenticated; update public.dish_videos set status = 'approved'`,
  'signed-in users cannot approve videos',
);
await rejects(
  `set role anon; insert into public.dish_videos (dish_slug, youtube_id, title, channel_id, channel_title, duration_seconds, status) values ${row('ddddddddddd', 'approved')}`,
  'the public cannot insert',
);

await rejects(
  `set role service_role; insert into public.dish_videos (dish_slug, youtube_id, title, channel_id, channel_title, duration_seconds) values ('jollof-rice', 'not-an-id', 't', 'c', 'c', 60)`,
  'malformed YouTube ids are rejected',
);
await rejects(
  `set role service_role; insert into public.dish_videos (dish_slug, youtube_id, title, channel_id, channel_title, duration_seconds, thumbnail_url) values ('jollof-rice', 'eeeeeeeeeee', 't', 'c', 'c', 60, 'https://evil.com/x.jpg')`,
  'thumbnails only from YouTube’s image host',
);
await rejects(
  `set role service_role; update public.dish_videos set is_primary = true where dish_slug = 'jollof-rice'`,
  'only one primary video per dish',
);

await db.exec(
  `set role service_role; update public.dish_videos set status = 'approved' where youtube_id = 'bbbbbbbbbbb'; reset role;`,
);
r = await db.query(`select reviewed_at from public.dish_videos where youtube_id = 'bbbbbbbbbbb'`);
ok(r.rows[0].reviewed_at !== null, 'approving stamps reviewed_at');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
