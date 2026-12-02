/**
 * Content validation — the gate between "someone wrote a recipe" and "it ships".
 *
 * The type system already guarantees shape. This checks the things types
 * cannot: that a slug points somewhere, that a quantity is plausible, that
 * every ingredient the scaler will touch has what the scaler needs. It is
 * deliberately separate from the test suite so a content author can run it on
 * its own and read the output without knowing what a test runner is.
 *
 *   pnpm validate:content
 *
 * Exit code 1 on any error, 0 on warnings only.
 */
import { CUISINES } from '../src/content/cuisines';
import { CATEGORIES, TAGS } from '../src/content/taxonomy';
import { INGREDIENTS } from '../src/content/ingredients';
import { ALL_RECIPE_SEEDS } from '../src/content/recipes';
import { DIMENSION_OF } from '../src/lib/units/table';
import { isAllergenKey } from '../src/lib/allergens';
import { getDataset } from '../src/lib/data/local/dataset';
import { scaleRecipe } from '../src/lib/scaling/scaleRecipe';
import { isCautionKey } from '../src/lib/health/cautions';
import { checkDietaryTags } from '../src/lib/dietary';
import { parseVideoUrl } from '../src/lib/media/video';
import { MAX_SLUG_LENGTH, SLUG_PATTERN } from '../src/lib/security/slug';

interface Problem {
  level: 'error' | 'warning';
  where: string;
  message: string;
}

const problems: Problem[] = [];
const error = (where: string, message: string) => problems.push({ level: 'error', where, message });
const warn = (where: string, message: string) =>
  problems.push({ level: 'warning', where, message });

const SCALING_POLICIES = new Set(['linear', 'fixed', 'nonlinear_warn']);

function checkUnique(label: string, slugs: string[]): void {
  const seen = new Set<string>();
  for (const slug of slugs) {
    if (!SLUG_PATTERN.test(slug)) error(`${label}:${slug}`, 'slug is not lowercase-kebab-case');
    if (slug.length > MAX_SLUG_LENGTH) error(`${label}:${slug}`, 'slug is too long');
    if (seen.has(slug)) error(`${label}:${slug}`, 'duplicate slug');
    seen.add(slug);
  }
}

// ---------------------------------------------------------------- taxonomies

checkUnique(
  'cuisine',
  CUISINES.map((c) => c.slug),
);
checkUnique(
  'category',
  CATEGORIES.map((c) => c.slug),
);
checkUnique(
  'tag',
  TAGS.map((t) => t.slug),
);
checkUnique(
  'ingredient',
  INGREDIENTS.map((i) => i.slug),
);
checkUnique(
  'recipe',
  ALL_RECIPE_SEEDS.map((r) => r.slug),
);

const cuisineSlugs = new Set(CUISINES.map((c) => c.slug));
const categorySlugs = new Set(CATEGORIES.map((c) => c.slug));
const tagSlugs = new Set(TAGS.map((t) => t.slug));
const ingredientSlugs = new Set(INGREDIENTS.map((i) => i.slug));
const ingredientBySlug = new Map(INGREDIENTS.map((i) => [i.slug, i]));

// An alias that collides with a real slug makes search ambiguous.
const aliasOwner = new Map<string, string>();
for (const ingredient of INGREDIENTS) {
  const at = `ingredient:${ingredient.slug}`;
  for (const key of ingredient.allergens ?? []) {
    if (!isAllergenKey(key)) error(at, `unknown allergen key "${key}"`);
  }
  if (new Set(ingredient.allergens ?? []).size !== (ingredient.allergens ?? []).length) {
    error(at, 'allergen listed twice');
  }
  for (const key of ingredient.cautions ?? []) {
    if (!isCautionKey(key)) error(at, `unknown health caution "${key}"`);
  }
  for (const sub of ingredient.substitutes ?? []) {
    if (!sub.ingredient === !sub.name) {
      error(at, 'a substitute needs exactly one of "ingredient" or "name"');
    }
    if (sub.ingredient && !ingredientSlugs.has(sub.ingredient)) {
      error(at, `substitute "${sub.ingredient}" is not in the catalogue`);
    }
    if (sub.ingredient === ingredient.slug) error(at, 'an ingredient cannot substitute itself');
    if (!sub.note.trim()) error(at, 'every substitute needs a note saying what changes');
    for (const key of sub.allergens ?? []) {
      if (!isAllergenKey(key)) error(at, `substitute has unknown allergen "${key}"`);
    }
  }
  if (ingredient.gramsPerPiece !== undefined && ingredient.gramsPerPiece <= 0) {
    error(`ingredient:${ingredient.slug}`, 'gramsPerPiece must be positive');
  }
  if (ingredient.densityGPerMl !== undefined && ingredient.densityGPerMl <= 0) {
    error(`ingredient:${ingredient.slug}`, 'density must be positive');
  }
  for (const alias of ingredient.aliases ?? []) {
    const normalised = alias.trim().toLowerCase();
    if (ingredientSlugs.has(normalised) && normalised !== ingredient.slug) {
      error(`ingredient:${ingredient.slug}`, `alias "${alias}" collides with another slug`);
    }
    const owner = aliasOwner.get(normalised);
    if (owner && owner !== ingredient.slug) {
      warn(`ingredient:${ingredient.slug}`, `alias "${alias}" is also used by ${owner}`);
    }
    aliasOwner.set(normalised, ingredient.slug);
  }
}

// ------------------------------------------------------------------ cuisines

for (const cuisine of CUISINES) {
  const where = `cuisine:${cuisine.slug}`;
  if (cuisine.code.length !== 2) warn(where, `code "${cuisine.code}" is not two characters`);
  if (!cuisine.longDescription || cuisine.longDescription.length < 80) {
    warn(where, 'longDescription is thin — the culture page will look empty');
  }
  if (cuisine.flavorProfile.length === 0) warn(where, 'no flavour profile');
  if (!cuisine.masterTechnique) warn(where, 'no master technique');
}

// ------------------------------------------------------------------- recipes

const usedIngredients = new Set<string>();
const dishGroups = new Map<string, string[]>();

for (const recipe of ALL_RECIPE_SEEDS) {
  const where = `recipe:${recipe.slug}`;

  if (!cuisineSlugs.has(recipe.cuisine)) error(where, `unknown cuisine "${recipe.cuisine}"`);
  if (!categorySlugs.has(recipe.category)) {
    error(where, `unknown category "${recipe.category}"`);
  }
  for (const tag of recipe.tags) {
    if (!tagSlugs.has(tag)) error(where, `unknown tag "${tag}"`);
  }

  const min = recipe.minServings ?? recipe.servings;
  const max = recipe.maxServings ?? recipe.servings;
  if (min > recipe.servings || max < recipe.servings) {
    error(where, `servings ${recipe.servings} is outside ${min}–${max}`);
  }
  if (recipe.prepTimeMinutes <= 0 || recipe.cookTimeMinutes < 0) {
    error(where, 'timing must be positive');
  }
  if (recipe.prepTimeMinutes + recipe.cookTimeMinutes > 24 * 60) {
    warn(where, 'total time is over 24 hours — is that intended?');
  }
  if (recipe.description.length < 40) warn(where, 'description is very short');
  if (recipe.instructions.length < 2) warn(where, 'only one step — is the method complete?');
  if (!recipe.heritage) warn(where, 'no heritage text — the Story tab will be thin');

  if (recipe.videoUrl !== undefined) {
    const video = parseVideoUrl(recipe.videoUrl);
    if (!video.ok)
      error(where, `videoUrl is not an allowed YouTube/Vimeo link: ${recipe.videoUrl}`);
  }

  // Dietary tags are claims people rely on for health and belief. Every one is
  // checked against the ingredients — optional ones included.
  const facts = recipe.ingredients
    .map((line) => (line.ingredient ? ingredientBySlug.get(line.ingredient) : undefined))
    .filter((i): i is (typeof INGREDIENTS)[number] => i !== undefined)
    .map((i) => ({
      slug: i.slug,
      name: i.name,
      category: i.category,
      allergens: i.allergens ?? [],
      animalProduct: i.animalProduct,
    }));
  for (const v of checkDietaryTags(recipe.tags, facts)) {
    error(where, `tagged "${v.tag}" but contains ${v.ingredientName}`);
  }

  if (recipe.dishGroup) {
    dishGroups.set(recipe.dishGroup, [...(dishGroups.get(recipe.dishGroup) ?? []), recipe.slug]);
  }

  const groupLabels = new Set<string>();
  for (const [index, ingredientLine] of recipe.ingredients.entries()) {
    const at = `${where}[${index}]`;

    if (ingredientLine.ingredient && !ingredientSlugs.has(ingredientLine.ingredient)) {
      error(at, `unknown ingredient "${ingredientLine.ingredient}"`);
    }
    if (ingredientLine.ingredient) usedIngredients.add(ingredientLine.ingredient);
    if (ingredientLine.groupLabel) groupLabels.add(ingredientLine.groupLabel);

    // The invariant the scaler and the shopping list both rely on.
    const measured = ingredientLine.quantity !== undefined && ingredientLine.unit !== undefined;
    const qualitative = ingredientLine.qualitativeText !== undefined;

    if (measured && qualitative) {
      error(at, 'is both measured and qualitative — pick one');
    }
    if (!measured && !qualitative) {
      error(at, 'has neither a quantity+unit nor qualitative text');
    }
    if (measured) {
      if (ingredientLine.quantity! <= 0) error(at, 'quantity must be positive');
      if (
        ingredientLine.quantityMax !== undefined &&
        ingredientLine.quantityMax <= ingredientLine.quantity!
      ) {
        error(at, 'quantityMax must be greater than quantity');
      }
      if (!(ingredientLine.unit! in DIMENSION_OF)) {
        error(at, `unknown unit "${ingredientLine.unit}"`);
      }
      if (ingredientLine.quantity! > 10_000) {
        warn(at, `quantity ${ingredientLine.quantity} ${ingredientLine.unit} looks like a typo`);
      }
    }

    if (ingredientLine.scaling && !SCALING_POLICIES.has(ingredientLine.scaling)) {
      error(at, `unknown scaling policy "${ingredientLine.scaling}"`);
    }
  }

  // A mixed list renders the ungrouped lines first, under no heading. That is
  // fine when they come first and odd when they are stranded between groups.
  const labels = recipe.ingredients.map((i) => i.groupLabel);
  const firstLabelled = labels.findIndex((l) => l !== undefined);
  if (firstLabelled > -1 && labels.slice(firstLabelled).some((l) => l === undefined)) {
    warn(where, 'ungrouped ingredients appear after a group label — they will render headless');
  }
}

// ------------------------------------------------------- scaling smoke check
//
// Heuristics about which ingredients "should" be fixed produce mostly false
// alarms. Running the real scaler over the real content does not: every recipe
// is scaled to every serving count it claims to support, and anything that
// comes back impossible is a genuine content defect.

const dataset = getDataset();
for (const recipe of dataset.recipes) {
  const where = `recipe:${recipe.slug}`;
  for (let servings = recipe.minServings; servings <= recipe.maxServings; servings++) {
    const scaled = scaleRecipe(recipe, servings);

    if (scaled.targetServings !== servings) {
      error(where, `scaling to ${servings} was clamped to ${scaled.targetServings}`);
      continue;
    }
    for (const cooked of scaled.ingredients) {
      const value = cooked.scaledQuantity ?? cooked.quantity;
      if (value === undefined) continue;
      const name = cooked.ingredient?.name ?? cooked.displayOverride ?? cooked.id;
      if (!Number.isFinite(value)) {
        error(where, `${name} scaled to a non-finite value at ${servings} servings`);
      } else if (value <= 0) {
        error(where, `${name} scaled to ${value} at ${servings} servings`);
      }
    }
  }
}

for (const [group, slugs] of dishGroups) {
  if (slugs.length < 2) {
    warn(`dishGroup:${group}`, `only one recipe (${slugs[0]}) — the group seam does nothing`);
  }
}

// The ingredient catalogue is meant to run ahead of the recipes — it is the
// vocabulary new recipes are written from. So this is a count, not a warning
// per item; a report full of noise is a report nobody reads.
const unused = INGREDIENTS.filter((i) => !usedIngredients.has(i.slug));

// -------------------------------------------------------------------- report

const errors = problems.filter((p) => p.level === 'error');
const warnings = problems.filter((p) => p.level === 'warning');

for (const p of problems) {
  const tag = p.level === 'error' ? 'ERROR  ' : 'warning';
  console.log(`${tag} ${p.where}: ${p.message}`);
}

console.log(
  `\n${ALL_RECIPE_SEEDS.length} recipes, ${CUISINES.length} cuisines, ${INGREDIENTS.length} ingredients checked — ` +
    `${errors.length} error(s), ${warnings.length} warning(s).`,
);
console.log(
  `${unused.length} ingredient(s) in the catalogue are not used by any recipe yet` +
    (unused.length > 0 ? `: ${unused.map((i) => i.slug).join(', ')}` : '.'),
);

if (errors.length > 0) process.exit(1);
