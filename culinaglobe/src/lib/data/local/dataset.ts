import { CUISINES } from '@/content/cuisines';
import { CATEGORIES, TAGS } from '@/content/taxonomy';
import { INGREDIENTS } from '@/content/ingredients';
import { ALL_RECIPE_SEEDS } from '@/content/recipes';
import { DISH_IMAGES } from '@/content/dish-images';
import { MEALDB_VIDEOS } from '@/content/mealdb-videos';
import { imageCaption } from '@/lib/media/dishImages';
import type { RecipeIngredientSeed } from '@/content/types';
import { deriveAllergens } from '@/lib/allergens';
import { deriveCautions } from '@/lib/health/cautions';
import { stableId } from '@/lib/utils';
import type {
  Category,
  Cuisine,
  Ingredient,
  RecipeDetail,
  RecipeIngredient,
  Substitute,
  Tag,
} from '@/lib/data/types';

export interface Dataset {
  cuisines: Cuisine[];
  categories: Category[];
  tags: Tag[];
  ingredients: Ingredient[];
  recipes: RecipeDetail[];
  cuisineBySlug: Map<string, Cuisine>;
  categoryBySlug: Map<string, Category>;
  tagBySlug: Map<string, Tag>;
  ingredientBySlug: Map<string, Ingredient>;
  recipeBySlug: Map<string, RecipeDetail>;
  aliasIndex: Map<string, string>;
}

/**
 * A dangling slug is a programmer error, not an expected failure, so this
 * throws at module load rather than returning a Result. If the data is broken
 * the app should refuse to start, loudly.
 */
function required<T>(value: T | undefined, message: string): T {
  if (value === undefined) throw new Error(`[dataset] ${message}`);
  return value;
}

let cached: Dataset | undefined;

export function getDataset(): Dataset {
  if (cached) return cached;

  const categories: Category[] = CATEGORIES.map((c) => ({
    id: stableId(`category:${c.slug}`),
    slug: c.slug,
    name: c.name,
    sortOrder: c.sortOrder,
  }));

  const tags: Tag[] = TAGS.map((t) => ({
    id: stableId(`tag:${t.slug}`),
    slug: t.slug,
    name: t.name,
    kind: t.kind,
  }));

  const ingredients: Ingredient[] = INGREDIENTS.map((i) => ({
    id: stableId(`ingredient:${i.slug}`),
    slug: i.slug,
    name: i.name,
    ...(i.pluralName ? { pluralName: i.pluralName } : {}),
    category: i.category,
    defaultUnit: i.defaultUnit,
    ...(i.densityGPerMl !== undefined ? { densityGPerMl: i.densityGPerMl } : {}),
    ...(i.gramsPerPiece !== undefined ? { gramsPerPiece: i.gramsPerPiece } : {}),
    isAllergen: (i.allergens ?? []).length > 0,
    allergens: [...(i.allergens ?? [])],
    cautions: [...(i.cautions ?? [])],
    ...(i.animalProduct ? { animalProduct: i.animalProduct } : {}),
    substitutes: [], // resolved below, once every ingredient exists
    aliases: i.aliases ?? [],
  }));

  const categoryBySlug = new Map(categories.map((c) => [c.slug, c]));
  const tagBySlug = new Map(tags.map((t) => [t.slug, t]));
  const ingredientBySlug = new Map(ingredients.map((i) => [i.slug, i]));

  // Substitutes may point at other catalogue ingredients, so they resolve in a
  // second pass. A catalogue substitute carries its real allergens; a free-text
  // one carries only what the seed declares (undefined = unknown).
  for (const seed of INGREDIENTS) {
    const ingredient = required(ingredientBySlug.get(seed.slug), `ingredient "${seed.slug}"`);
    ingredient.substitutes = (seed.substitutes ?? []).map((sub): Substitute => {
      if (sub.ingredient) {
        const target = required(
          ingredientBySlug.get(sub.ingredient),
          `ingredient "${seed.slug}" lists unknown substitute "${sub.ingredient}"`,
        );
        return {
          ingredientSlug: target.slug,
          name: target.name,
          note: sub.note,
          allergens: target.allergens,
        };
      }
      return {
        name: required(sub.name, `ingredient "${seed.slug}" has a substitute with no name`),
        note: sub.note,
        ...(sub.allergens ? { allergens: sub.allergens } : {}),
      };
    });
  }

  const cuisines: Cuisine[] = CUISINES.map((c) => ({
    id: stableId(`cuisine:${c.slug}`),
    slug: c.slug,
    name: c.name,
    code: c.code,
    ...(c.nativeName ? { nativeName: c.nativeName } : {}),
    region: c.region,
    strapline: c.strapline,
    greeting: c.greeting,
    shortDescription: c.shortDescription,
    longDescription: c.longDescription,
    themeKey: c.slug,
    flavorProfile: c.flavorProfile,
    culinaryTools: c.culinaryTools,
    stapleIngredients: c.stapleIngredients,
    iconicDishes: c.iconicDishes,
    masterTechnique: c.masterTechnique,
    sortOrder: c.sortOrder,
    isPublished: true,
    recipeCount: 0,
  }));
  const cuisineBySlug = new Map(cuisines.map((c) => [c.slug, c]));

  function resolveIngredientLine(
    line: RecipeIngredientSeed,
    recipeSlug: string,
    position: number,
  ): RecipeIngredient {
    const ingredient = line.ingredient
      ? required(
          ingredientBySlug.get(line.ingredient),
          `recipe "${recipeSlug}" references unknown ingredient "${line.ingredient}"`,
        )
      : undefined;

    return {
      id: stableId(`ri:${recipeSlug}:${position}`),
      position,
      ...(line.groupLabel ? { groupLabel: line.groupLabel } : {}),
      ...(ingredient ? { ingredient } : {}),
      ...(line.quantity !== undefined ? { quantity: line.quantity } : {}),
      ...(line.quantityMax !== undefined ? { quantityMax: line.quantityMax } : {}),
      ...(line.unit ? { unit: line.unit } : {}),
      isQualitative: line.isQualitative ?? false,
      ...(line.qualitativeText ? { qualitativeText: line.qualitativeText } : {}),
      isOptional: line.isOptional ?? false,
      scaling: line.scaling ?? 'linear',
      ...(line.preparationNote ? { preparationNote: line.preparationNote } : {}),
      ...(line.displayOverride ? { displayOverride: line.displayOverride } : {}),
    };
  }

  const recipes: RecipeDetail[] = ALL_RECIPE_SEEDS.map((seed) => {
    const cuisine = required(
      cuisineBySlug.get(seed.cuisine),
      `recipe "${seed.slug}" references unknown cuisine "${seed.cuisine}"`,
    );
    const category = required(
      categoryBySlug.get(seed.category),
      `recipe "${seed.slug}" references unknown category "${seed.category}"`,
    );
    const recipeTags = seed.tags.map((t) =>
      required(tagBySlug.get(t), `recipe "${seed.slug}" references unknown tag "${t}"`),
    );

    const ingredientLines = seed.ingredients.map((line, index) =>
      resolveIngredientLine(line, seed.slug, index),
    );

    cuisine.recipeCount += 1;

    return {
      id: stableId(`recipe:${seed.slug}`),
      slug: seed.slug,
      title: seed.title,
      subtitle: seed.subtitle,
      description: seed.description,
      ...(seed.longDescription ? { longDescription: seed.longDescription } : {}),
      cuisine: {
        slug: cuisine.slug,
        name: cuisine.name,
        code: cuisine.code,
        themeKey: cuisine.themeKey,
      },
      category: { slug: category.slug, name: category.name },
      difficulty: seed.difficulty,
      prepTimeMinutes: seed.prepTimeMinutes,
      cookTimeMinutes: seed.cookTimeMinutes,
      totalTimeMinutes: seed.prepTimeMinutes + seed.cookTimeMinutes,
      servings: seed.servings,
      servingsNoun: seed.servingsNoun ?? 'servings',
      minServings: seed.minServings ?? 1,
      maxServings: seed.maxServings ?? 24,
      // An explicit image wins; otherwise the prepared dish image (pnpm images:prepare).
      ...(seed.heroImageUrl
        ? { heroImageUrl: seed.heroImageUrl }
        : DISH_IMAGES[seed.slug]
          ? {
              heroImageUrl: DISH_IMAGES[seed.slug]!.src,
              ...(imageCaption(DISH_IMAGES[seed.slug]!)
                ? { heroImageCaption: imageCaption(DISH_IMAGES[seed.slug]!) }
                : {}),
            }
          : {}),
      heroImageAlt: seed.heroImageAlt,
      // A video written into the recipe wins; otherwise TheMealDB's checked link.
      ...(seed.videoUrl
        ? { videoUrl: seed.videoUrl }
        : MEALDB_VIDEOS[seed.slug]
          ? { videoUrl: MEALDB_VIDEOS[seed.slug]!.url }
          : {}),
      nutrition: null,
      tags: recipeTags,
      origin: 'curated' as const,
      verification: 'verified' as const,
      publishedAt: seed.publishedAt,
      ...(seed.dishGroup ? { dishGroup: seed.dishGroup } : {}),
      heritage: seed.heritage,
      pairing: seed.pairing,
      secrets: seed.secrets,
      allergens: deriveAllergens(ingredientLines),
      cautions: deriveCautions(ingredientLines),
      ingredients: ingredientLines,
      instructions: seed.instructions.map((step, index) => ({
        id: stableId(`step:${seed.slug}:${index}`),
        stepNumber: index + 1,
        title: step.title,
        body: step.body,
        ...(step.durationMinutes !== undefined ? { durationMinutes: step.durationMinutes } : {}),
        ...(step.tip ? { tip: step.tip } : {}),
      })),
    };
  });

  const aliasIndex = new Map<string, string>();
  for (const ingredient of ingredients) {
    aliasIndex.set(ingredient.name.toLowerCase(), ingredient.slug);
    for (const alias of ingredient.aliases) aliasIndex.set(alias.toLowerCase(), ingredient.slug);
  }

  cached = {
    cuisines: cuisines.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    categories: categories.sort((a, b) => a.sortOrder - b.sortOrder),
    tags,
    ingredients,
    recipes,
    cuisineBySlug,
    categoryBySlug,
    tagBySlug,
    ingredientBySlug,
    recipeBySlug: new Map(recipes.map((r) => [r.slug, r])),
    aliasIndex,
  };

  return cached;
}
