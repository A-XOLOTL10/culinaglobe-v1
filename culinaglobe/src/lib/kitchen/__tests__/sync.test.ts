import { describe, expect, it } from 'vitest';
import { chooseList, mergeSaved, savedDiff } from '../sync';
import {
  appPageNeedsAccount,
  shouldNudge,
  NUDGE_SNOOZE_MS,
  type NudgeInput,
} from '../../auth/gate';
import type { GuestShoppingItem } from '@/lib/data/guest/schema';

const item = (id: string): GuestShoppingItem => ({
  id,
  displayName: id,
  isChecked: false,
  aisle: 'produce',
  sources: [{ recipeSlug: 'jollof-rice', recipeTitle: 'Jollof Rice', servings: 4 }],
});

describe('kitchen sync at sign-in', () => {
  it('keeps every saved recipe from both sides, without duplicates', () => {
    expect(mergeSaved(['a', 'b'], ['b', 'c'])).toEqual(['a', 'b', 'c']);
  });

  it('picks one shopping list instead of adding them (no doubled quantities)', () => {
    const device = { items: [item('rice')], updatedAt: '2026-12-03T10:00:00Z' };
    const account = { items: [item('pepper')], updatedAt: '2026-12-01T10:00:00Z' };
    expect(chooseList(device, account)).toBe('device'); // device is newer
    expect(chooseList({ ...device, updatedAt: '2026-11-01T00:00:00Z' }, account)).toBe('account');
  });

  it('an empty side always loses, and identical lists need no write', () => {
    const full = { items: [item('rice')], updatedAt: '2026-01-01T00:00:00Z' };
    const empty = { items: [], updatedAt: '2026-12-31T00:00:00Z' };
    expect(chooseList(empty, full)).toBe('account');
    expect(chooseList(full, null)).toBe('device');
    expect(chooseList(full, { ...full, updatedAt: '2026-06-01T00:00:00Z' })).toBe('same');
    expect(chooseList(empty, null)).toBe('same');
  });

  it('turns save/unsave changes into rows to add and remove', () => {
    expect(savedDiff(['a', 'b'], ['b', 'c'])).toEqual({ add: ['c'], remove: ['a'] });
  });
});

describe('sign-up suggestion', () => {
  const now = 1_800_000_000_000;
  const base: NudgeInput = {
    signedOut: true,
    pathname: '/recipes',
    shownThisVisit: false,
    snoozedAt: null,
    firstScrollAt: now - 10_000,
    now,
  };

  it('appears 10 seconds after the visitor starts scrolling', () => {
    expect(shouldNudge(base)).toBe(true);
    expect(shouldNudge({ ...base, firstScrollAt: now - 9_000 })).toBe(false);
    expect(shouldNudge({ ...base, firstScrollAt: null })).toBe(false); // never scrolled
  });

  it('never appears for signed-in users or twice in a visit', () => {
    expect(shouldNudge({ ...base, signedOut: false })).toBe(false);
    expect(shouldNudge({ ...base, shownThisVisit: true })).toBe(false);
  });

  it('stays quiet on sign-in, legal, account and staff pages', () => {
    for (const p of ['/sign-in', '/privacy', '/terms', '/welcome', '/account', '/admin/videos']) {
      expect(shouldNudge({ ...base, pathname: p })).toBe(false);
    }
  });

  it('"Not now" hides it until the next day', () => {
    expect(shouldNudge({ ...base, snoozedAt: now - 1000 })).toBe(false);
    expect(shouldNudge({ ...base, snoozedAt: now - NUDGE_SNOOZE_MS - 1 })).toBe(true);
  });
});

describe('the installed app needs an account', () => {
  it('locks every page except sign-in, legal and offline', () => {
    for (const p of ['/', '/recipes/egusi-soup', '/saved', '/search']) {
      expect(appPageNeedsAccount(p)).toBe(true);
    }
    for (const p of ['/sign-in', '/auth/callback', '/welcome', '/privacy', '/terms', '/offline']) {
      expect(appPageNeedsAccount(p)).toBe(false);
    }
  });
});
