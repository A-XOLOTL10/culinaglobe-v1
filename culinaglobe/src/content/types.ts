import type {
  AllergenKey,
  AnimalProduct,
  Difficulty,
  HealthCautionKey,
  IngredientCategory,
  ScalingPolicy,
  TagKind,
  UnitCode,
} from '@/lib/data/types';

export interface CuisineSeed {
  slug: string;
  name: string;
  code: string; // two-letter badge, e.g. "NG"
  nativeName?: string;
  region: string;
  strapline: string; // mono eyebrow, e.g. "Naija Culinary Heritage"
  greeting: string; // "E KAABO! MAKE YOU CHOP CORRECT FOOD!"
  shortDescription: string;
  longDescription: string;
  flavorProfile: string[];
  culinaryTools: string[];
  stapleIngredients: string[];
  iconicDishes: string[];
  masterTechnique: string;
  sortOrder: number;
}

export interface CategorySeed {
  slug: string;
  name: string;
  sortOrder: number;
}

export interface TagSeed {
  slug: string;
  name: string;
  kind: TagKind;
}

export interface IngredientSeed {
  slug: string;
  name: string;
  pluralName?: string;
  category: IngredientCategory;
  defaultUnit: UnitCode;
  densityGPerMl?: number;
  gramsPerPiece?: number;
  /** An ingredient can carry several allergens — soy sauce is soy AND wheat. */
  allergens?: AllergenKey[];
  cautions?: HealthCautionKey[];
  /** Only where the category does not already imply it (stocks, sauces). */
  animalProduct?: AnimalProduct;
  /** "Can't find it?" — for ingredients that are hard to get outside their home region. */
  substitutes?: SubstituteSeed[];
  aliases?: string[];
}

export interface SubstituteSeed {
  /** A catalogue slug — name and allergens then come from the catalogue. */
  ingredient?: string;
  /** A free-text product name, when the substitute is not in the catalogue. */
  name?: string;
  note: string;
  /** Known allergens of a free-text substitute. Omit when unknown. */
  allergens?: AllergenKey[];
}

export interface RecipeIngredientSeed {
  ingredient?: string;
  displayOverride?: string;
  groupLabel?: string;
  quantity?: number;
  quantityMax?: number;
  unit?: UnitCode;
  isQualitative?: boolean;
  qualitativeText?: string;
  isOptional?: boolean;
  scaling?: ScalingPolicy;
  preparationNote?: string;
}

export interface RecipeInstructionSeed {
  title: string;
  body: string;
  durationMinutes?: number;
  tip?: string;
}

export interface RecipeSeed {
  slug: string;
  title: string;
  subtitle: string; // mono eyebrow above the title on cards
  description: string;
  longDescription?: string;
  cuisine: string;
  category: string;
  difficulty: Difficulty;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  servings: number;
  servingsNoun?: string;
  minServings?: number;
  maxServings?: number;
  heroImageUrl?: string;
  heroImageAlt: string;
  videoUrl?: string;
  tags: string[];
  dishGroup?: string;
  publishedAt: string;
  heritage: string;
  pairing: string;
  secrets: string[];
  ingredients: RecipeIngredientSeed[];
  instructions: RecipeInstructionSeed[];
}
