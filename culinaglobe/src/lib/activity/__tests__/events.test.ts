import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACTIVITY_EVENT_TYPES, HeartbeatSchema, MAX_EVENTS_PER_BEAT, cleanPath } from '../events';

const ok = { activeSeconds: 30, events: [{ type: 'page_view', path: '/recipes' }] };

describe('HeartbeatSchema', () => {
  it('accepts a normal heartbeat', () => {
    expect(HeartbeatSchema.safeParse(ok).success).toBe(true);
    expect(
      HeartbeatSchema.safeParse({
        activeSeconds: 0,
        events: [
          {
            type: 'video_progress',
            dishSlug: 'jollof-rice',
            detail: { percent: 50 },
            at: '2026-12-02T10:00:00.000Z',
          },
        ],
        entryPath: '/',
      }).success,
    ).toBe(true);
  });

  it.each([
    ['too many seconds', { ...ok, activeSeconds: 301 }],
    ['negative seconds', { ...ok, activeSeconds: -1 }],
    ['unknown event type', { ...ok, events: [{ type: 'steal_cookies' }] }],
    ['a user id smuggled in', { ...ok, userId: 'someone-else' }],
    ['unknown event field', { ...ok, events: [{ type: 'page_view', email: 'a@b.c' }] }],
    ['bad slug', { ...ok, events: [{ type: 'dish_view', dishSlug: '../../etc' }] }],
    ['external path', { ...ok, events: [{ type: 'page_view', path: 'https://evil.com' }] }],
    ['nested detail', { ...ok, events: [{ type: 'search', detail: { q: { $gt: '' } } }] }],
    [
      'too many events',
      {
        ...ok,
        events: Array.from({ length: MAX_EVENTS_PER_BEAT + 1 }, () => ({ type: 'page_view' })),
      },
    ],
  ])('rejects %s', (_, body) => {
    expect(HeartbeatSchema.safeParse(body).success).toBe(false);
  });
});

describe('cleanPath', () => {
  it('drops query strings and fragments, which may hold search text or tokens', () => {
    expect(cleanPath('/search?q=my+secret')).toBe('/search');
    expect(cleanPath('/auth/confirm#access_token=abc')).toBe('/auth/confirm');
  });
});

describe('event types match the database', () => {
  it('every type the app can send is allowed by the SQL check constraint', () => {
    // The newest migration that (re)defines the constraint is the one in force.
    const sql = readFileSync(
      join(process.cwd(), 'supabase/migrations/20261210000000_app_usage.sql'),
      'utf8',
    );
    const start = sql.indexOf('activity_events_event_type_check check');
    expect(start).toBeGreaterThan(-1);
    const block = sql.slice(start, sql.indexOf(';', start));
    for (const type of ACTIVITY_EVENT_TYPES) expect(block).toContain(`'${type}'`);
  });
});
