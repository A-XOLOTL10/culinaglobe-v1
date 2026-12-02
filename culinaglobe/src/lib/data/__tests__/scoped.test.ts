import { describe, expect, it } from 'vitest';
import { scopeToCuisine } from '../scoped';
import { getRepositories } from '../local/repositories';

describe('cuisine scope (per-cuisine hub boundary)', () => {
  const repos = getRepositories();

  it('lists only its own cuisine, even if the caller asks for another', async () => {
    const scope = await scopeToCuisine(repos, 'nigerian');
    if (!scope.ok) throw new Error('nigerian scope missing');
    // Smuggling cuisineSlugs past the type must not widen the scope.
    const sneaky = { cuisineSlugs: ['italian'] } as Record<string, unknown>;
    const result = await scope.value.listRecipes(sneaky);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.items.length).toBeGreaterThan(0);
    expect(result.value.items.every((r) => r.cuisine.slug === 'nigerian')).toBe(true);
  });

  it('returns its own recipe', async () => {
    const scope = await scopeToCuisine(repos, 'nigerian');
    if (!scope.ok) throw new Error('nigerian scope missing');
    const result = await scope.value.getRecipe('beef-suya-skewers');
    expect(result.ok).toBe(true);
  });

  it("answers NOT_FOUND for another hub's recipe — no cross-cuisine access", async () => {
    const scope = await scopeToCuisine(repos, 'italian');
    if (!scope.ok) throw new Error('italian scope missing');
    const result = await scope.value.getRecipe('beef-suya-skewers');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('NOT_FOUND');
  });

  it('refuses unknown and malformed cuisines', async () => {
    for (const slug of ['atlantis', '../nigerian', 'NIGERIAN', '']) {
      const scope = await scopeToCuisine(repos, slug);
      expect(scope.ok, slug).toBe(false);
    }
  });
});
