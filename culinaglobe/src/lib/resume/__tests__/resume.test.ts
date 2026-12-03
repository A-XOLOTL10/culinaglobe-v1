import { describe, expect, it } from 'vitest';
import {
  MAX_AGE_MS,
  MAX_POINTS,
  MIN_AGE_MS,
  decodeState,
  dismiss,
  emptyResumeState,
  encodeState,
  formatClock,
  pickSuggestion,
  upsertPoint,
  type ResumeState,
} from '../resume';

const NOW = 1_800_000_000_000;
const base = { title: 'Jollof Rice', cuisineKey: 'nigerian', scroll: 0.4 };

function stateWith(...points: Parameters<typeof upsertPoint>[1][]): ResumeState {
  return points.reduce((s, p) => upsertPoint(s, p), emptyResumeState());
}

describe('upsertPoint', () => {
  it('merges updates for the same dish, newest first, counting visits and time', () => {
    let s = upsertPoint(emptyResumeState(), { ...base, slug: 'a', updatedAt: 1, addSeconds: 30 });
    s = upsertPoint(s, { ...base, slug: 'b', updatedAt: 2 });
    s = upsertPoint(s, {
      ...base,
      slug: 'a',
      scroll: 0.7,
      updatedAt: 3,
      addSeconds: 20,
      newVisit: true,
    });
    expect(s.points.map((p) => p.slug)).toEqual(['a', 'b']);
    expect(s.points[0]).toMatchObject({ scroll: 0.7, secondsSpent: 50, visits: 2 });
  });

  it('keeps at most MAX_POINTS dishes, dropping the oldest', () => {
    let s = emptyResumeState();
    for (let i = 0; i < MAX_POINTS + 5; i++) {
      s = upsertPoint(s, { ...base, slug: `dish-${i}`, updatedAt: i });
    }
    expect(s.points).toHaveLength(MAX_POINTS);
    expect(s.points.at(-1)!.slug).toBe('dish-5');
  });

  it('a deliberate return visit cancels an earlier "no thanks"', () => {
    let s = dismiss(stateWith({ ...base, slug: 'a', updatedAt: 1 }), 'a', 2);
    expect(s.dismissed.a).toBe(2);
    s = upsertPoint(s, { ...base, slug: 'a', updatedAt: 3, newVisit: true });
    expect(s.dismissed.a).toBeUndefined();
  });
});

describe('pickSuggestion', () => {
  const at = (minutesAgo: number) => NOW - minutesAgo * 60_000;

  it('offers a dish left half-read', () => {
    const s = stateWith({ ...base, slug: 'a', updatedAt: at(30) });
    expect(pickSuggestion(s, { now: NOW })).toMatchObject({
      kind: 'reading',
      point: { slug: 'a' },
    });
  });

  it('prefers the video when someone stopped part-way through it', () => {
    const s = stateWith({
      ...base,
      slug: 'a',
      scroll: 0.2,
      videoSeconds: 192,
      videoDuration: 600,
      updatedAt: at(30),
    });
    expect(pickSuggestion(s, { now: NOW })?.kind).toBe('video');
  });

  it('says nothing for finished, too-fresh, too-old, dismissed or on-screen dishes', () => {
    const finished = stateWith({ ...base, slug: 'a', scroll: 0.97, updatedAt: at(30) });
    const fresh = stateWith({ ...base, slug: 'a', updatedAt: NOW - MIN_AGE_MS + 1000 });
    const old = stateWith({ ...base, slug: 'a', updatedAt: NOW - MAX_AGE_MS - 1000 });
    const dismissed = dismiss(stateWith({ ...base, slug: 'a', updatedAt: at(30) }), 'a', at(10));
    const onScreen = stateWith({ ...base, slug: 'a', updatedAt: at(30) });
    expect(pickSuggestion(finished, { now: NOW })).toBeNull();
    expect(pickSuggestion(fresh, { now: NOW })).toBeNull();
    expect(pickSuggestion(old, { now: NOW })).toBeNull();
    expect(pickSuggestion(dismissed, { now: NOW })).toBeNull();
    expect(pickSuggestion(onScreen, { now: NOW, currentSlug: 'a' })).toBeNull();
  });

  it('ranks by interest: a dish cooked along for 20 minutes beats a 10-second glance', () => {
    const s = stateWith(
      { ...base, slug: 'loved', updatedAt: at(120), addSeconds: 1200 },
      { ...base, slug: 'glanced', updatedAt: at(60), addSeconds: 10 },
    );
    expect(pickSuggestion(s, { now: NOW })?.point.slug).toBe('loved');
  });
});

describe('compressed storage', () => {
  it('round-trips through gzip (or plain JSON where gzip is unavailable)', async () => {
    const s = stateWith({ ...base, slug: 'a', updatedAt: 5, videoSeconds: 12, videoDuration: 90 });
    const stored = await encodeState(s);
    expect(await decodeState(stored)).toEqual(s);
  });

  it('turns anything unreadable into an empty state instead of throwing', async () => {
    expect(await decodeState(undefined)).toEqual(emptyResumeState());
    expect(await decodeState('not json')).toEqual(emptyResumeState());
    expect(await decodeState('{"version":2}')).toEqual(emptyResumeState());
    expect(await decodeState(new Uint8Array([1, 2, 3]))).toEqual(emptyResumeState());
  });
});

describe('formatClock', () => {
  it('formats video positions', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(192)).toBe('3:12');
    expect(formatClock(3725)).toBe('1:02:05');
  });
});
