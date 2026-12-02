import { notFound, type AppError } from '@/lib/errors';
import { err, ok, type Result } from '@/lib/result';
import { isSlug } from '@/lib/security/slug';
import type { Repositories } from './repositories';
import type { Cuisine, Paginated, RecipeDetail, RecipeListQuery, RecipeSummary } from './types';

/**
 * A cuisine "hub" — the Nigerian kitchen, the Italian kitchen — sees only its
 * own recipes, and asking it for another cuisine's recipe is a NOT_FOUND.
 *
 * This is the seam that lets each cuisine become its own app or sub-domain
 * later without changing the pages: a hub is handed a scope, never the global
 * repositories. The main domain still uses the global repositories, so the full
 * site is visible to everyone.
 *
 * Why NOT_FOUND rather than FORBIDDEN: telling a caller "that exists, but not
 * here" leaks the catalogue of the other hubs (see lib/errors).
 */
export interface CuisineScope {
  cuisine: Cuisine;
  listRecipes(
    query?: Omit<RecipeListQuery, 'cuisineSlugs'>,
  ): Promise<Result<Paginated<RecipeSummary>, AppError>>;
  getRecipe(slug: string): Promise<Result<RecipeDetail, AppError>>;
}

export async function scopeToCuisine(
  repos: Repositories,
  cuisineSlug: string,
): Promise<Result<CuisineScope, AppError>> {
  if (!isSlug(cuisineSlug)) return err(notFound('cuisine', cuisineSlug));
  const cuisineResult = await repos.cuisines.getBySlug(cuisineSlug);
  if (!cuisineResult.ok) return cuisineResult;
  const cuisine = cuisineResult.value;

  return ok({
    cuisine,
    // The scope's own slug always wins — a caller cannot widen it by passing
    // cuisineSlugs in the query (the type forbids it, and this enforces it).
    listRecipes: (query = {}) => repos.recipes.list({ ...query, cuisineSlugs: [cuisine.slug] }),
    async getRecipe(slug) {
      const result = await repos.recipes.getBySlug(slug);
      if (!result.ok) return result;
      return result.value.cuisine.slug === cuisine.slug ? result : err(notFound('recipe', slug));
    },
  });
}
