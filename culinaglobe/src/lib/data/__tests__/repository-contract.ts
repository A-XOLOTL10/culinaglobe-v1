import { describe, expect, it } from 'vitest';
import type { Repositories } from '../repositories';

/**
 * The contract every adapter must satisfy (ADR-020).
 *
 * This file is deliberately storage-agnostic: it imports no seed data, no
 * Supabase client, nothing concrete. V1 runs it against the local adapter. When
 * the Supabase adapter arrives in V2 it runs against exactly this suite, and
 * the swap is only safe once it passes. That is the whole point of the
 * repository boundary — without a shared suite, "it implements the interface"
 * only means the types line up.
 */
export function runRepositoryContract(name: string, makeRepositories: () => Repositories) {
  describe(`repository contract: ${name}`, () => {
    const repos = makeRepositories();

    describe('cuisines', () => {
      it('lists at least one published cuisine', async () => {
        const result = await repos.cuisines.list();
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.value.length).toBeGreaterThan(0);
        expect(result.value.every((c) => c.isPublished)).toBe(true);
      });

      it('returns a NOT_FOUND error rather than throwing for an unknown slug', async () => {
        const result = await repos.cuisines.getBySlug('a-cuisine-that-does-not-exist');
        expect(result.ok).toBe(false);
        if (result.ok) return;
        expect(result.error.code).toBe('NOT_FOUND');
      });

      it('round-trips every listed slug through getBySlug', async () => {
        const list = await repos.cuisines.list();
        expect(list.ok).toBe(true);
        if (!list.ok) return;
        for (const cuisine of list.value) {
          const one = await repos.cuisines.getBySlug(cuisine.slug);
          expect(one.ok, `getBySlug failed for ${cuisine.slug}`).toBe(true);
          if (one.ok) expect(one.value.slug).toBe(cuisine.slug);
        }
      });
    });

    describe('recipes', () => {
      it('paginates without repeating or dropping items', async () => {
        const all = await repos.recipes.list({ pageSize: 500 });
        expect(all.ok).toBe(true);
        if (!all.ok) return;

        const pageSize = 5;
        const seen: string[] = [];
        const pages = Math.ceil(all.value.total / pageSize);
        for (let page = 1; page <= pages; page++) {
          const result = await repos.recipes.list({ page, pageSize });
          expect(result.ok).toBe(true);
          if (!result.ok) return;
          seen.push(...result.value.items.map((r) => r.slug));
          expect(result.value.hasMore).toBe(page < pages);
        }
        // An unstable sort shows up here: duplicates across pages, or a short set.
        expect(new Set(seen).size).toBe(seen.length);
        expect(seen.length).toBe(all.value.total);
      });

      it('never returns detail-only fields in a list payload', async () => {
        const result = await repos.recipes.list({ pageSize: 5 });
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        for (const item of result.value.items) {
          expect(item).not.toHaveProperty('ingredients');
          expect(item).not.toHaveProperty('instructions');
        }
      });

      it('honours every filter it accepts', async () => {
        const cuisines = await repos.cuisines.list();
        if (!cuisines.ok || cuisines.value[0] === undefined) throw new Error('no cuisines');
        const slug = cuisines.value[0].slug;

        const filtered = await repos.recipes.list({ cuisineSlugs: [slug], pageSize: 50 });
        expect(filtered.ok).toBe(true);
        if (!filtered.ok) return;
        expect(filtered.value.items.every((r) => r.cuisine.slug === slug)).toBe(true);

        const quick = await repos.recipes.list({ maxTotalMinutes: 30, pageSize: 50 });
        expect(quick.ok).toBe(true);
        if (!quick.ok) return;
        expect(quick.value.items.every((r) => r.totalTimeMinutes <= 30)).toBe(true);

        const easy = await repos.recipes.list({ difficulty: ['easy'], pageSize: 50 });
        expect(easy.ok).toBe(true);
        if (!easy.ok) return;
        expect(easy.value.items.every((r) => r.difficulty === 'easy')).toBe(true);
      });

      it('returns a fully-formed detail for every slug it advertises', async () => {
        const slugs = await repos.recipes.listSlugs();
        expect(slugs.ok).toBe(true);
        if (!slugs.ok) return;
        expect(slugs.value.length).toBeGreaterThan(0);

        for (const slug of slugs.value) {
          const result = await repos.recipes.getBySlug(slug);
          expect(result.ok, `getBySlug failed for ${slug}`).toBe(true);
          if (!result.ok) continue;
          const recipe = result.value;

          expect(recipe.ingredients.length).toBeGreaterThan(0);
          expect(recipe.instructions.length).toBeGreaterThan(0);
          expect(recipe.minServings).toBeLessThanOrEqual(recipe.servings);
          expect(recipe.maxServings).toBeGreaterThanOrEqual(recipe.servings);
          expect(recipe.totalTimeMinutes).toBe(recipe.prepTimeMinutes + recipe.cookTimeMinutes);

          // The core invariant the scaler and grocery list both depend on:
          // a line is EITHER measured OR qualitative. Never both, never neither.
          for (const line of recipe.ingredients) {
            if (line.isQualitative) {
              expect(line.quantity, `${slug}: qualitative line has a quantity`).toBeUndefined();
              expect(line.qualitativeText).toBeTruthy();
            } else {
              expect(line.quantity, `${slug}: measured line has no quantity`).toBeDefined();
              expect(line.unit, `${slug}: measured line has no unit`).toBeTruthy();
            }
          }

          // Instructions are 1..n with no gaps — the UI numbers them by position.
          const steps = recipe.instructions.map((s) => s.stepNumber);
          expect(steps).toEqual(steps.map((_, i) => i + 1));
        }
      });

      it('returns NOT_FOUND for an unknown recipe', async () => {
        const result = await repos.recipes.getBySlug('not-a-real-dish');
        expect(result.ok).toBe(false);
        if (result.ok) return;
        expect(result.error.code).toBe('NOT_FOUND');
      });

      it('answers malformed slugs with NOT_FOUND, never an error or a throw', async () => {
        // Every adapter must reject these BEFORE they reach storage — for the
        // Supabase adapter that means before they reach a query.
        for (const bad of ['../etc/passwd', "x'; drop table recipes;--", 'A'.repeat(500), '']) {
          const recipe = await repos.recipes.getBySlug(bad);
          expect(recipe.ok, bad).toBe(false);
          if (!recipe.ok) expect(recipe.error.code).toBe('NOT_FOUND');
          const cuisine = await repos.cuisines.getBySlug(bad);
          expect(cuisine.ok, bad).toBe(false);
          const siblings = await repos.recipes.siblingsInDishGroup(bad);
          expect(siblings.ok && siblings.value).toEqual([]);
        }
        const many = await repos.recipes.getManyBySlugs(['../x', '<script>']);
        expect(many.ok && many.value).toEqual([]);
      });

      it('excludes the recipe itself from its dish-group siblings', async () => {
        const slugs = await repos.recipes.listSlugs();
        if (!slugs.ok) return;
        for (const slug of slugs.value) {
          const siblings = await repos.recipes.siblingsInDishGroup(slug);
          expect(siblings.ok).toBe(true);
          if (!siblings.ok) continue;
          expect(siblings.value.some((s) => s.slug === slug)).toBe(false);
        }
      });

      it('caps `featured` at the requested limit', async () => {
        const result = await repos.recipes.featured(3);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.value.length).toBeLessThanOrEqual(3);
      });

      it('ignores unknown slugs in getManyBySlugs rather than failing the batch', async () => {
        const slugs = await repos.recipes.listSlugs();
        if (!slugs.ok || slugs.value[0] === undefined) return;
        const result = await repos.recipes.getManyBySlugs([slugs.value[0], 'nope-not-here']);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.value.map((r) => r.slug)).toEqual([slugs.value[0]]);
      });
    });

    describe('search', () => {
      it('is stable: the same query twice returns the same order', async () => {
        const a = await repos.search.search({ q: 'rice', pageSize: 20 });
        const b = await repos.search.search({ q: 'rice', pageSize: 20 });
        expect(a.ok && b.ok).toBe(true);
        if (!a.ok || !b.ok) return;
        expect(a.value.items.map((i) => i.recipe.slug)).toEqual(
          b.value.items.map((i) => i.recipe.slug),
        );
      });

      it('scores descending and always explains the match', async () => {
        const result = await repos.search.search({ q: 'rice', pageSize: 20 });
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        const scores = result.value.items.map((i) => i.score);
        expect([...scores].sort((x, y) => y - x)).toEqual(scores);
        expect(result.value.items.every((i) => i.matchedOn.length > 0)).toBe(true);
      });

      it('returns an empty result set, not an error, for nonsense', async () => {
        const result = await repos.search.search({ q: 'zzzzqqqxxx', pageSize: 20 });
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.value.items).toEqual([]);
        expect(result.value.total).toBe(0);
      });

      it('treats a blank query as "everything", filters still applied', async () => {
        const blank = await repos.search.search({ q: '   ', pageSize: 500 });
        const all = await repos.recipes.list({ pageSize: 500 });
        expect(blank.ok && all.ok).toBe(true);
        if (!blank.ok || !all.ok) return;
        expect(blank.value.total).toBe(all.value.total);
      });

      it('reports which filters it applied', async () => {
        const result = await repos.search.search({ q: 'rice', difficulty: ['easy'] });
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.value.appliedFilters).toContain('difficulty');
      });

      it('suggests nothing for a prefix shorter than two characters', async () => {
        const result = await repos.search.suggest('a', 5);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.value).toEqual([]);
      });
    });

    describe('taxonomy', () => {
      it('exposes categories, tags and ingredients with unique slugs', async () => {
        for (const load of [
          repos.taxonomy.categories(),
          repos.taxonomy.tags(),
          repos.taxonomy.ingredients(),
        ]) {
          const result = await load;
          expect(result.ok).toBe(true);
          if (!result.ok) continue;
          const slugs = result.value.map((x) => x.slug);
          expect(slugs.length).toBeGreaterThan(0);
          expect(new Set(slugs).size).toBe(slugs.length);
        }
      });
    });
  });
}
