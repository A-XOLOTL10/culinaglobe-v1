# What a recipe data source must provide

_Last updated 2026-12-03. Companion to [FOOD-DATA-SOURCES.md](FOOD-DATA-SOURCES.md),
which covers which sources may legally be used._

Use this page to judge any recipe API or dataset before signing up, and to
know what the import has to fill in when it does not provide something. Each
field below is tied to the feature that breaks without it.

**Legend:** **Must** — the dish cannot be published without it.
**Should** — the feature degrades without it; we fill the gap (AI draft + human review).
**Nice** — improves quality; optional.

---

## 0. Licence first (check before anything else)

A data API returning recipe text is **not** permission to republish it. Before
choosing a provider, get written answers to these questions:

| Question                                                                                         | Why it matters for CulinaGlobe                                                                                                          |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| May we **store** recipes permanently in our own database?                                        | Pages are pre-built and cached; search (Meilisearch) needs a copy. Many APIs (e.g. Spoonacular, Edamam) limit caching to hours or days. |
| May we **modify** recipes (adjust ingredients to match a video, substitute by country, rescale)? | The AI video-matching and local-substitute features change the recipe.                                                                  |
| May we **show images** on our site and in social previews?                                       | Photos are usually licensed separately from text.                                                                                       |
| Is **commercial use with ads** allowed?                                                          | Our revenue is ads.                                                                                                                     |
| What **attribution** is required, and where?                                                     | It must be shown on every recipe page.                                                                                                  |
| Price and **rate limits** at 10,000+ dishes?                                                     | Bulk import vs per-request pricing differ by orders of magnitude.                                                                       |
| Can we **keep** the data if we stop paying?                                                      | Otherwise the catalogue disappears with the subscription.                                                                               |

If the answer to "store" or "modify" is no, the API can only be used as a
**discovery list** (dish names and countries). Recipe text must then be written
or commissioned, and the AI pipeline drafts from our own ingredient data.

---

## 1. The dish (one record per recipe)

| Field                                                                          | Level              | Used by                                                               | If missing                                         |
| ------------------------------------------------------------------------------ | ------------------ | --------------------------------------------------------------------- | -------------------------------------------------- |
| Stable external **ID**                                                         | Must               | Re-imports and updates without duplicates                             | Cannot import safely                               |
| **Name** (English)                                                             | Must               | Page title, search, video search query                                | —                                                  |
| **Local / native names** and alternative spellings (e.g. "Jollof", "Benachin") | Should             | Search across languages, YouTube matching, "also known as"            | AI suggests and an editor confirms                 |
| **Country / cuisine of origin**                                                | Must               | Kitchen colour theme, cuisine pages, "popular near you", video search | Editor assigns                                     |
| Region within the country                                                      | Nice               | Cultural context                                                      | —                                                  |
| **Category / course** (breakfast, soup, main, snack, dessert, drink)           | Must               | Filters, feed shelves                                                 | AI classifies, editor checks                       |
| Tags: technique, occasion, meal time                                           | Nice               | Filters, "Why this?" reasons                                          | —                                                  |
| **Short description** (1–2 sentences)                                          | Must               | Cards, search results, social previews                                | AI drafts, editor approves                         |
| Longer description / cultural story                                            | Should             | "Story & Pairings" tab (`heritage`, `pairing`, `secrets`)             | Written by us                                      |
| **Servings** (number)                                                          | Must               | **Portion scaling** — everything is scaled from this                  | Cannot scale; import rejected                      |
| Serving noun ("plates", "bowls", "pieces")                                     | Nice               | "Serves 4 bowls"                                                      | Defaults to "servings"                             |
| **Prep time** and **cook time** (minutes)                                      | Must               | "Under 30 mins" filter, feed "Quick" shelf, cards                     | AI estimates, flagged for review                   |
| **Difficulty**                                                                 | Should             | Filter; skill-based feed ranking                                      | AI estimates                                       |
| **Main image** URL, with licence and alt text                                  | Should             | Cards, hero, social previews, LCP performance                         | Designed placeholder plate (already built)         |
| Image width/height                                                             | Nice               | Prevents layout shift (CLS)                                           | Measured at import                                 |
| Nutrition per serving (kcal, protein, carbs, fat, fibre)                       | Nice               | Nutrition panel                                                       | Computed from USDA FoodData Central per ingredient |
| Source URL and author / attribution text                                       | Must (if licensed) | Legal attribution on the page                                         | —                                                  |
| Last-updated timestamp                                                         | Should             | Incremental re-imports                                                | Full re-import                                     |
| Popularity signal (ratings, saves, views)                                      | Nice               | "Popular" ranking, kept **separate** from editorial choice            | Our own activity data over time                    |

---

## 2. Ingredients (one row per line of the recipe)

This is the most important part. Allergens, dietary tags, scaling, the
shopping list and substitutes are all **calculated from it**.

| Field                                                                                                    | Level  | Used by                                                                         | If missing                                                                |
| -------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| **Structured quantity** (a number, or a min–max range)                                                   | Must   | Portion scaling, shopping-list totals                                           | Parsed from text by AI and **flagged for review**. Never guessed silently |
| **Unit** as a code (g, ml, cup, tbsp, tsp, piece, pinch…)                                                | Must   | Unit conversion (metric/imperial), shopping-list merging                        | Parsed and normalised to our unit codes                                   |
| **Ingredient identity**: a stable ID or a clean name ("tomato paste", not "2 tbsp tomato paste, heaped") | Must   | Mapping to _our_ ingredient catalogue → allergens, cautions, substitutes, aisle | AI maps to our catalogue; unmapped lines block publishing                 |
| Original line text ("2 heaped tbsp tomato paste")                                                        | Should | Shown when quantities are qualitative ("salt to taste")                         | —                                                                         |
| Preparation note ("finely chopped")                                                                      | Should | Displayed beside the ingredient                                                 | —                                                                         |
| Optional flag                                                                                            | Should | Dietary checks include optional ingredients                                     | Defaults to not optional                                                  |
| Group heading ("For the pepper base")                                                                    | Nice   | Grouped ingredient list                                                         | Single list                                                               |

**Why mapping to our own ingredient catalogue matters:** allergens are never
taken from an external API as fact. Each of our ingredients records its
allergens (the 14 UK/EU major allergens, which also cover the US 9), health
cautions (raw poultry, eggs, alcohol, hot chilli…), animal product type,
density (for cup ↔ gram conversion), grams per piece, shopping aisle and
substitutes. Mapping a recipe's ingredients to ours makes every recipe's
allergen list **calculated and consistent**. The safety filter that hides
dishes from people with allergies depends on this.

What our ingredient catalogue needs per ingredient (from USDA FoodData Central,
Open Food Facts, or AI drafts plus review):

| Field                                                                         | Level                           |
| ----------------------------------------------------------------------------- | ------------------------------- |
| Name, plural, aliases (including local names: "ugwu" = fluted pumpkin leaves) | Must                            |
| Category / shopping aisle                                                     | Must                            |
| Allergens (14 keys)                                                           | Must, **human-reviewed**        |
| Health cautions                                                               | Must, **human-reviewed**        |
| Animal product type (meat / seafood / dairy / egg)                            | Must                            |
| Density g/ml, grams per piece                                                 | Should (needed for conversions) |
| Substitutes, with their own allergens                                         | Should                          |
| Availability by country                                                       | Nice (later, partner stores)    |

---

## 3. Method (one row per step)

| Field                                                   | Level | Used by                                                 | If missing                       |
| ------------------------------------------------------- | ----- | ------------------------------------------------------- | -------------------------------- |
| **Ordered steps** as separate items (not one paragraph) | Must  | Step list, "continue at step 4", video chapter matching | AI splits a paragraph into steps |
| Step text                                               | Must  | —                                                       | —                                |
| Step duration (minutes)                                 | Nice  | Timers, "Quick" accuracy                                | —                                |
| Step image                                              | Nice  | —                                                       | —                                |
| Tips / warnings                                         | Nice  | Tip boxes                                               | —                                |

---

## 4. Video

| Field                              | Level | Notes                                                                                                                                                          |
| ---------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A YouTube or Vimeo link per recipe | Nice  | Some sources include one (TheMealDB does). Otherwise our finder ([VIDEOS.md](../VIDEOS.md)) searches YouTube, and every video is **human-approved** either way |

Our video finder uses: the dish name, alternative names and cuisine (to
search), and the ingredient list (for the planned "match the recipe to the
video" step).

---

## 5. What we build on top (do not expect from any API)

| Feature                                    | Comes from                                                                                   |
| ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Allergens, cautions, dietary tags per dish | **Calculated** from mapped ingredients (§2)                                                  |
| Portion scaling                            | Our scaling engine, from servings + structured quantities                                    |
| Metric ↔ imperial                          | Our unit table + ingredient density                                                          |
| Local substitutes by country               | Our substitute table per ingredient per country (AI-drafted, human-reviewed)                 |
| Video-matched ingredient version           | AI reads the approved video's description → our code recalculates allergens → human approves |
| Search across languages                    | Meilisearch over name + local names + ingredients                                            |
| Personal feed, safety filter               | Our feed engine on the device                                                                |
| Cultural story                             | Written by us (or Wikidata / UNESCO facts + editor)                                          |

---

## 6. Format and delivery

| Requirement                                         | Why                               |
| --------------------------------------------------- | --------------------------------- |
| JSON over HTTPS with an API key (server-side only)  | Keys never reach the browser      |
| Bulk export or pagination, with a stable sort order | Importing 10,000+ dishes          |
| "Changed since" filter or webhooks                  | Cheap nightly updates             |
| UTF-8, with accents and non-Latin scripts intact    | Local dish names                  |
| Documented rate limits and error codes              | The importer retries safely       |
| ISO country codes, or names we can map to them      | Country pages, "popular near you" |

---

## 7. Scoring a candidate source

Score each 0–3, then multiply by its weight. Anything that fails a **gate**
is out, whatever its score.

| Criterion                                                                              | Weight | Gate?                                          |
| -------------------------------------------------------------------------------------- | ------ | ---------------------------------------------- |
| Licence allows storage + modification + commercial use with ads                        | —      | **Gate**                                       |
| Structured ingredient quantities and units                                             | 3      | **Gate** (unless we accept parsing everything) |
| Coverage of the dishes and countries we want (sample 30 iconic dishes from 5 cuisines) | 3      |                                                |
| Servings and times present                                                             | 2      |                                                |
| Image rights included                                                                  | 2      |                                                |
| Separate steps                                                                         | 1      |                                                |
| Local and alternative names                                                            | 1      |                                                |
| Price at 10,000 dishes plus updates                                                    | 2      |                                                |
| Bulk access / change feed                                                              | 1      |                                                |

Send me the shortlist (links to each provider's API docs and terms) and I
will score them against this table and test-import 10 dishes from the best.

---

## 8. Where it lands in our database

The catalogue tables are already designed in
`supabase/migrations/20261118000000_global_catalog_foundation.sql` (`recipes`,
`recipe_ingredients`, `recipe_instructions`, `ingredients`, `ingredient_alternatives`,
`ingredient_availability`, `recipe_media`, `recipe_translations`, `cuisines`,
`categories`, `tags`). That migration has **not** been run yet. It will be
reviewed and run together with the importer, once a source is chosen.
Approved tutorial videos live in `dish_videos` (migration written; see
[VIDEOS.md](../VIDEOS.md) for running it), keyed by the same recipe slug.
