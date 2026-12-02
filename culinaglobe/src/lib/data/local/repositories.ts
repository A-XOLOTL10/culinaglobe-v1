import { notFound, type AppError } from '@/lib/errors';
import { ok, type Result } from '@/lib/result';
import type {
  Category,
  Cuisine,
  Ingredient,
  Paginated,
  RecipeDetail,
  RecipeListQuery,
  RecipeSummary,
  Tag,
} from '@/lib/data/types';
import type {
  CuisineRepository,
  MatchField,
  RankedRecipe,
  RecipeRepository,
  Repositories,
  SearchQuery,
  SearchRepository,
  SearchResults,
  TaxonomyRepository,
} from '@/lib/data/repositories';
import { isSlug } from '@/lib/security/slug';
import { getDataset } from './dataset';

const DEFAULT_PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 48;

/** Detail-only fields never leak into a list payload. */
const DETAIL_ONLY_KEYS = [
  'ingredients',
  'instructions',
  'heritage',
  'pairing',
  'secrets',
  'allergens',
  'cautions',
  'longDescription',
  'minServings',
  'maxServings',
  'contentSource',
  'safetyNotice',
  'safetyNoticeAt',
] as const;

function toSummary(recipe: RecipeDetail): RecipeSummary {
  const summary: Record<string, unknown> = { ...recipe };
  for (const key of DETAIL_ONLY_KEYS) delete summary[key];
  return summary as unknown as RecipeSummary;
}

function applyFilters(recipes: RecipeDetail[], q: RecipeListQuery): RecipeDetail[] {
  return recipes.filter((r) => {
    if (q.cuisineSlugs?.length && !q.cuisineSlugs.includes(r.cuisine.slug)) return false;
    if (q.categorySlugs?.length && !q.categorySlugs.includes(r.category.slug)) return false;
    if (q.difficulty?.length && !q.difficulty.includes(r.difficulty)) return false;
    if (q.maxTotalMinutes !== undefined && r.totalTimeMinutes > q.maxTotalMinutes) return false;
    if (q.tagSlugs?.length) {
      const owned = new Set(r.tags.map((t) => t.slug));
      if (!q.tagSlugs.every((t) => owned.has(t))) return false;
    }
    return true;
  });
}

function sortRecipes(recipes: RecipeDetail[], sort: RecipeListQuery['sort']): RecipeDetail[] {
  const copy = [...recipes];
  switch (sort) {
    case 'quickest':
      return copy.sort(
        (a, b) => a.totalTimeMinutes - b.totalTimeMinutes || a.slug.localeCompare(b.slug),
      );
    case 'title':
      return copy.sort((a, b) => a.title.localeCompare(b.title));
    case 'newest':
    default:
      return copy.sort(
        (a, b) =>
          (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '') || a.slug.localeCompare(b.slug),
      );
  }
}

function paginate<T>(items: T[], page: number, pageSize: number): Paginated<T> {
  const size = Math.min(Math.max(pageSize, 1), MAX_PAGE_SIZE);
  const current = Math.max(page, 1);
  const start = (current - 1) * size;
  const slice = items.slice(start, start + size);
  return {
    items: slice,
    total: items.length,
    page: current,
    pageSize: size,
    hasMore: start + slice.length < items.length,
  };
}

class LocalCuisineRepository implements CuisineRepository {
  async list(opts?: { publishedOnly?: boolean }): Promise<Result<Cuisine[], AppError>> {
    const { cuisines } = getDataset();
    const publishedOnly = opts?.publishedOnly ?? true;
    return ok(publishedOnly ? cuisines.filter((c) => c.isPublished) : cuisines);
  }

  async getBySlug(slug: string): Promise<Result<Cuisine, AppError>> {
    // A malformed slug is answered exactly like a missing one — no lookup, no hint.
    const found = isSlug(slug) ? getDataset().cuisineBySlug.get(slug) : undefined;
    return found ? ok(found) : { ok: false, error: notFound('cuisine', slug) };
  }
}

class LocalRecipeRepository implements RecipeRepository {
  async list(query: RecipeListQuery): Promise<Result<Paginated<RecipeSummary>, AppError>> {
    const filtered = applyFilters(getDataset().recipes, query);
    const sorted = sortRecipes(filtered, query.sort);
    const page = paginate(sorted, query.page ?? 1, query.pageSize ?? DEFAULT_PAGE_SIZE);
    return ok({ ...page, items: page.items.map(toSummary) });
  }

  async getBySlug(slug: string): Promise<Result<RecipeDetail, AppError>> {
    const found = isSlug(slug) ? getDataset().recipeBySlug.get(slug) : undefined;
    return found ? ok(found) : { ok: false, error: notFound('recipe', slug) };
  }

  async getManyBySlugs(slugs: readonly string[]): Promise<Result<RecipeSummary[], AppError>> {
    const { recipeBySlug } = getDataset();
    // Input order is preserved on purpose — callers rely on it for "recently saved".
    const found = slugs
      .filter(isSlug)
      .map((s) => recipeBySlug.get(s))
      .filter((r): r is RecipeDetail => r !== undefined);
    return ok(found.map(toSummary));
  }

  async listSlugs(): Promise<Result<string[], AppError>> {
    return ok(getDataset().recipes.map((r) => r.slug));
  }

  async featured(limit: number): Promise<Result<RecipeSummary[], AppError>> {
    // Deterministic: a random pick would produce a different page on every build.
    const sorted = [...getDataset().recipes].sort(
      (a, b) =>
        (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '') || a.slug.localeCompare(b.slug),
    );
    return ok(sorted.slice(0, limit).map(toSummary));
  }

  async siblingsInDishGroup(slug: string): Promise<Result<RecipeSummary[], AppError>> {
    const { recipes, recipeBySlug } = getDataset();
    const recipe = isSlug(slug) ? recipeBySlug.get(slug) : undefined;
    if (!recipe?.dishGroup) return ok([]);
    return ok(
      recipes.filter((r) => r.dishGroup === recipe.dishGroup && r.slug !== slug).map(toSummary),
    );
  }
}

class LocalTaxonomyRepository implements TaxonomyRepository {
  async categories(): Promise<Result<Category[], AppError>> {
    return ok(getDataset().categories);
  }
  async tags(): Promise<Result<Tag[], AppError>> {
    return ok(getDataset().tags);
  }
  async ingredients(): Promise<Result<Ingredient[], AppError>> {
    return ok(getDataset().ingredients);
  }
}

const WEIGHTS = {
  exactTitle: 100,
  titlePrefix: 60,
  titleToken: 40,
  subtitleToken: 15,
  ingredientToken: 12,
  descriptionToken: 6,
  tagToken: 8,
  cuisineName: 10,
} as const;

function normalise(raw: string): string[] {
  return raw
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .slice(0, 10);
}

class LocalSearchRepository implements SearchRepository {
  async search(query: SearchQuery): Promise<Result<SearchResults, AppError>> {
    const dataset = getDataset();
    const filtered = applyFilters(dataset.recipes, query);
    const raw = query.q?.trim() ?? '';
    const tokens = normalise(raw);

    const appliedFilters: string[] = [];
    if (query.cuisineSlugs?.length) appliedFilters.push('cuisine');
    if (query.categorySlugs?.length) appliedFilters.push('category');
    if (query.difficulty?.length) appliedFilters.push('difficulty');
    if (query.maxTotalMinutes !== undefined) appliedFilters.push('time');
    if (query.tagSlugs?.length) appliedFilters.push('tag');

    let ranked: RankedRecipe[];

    if (tokens.length === 0) {
      ranked = sortRecipes(filtered, query.sort).map((r) => ({
        recipe: toSummary(r),
        score: 0,
        matchedOn: [],
      }));
    } else {
      const lowerQuery = raw.toLowerCase();
      ranked = filtered
        .map((recipe) => {
          let score = 0;
          const matchedOn = new Set<MatchField>();
          const title = recipe.title.toLowerCase();

          if (title === lowerQuery) {
            score += WEIGHTS.exactTitle;
            matchedOn.add('title');
          } else if (title.startsWith(lowerQuery)) {
            score += WEIGHTS.titlePrefix;
            matchedOn.add('title');
          }

          const ingredientNames = recipe.ingredients
            .map((i) => `${i.ingredient?.name ?? ''} ${i.ingredient?.aliases.join(' ') ?? ''}`)
            .join(' ')
            .toLowerCase();
          const tagNames = recipe.tags
            .map((t) => t.name)
            .join(' ')
            .toLowerCase();

          for (const token of tokens) {
            if (title.includes(token)) {
              score += WEIGHTS.titleToken;
              matchedOn.add('title');
            }
            if (recipe.subtitle?.toLowerCase().includes(token)) {
              score += WEIGHTS.subtitleToken;
              matchedOn.add('subtitle');
            }
            if (ingredientNames.includes(token)) {
              score += WEIGHTS.ingredientToken;
              matchedOn.add('ingredient');
            }
            if (recipe.description.toLowerCase().includes(token)) {
              score += WEIGHTS.descriptionToken;
              matchedOn.add('description');
            }
            if (tagNames.includes(token)) {
              score += WEIGHTS.tagToken;
              matchedOn.add('tag');
            }
            if (recipe.cuisine.name.toLowerCase().includes(token)) {
              score += WEIGHTS.cuisineName;
              matchedOn.add('cuisine');
            }
          }

          return { recipe: toSummary(recipe), score, matchedOn: [...matchedOn] };
        })
        .filter((r) => r.score > 0)
        // Stable, total ordering. An unstable sort makes pagination repeat and drop results.
        .sort(
          (a, b) =>
            b.score - a.score ||
            (b.recipe.publishedAt ?? '').localeCompare(a.recipe.publishedAt ?? '') ||
            a.recipe.slug.localeCompare(b.recipe.slug),
        );
    }

    const page = paginate(ranked, query.page ?? 1, query.pageSize ?? DEFAULT_PAGE_SIZE);
    return ok({ ...page, appliedFilters });
  }

  async suggest(prefix: string, limit: number): Promise<Result<string[], AppError>> {
    const p = prefix.trim().toLowerCase();
    if (p.length < 2) return ok([]);
    const dataset = getDataset();
    const out = new Set<string>();
    for (const r of dataset.recipes) {
      if (r.title.toLowerCase().includes(p)) out.add(r.title);
      if (out.size >= limit) break;
    }
    for (const c of dataset.cuisines) {
      if (out.size >= limit) break;
      if (c.name.toLowerCase().includes(p)) out.add(c.name);
    }
    return ok([...out].slice(0, limit));
  }
}

let repositories: Repositories | undefined;

/**
 * The only module that knows which adapter exists. Swapping to Supabase in V2
 * is a change here and nowhere else (ADR-002).
 */
export function getRepositories(): Repositories {
  const source = process.env.DATA_SOURCE ?? 'local';
  if (source !== 'local') {
    throw new Error(`DATA_SOURCE="${source}" — the Supabase adapter arrives in V2 (see ADR-002).`);
  }
  repositories ??= {
    cuisines: new LocalCuisineRepository(),
    recipes: new LocalRecipeRepository(),
    taxonomy: new LocalTaxonomyRepository(),
    search: new LocalSearchRepository(),
  };
  return repositories;
}
