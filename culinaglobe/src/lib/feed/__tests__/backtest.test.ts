import { describe, expect, it } from 'vitest';
import { emptyFoodProfile } from '@/lib/profile/foodProfile';
import { buildFeed } from '../shelves';
import type { InteractionEvent } from '../taste';
import { CUISINES, seededRandom, syntheticCatalogue } from './synthetic';

/**
 * BACKTEST — "does the feed actually learn what people like?"
 *
 * There are no real users yet, so we simulate them. Each simulated user
 * secretly loves two cuisines. They see the feed, open and save dishes from
 * those cuisines far more often than others, and the feed only ever sees the
 * clicks — never the secret. After a few visits we check how much of their
 * "For you" shelf comes from their secret favourites, compared with a feed
 * that just shows the most popular dishes.
 *
 * With 20 cuisines, chance is 2/20 = 10%. Popularity alone stays near that.
 * The test fails if personalisation does not clearly beat it, so a change to
 * the ranking that quietly stops it learning cannot be merged.
 *
 * The same harness is what we will replay REAL logged activity through once
 * it exists (TEST-PLAN.md §9).
 */

const now = new Date('2026-11-25T12:00:00.000Z');
const USERS = 40;
const VISITS = 5;
const dishes = syntheticCatalogue(10_000, 7);

function simulateUser(seed: number) {
  const r = seededRandom(seed);
  const favourites = new Set([CUISINES[seed % 20]!, CUISINES[(seed * 7 + 3) % 20]!]);
  const profile = { ...emptyFoodProfile(now), personalise: true };
  const events: InteractionEvent[] = [];

  for (let visit = 0; visit < VISITS; visit++) {
    const at = new Date(now.getTime() - (VISITS - visit) * 86_400_000).toISOString();
    const feed = buildFeed({ dishes, profile, events, country: 'NG', now });
    for (const { dish } of feed.shelves.flatMap((s) => s.items)) {
      events.push({ type: 'impression', slug: dish.slug, at });
      const likes = favourites.has(dish.cuisineSlug);
      if (r() < (likes ? 0.6 : 0.05)) {
        events.push({ type: 'open', slug: dish.slug, at });
        if (likes && r() < 0.5) events.push({ type: 'save', slug: dish.slug, at });
      }
    }
  }

  const final = buildFeed({ dishes, profile, events, country: 'NG', now });
  const forYou = final.shelves.find((s) => s.id === 'for_you')?.items ?? [];
  const precision = forYou.filter((i) => favourites.has(i.dish.cuisineSlug)).length / 12;

  const popular = [...dishes].sort((a, b) => b.popularity - a.popularity).slice(0, 12);
  const baseline = popular.filter((d) => favourites.has(d.cuisineSlug)).length / 12;

  return { precision, baseline };
}

describe('feed backtest (simulated users, 10,000 dishes)', () => {
  it('learns each user’s favourite cuisines from clicks alone', () => {
    const results = Array.from({ length: USERS }, (_, i) => simulateUser(i + 1));
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const personalised = mean(results.map((r) => r.precision));
    const baseline = mean(results.map((r) => r.baseline));

    console.info(
      `backtest: "For you" precision ${(personalised * 100).toFixed(0)}% vs popularity ${(baseline * 100).toFixed(0)}% (chance 10%)`,
    );
    expect(personalised).toBeGreaterThan(0.45);
    expect(personalised).toBeGreaterThan(baseline * 3);
  }, 60_000);

  it('builds a 10,000-dish feed fast enough for the main thread budget', () => {
    const events: InteractionEvent[] = dishes.slice(0, 2000).map((d) => ({
      type: 'open',
      slug: d.slug,
      at: now.toISOString(),
    }));
    const profile = { ...emptyFoodProfile(now), personalise: true, allergens: ['peanut' as const] };
    buildFeed({ dishes, profile, events, now }); // warm-up
    const start = performance.now();
    buildFeed({ dishes, profile, events, country: 'NG', now });
    const ms = performance.now() - start;
    console.info(`backtest: 10,000 dishes + 2,000 events ranked in ${ms.toFixed(1)} ms`);
    // Generous ceiling for slow CI machines; the Web Worker keeps it off the UI thread anyway.
    expect(ms).toBeLessThan(400);
  });
});
