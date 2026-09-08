import type { AppError } from '@/lib/errors';
import type { Result } from '@/lib/result';
import type {
  Category,
  Cuisine,
  Ingredient,
  Paginated,
  RecipeDetail,
  RecipeListQuery,
  RecipeSummary,
  Tag,
} from './types';

/**
 * The contract between the domain and any storage mechanism (ADR-002).
 *
 * V1 satisfies these with typed seed files. V2 satisfies them with Supabase.
 * Adding a method here obliges every adapter to implement it, which is the
 * point — the interface is the thing that stays still.
 */

export interface CuisineRepository {
  list(opts?: { publishedOnly?: boolean }): Promise<Result<Cuisine[], AppError>>;
  getBySlug(slug: string): Promise<Result<Cuisine, AppError>>;
}

export interface RecipeRepository {
  list(query: RecipeListQuery): Promise<Result<Paginated<RecipeSummary>, AppError>>;
  getBySlug(slug: string): Promise<Result<RecipeDetail, AppError>>;
  getManyBySlugs(slugs: readonly string[]): Promise<Result<RecipeSummary[], AppError>>;
  listSlugs(): Promise<Result<string[], AppError>>;
  featured(limit: number): Promise<Result<RecipeSummary[], AppError>>;
  /** Other versions of the same famous dish (ADR-024). */
  siblingsInDishGroup(slug: string): Promise<Result<RecipeSummary[], AppError>>;
}

export interface TaxonomyRepository {
  categories(): Promise<Result<Category[], AppError>>;
  tags(): Promise<Result<Tag[], AppError>>;
  ingredients(): Promise<Result<Ingredient[], AppError>>;
}

export type MatchField = 'title' | 'subtitle' | 'ingredient' | 'description' | 'tag' | 'cuisine';

export interface SearchQuery extends RecipeListQuery {
  q?: string;
}

export interface RankedRecipe {
  recipe: RecipeSummary;
  score: number;
  matchedOn: MatchField[];
}

export interface SearchResults {
  items: RankedRecipe[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
  appliedFilters: string[];
}

export interface SearchRepository {
  search(query: SearchQuery): Promise<Result<SearchResults, AppError>>;
  suggest(prefix: string, limit: number): Promise<Result<string[], AppError>>;
}

export interface Repositories {
  cuisines: CuisineRepository;
  recipes: RecipeRepository;
  taxonomy: TaxonomyRepository;
  search: SearchRepository;
}
