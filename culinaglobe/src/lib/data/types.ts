/**
 * Domain types — a direct translation of the schema in Spec Part C3.
 *
 * These are the shapes the UI consumes. They are storage-agnostic on purpose: the
 * local seed adapter and the Supabase adapter both produce exactly these (ADR-002).
 */

export type Difficulty = 'easy' | 'medium' | 'hard';

export type UnitCode =
  // mass
  | 'g'
  | 'kg'
  | 'oz'
  | 'lb'
  // volume
  | 'ml'
  | 'l'
  | 'fl_oz'
  | 'cup'
  | 'tbsp'
  | 'tsp'
  // count
  | 'piece'
  | 'clove'
  | 'slice'
  | 'sheet'
  | 'stalk'
  | 'leaf'
  | 'can'
  | 'packet'
  | 'bunch'
  // imprecise
  | 'pinch';

export type ScalingPolicy = 'linear' | 'fixed' | 'nonlinear_warn';
export type UnitSystem = 'metric' | 'imperial';

export type IngredientCategory =
  | 'produce'
  | 'herbs_spices'
  | 'meat'
  | 'seafood'
  | 'dairy_eggs'
  | 'bakery'
  | 'grains_pasta'
  | 'pantry'
  | 'condiments'
  | 'frozen'
  | 'beverages'
  | 'other';

export type TagKind = 'dietary' | 'technique' | 'occasion' | 'mealtime' | 'texture' | 'other';

export type RecipeOrigin = 'curated' | 'ai_generated' | 'user_submitted';
export type RecipeVisibility = 'public' | 'unlisted' | 'private';
export type VerificationStatus = 'unverified' | 'in_review' | 'verified' | 'rejected';
export type NutritionBasis = 'per_serving' | 'per_100g';
export type NutritionSource = 'manual' | 'computed' | 'external';

/** The 14 declarable allergens (EU/UK). A published standard, not an invented one. ADR-022. */
export type AllergenKey =
  | 'gluten'
  | 'crustacean'
  | 'egg'
  | 'fish'
  | 'peanut'
  | 'soy'
  | 'dairy'
  | 'tree_nut'
  | 'celery'
  | 'mustard'
  | 'sesame'
  | 'sulphite'
  | 'lupin'
  | 'mollusc';

/**
 * Well-established food-safety cautions. Attached to ingredients and derived onto
 * recipes the same way allergens are. The wording lives in lib/health.
 */
export type HealthCautionKey =
  'raw_poultry' | 'raw_meat' | 'raw_egg' | 'hot_chilli' | 'alcohol' | 'high_salt' | 'whole_nuts';

/** What kind of animal product an ingredient is — the basis of dietary-tag checks. */
export type AnimalProduct = 'meat' | 'seafood' | 'dairy' | 'egg';

/** "Can't find it? Try this." Either a catalogue ingredient or a named product. */
export interface Substitute {
  /** Present when the substitute is itself in the catalogue. */
  ingredientSlug?: string;
  name: string;
  note: string;
  /**
   * Allergens the substitute is known to contain. `undefined` means unknown (a
   * free-text product) — the UI must then say "check the label", never "none".
   */
  allergens?: AllergenKey[];
}

export interface Cuisine {
  id: string;
  slug: string;
  name: string;
  /** Two-letter badge shown in the selector, e.g. "NG". */
  code: string;
  nativeName?: string;
  region: string;
  /** Mono strapline under the name in the selector. */
  strapline: string;
  /** Greeting shown as the eyebrow on the cuisine hero. */
  greeting: string;
  shortDescription: string;
  longDescription: string;
  heroImageUrl?: string;
  heroImageAlt?: string;
  themeKey: string;
  flavorProfile: string[];
  culinaryTools: string[];
  stapleIngredients: string[];
  iconicDishes: string[];
  masterTechnique: string;
  sortOrder: number;
  isPublished: boolean;
  recipeCount: number;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description?: string;
  iconKey?: string;
  sortOrder: number;
}

export interface Tag {
  id: string;
  slug: string;
  name: string;
  kind: TagKind;
}

export interface Ingredient {
  id: string;
  slug: string;
  name: string;
  pluralName?: string;
  category: IngredientCategory;
  defaultUnit: UnitCode;
  /** Required for mass <-> volume conversion. Null means we do not know — never guess. */
  densityGPerMl?: number;
  /** Required for count -> mass conversion. */
  gramsPerPiece?: number;
  isAllergen: boolean;
  /** An ingredient can carry several allergens — soy sauce is soy AND wheat. */
  allergens: AllergenKey[];
  cautions: HealthCautionKey[];
  /** Explicit only where the category does not already say it (e.g. beef stock). */
  animalProduct?: AnimalProduct;
  substitutes: Substitute[];
  aliases: string[];
}

export interface ContentSource {
  id: string;
  kind: 'original' | 'licensed' | 'partner' | 'user_submitted';
  name: string;
  url?: string;
  license?: string;
  attributionText?: string;
}

export interface Nutrition {
  caloriesKcal?: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  fiberG?: number;
  basis: NutritionBasis;
  source: NutritionSource;
}

/**
 * A recipe ingredient is EITHER quantitative (quantity + unit, isQualitative false)
 * OR qualitative (qualitativeText, no numbers). Never both, never neither.
 * This invariant is what the scaling and grocery algorithms rely on.
 */
export interface RecipeIngredient {
  id: string;
  position: number;
  groupLabel?: string;
  ingredient?: Ingredient;
  quantity?: number;
  quantityMax?: number;
  unit?: UnitCode;
  isQualitative: boolean;
  qualitativeText?: string;
  isOptional: boolean;
  scaling: ScalingPolicy;
  preparationNote?: string;
  displayOverride?: string;
}

export interface RecipeInstruction {
  id: string;
  stepNumber: number;
  title?: string;
  body: string;
  durationMinutes?: number;
  imageUrl?: string;
  tip?: string;
}

export interface RecipeSummary {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  description: string;
  cuisine: Pick<Cuisine, 'slug' | 'name' | 'code' | 'themeKey'>;
  category: Pick<Category, 'slug' | 'name'>;
  difficulty: Difficulty;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  totalTimeMinutes: number;
  servings: number;
  servingsNoun: string;
  heroImageUrl?: string;
  heroImageAlt?: string;
  /** Small caption on the image: "AI illustration", or a credit such as "Photo: TheMealDB". */
  heroImageCaption?: string;
  /** Present only where a recipe genuinely has a video. No pipeline in V1 (ADR-021). */
  videoUrl?: string;
  nutrition: Nutrition | null;
  tags: Tag[];
  origin: RecipeOrigin;
  verification: VerificationStatus;
  publishedAt?: string;
  /** Groups versions of the same famous dish (ADR-024). */
  dishGroup?: string;
}

export interface RecipeDetail extends RecipeSummary {
  longDescription?: string;
  minServings: number;
  maxServings: number;
  ingredients: RecipeIngredient[];
  instructions: RecipeInstruction[];
  contentSource?: ContentSource;
  /** Cultural context — the "Story & Pairings" surface. */
  heritage: string;
  pairing: string;
  secrets: string[];
  /** Derived from ingredients, never stored. ADR-022. */
  allergens: AllergenKey[];
  /** Derived from ingredients, never stored — same rule as allergens. */
  cautions: HealthCautionKey[];
  /** Non-dismissible correction banner when set (ADR-031). */
  safetyNotice?: string;
  safetyNoticeAt?: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface RecipeListQuery {
  cuisineSlugs?: string[];
  categorySlugs?: string[];
  tagSlugs?: string[];
  difficulty?: Difficulty[];
  maxTotalMinutes?: number;
  sort?: 'newest' | 'quickest' | 'title';
  page?: number;
  pageSize?: number;
}
