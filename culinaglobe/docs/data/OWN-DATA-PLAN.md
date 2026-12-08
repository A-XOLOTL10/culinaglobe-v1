# CulinaGlobe's own recipe data

_Decided 2026-12-03. Replaces TheMealDB as the main source; see
[THEMEALDB-PLAN.md](THEMEALDB-PLAN.md) for why._

## Why our own data

Measured on 2026-12-03, TheMealDB has a real match for only **~24 of our 96
seed dishes** and **none** of the Nigerian or Ghanaian ones. It also lacks the
servings, times, descriptions and image licences our features need. Writing
our own recipes in our own format is less work than fixing theirs, and the
result is ours: no licence questions, no attribution, one consistent style.

## The tree

Each branch works on its own. The website only shows what has been reviewed.

```
Own data
│
├─ A. DISH LIST ................. DONE   src/content/seed-dishes.ts
│     96 iconic dishes, 12 per kitchen, with what each looks like.
│     Edit it to add, remove or rename dishes (slugs are permanent).
│
├─ B0. THEMEALDB PHOTOS + VIDEOS . DONE 2026-12-08   pnpm mealdb:media
│     23 dishes TheMealDB really has (src/content/mealdb-matches.ts): photo
│     downloaded + credited, YouTube link checked live/embeddable (21 of 23).
│     Needs THEMEALDB_API_KEY ("1" for development; supporter key for launch).
│
├─ B. IMAGES (the other 73) ...... READY — your part: generate them
│     pnpm images:prompts  → docs/data/IMAGE-PROMPTS.md (prompt + file name per dish)
│     ChatGPT (or any generator) → download → rename → ./image-inbox
│     pnpm images:prepare  → 1600×1200 WebP in public/images/dishes, wired to the
│                            recipe by slug, ticked off in the checklist
│     Shown with a small "AI illustration" label on the recipe page.
│
├─ C. RECIPES ................... NEXT — written by Claude, reviewed by you
│     Claude writes each recipe directly in the app's recipe format
│     (src/content/recipes/*), in batches of ~10, one kitchen at a time:
│     ingredients with real quantities and units, servings, prep/cook times
│     (approximate; cooks adjust), steps in our own words, cultural story.
│     `pnpm validate:content` + the test suite check every recipe:
│     units known, ingredients exist, scaling works, dietary tags consistent.
│     You review each batch (ideally someone who cooks that cuisine).
│
├─ D. INGREDIENT CATALOGUE ...... grows with C
│     New ingredients get allergens, health cautions, aisle, density and
│     substitutes. **Allergens are the safety-critical part: you check them
│     before a batch is published.** Recipe allergens are then calculated,
│     never typed by hand.
│
├─ E. VIDEOS .................... BUILT  pnpm videos:find (needs YouTube key) → you approve
│
└─ LATER
      move recipes into Supabase (when there are hundreds, or editors need a web form)
      Claude API script for thousands of dishes (Batch API, ~$0.05 per recipe)
      ingredient availability, substitutes by country, ingredient requests
```

## What still applies from the hard rules

| Rule                                                               | How it applies now                                                                                                                        |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Never fabricate                                                    | Recipes are authored, not "found", so they are honest drafts, labelled CulinaGlobe recipes. Nothing pretends to come from somewhere else. |
| AI work is reviewed before publishing                              | Every batch is reviewed by you. Images are checked one by one.                                                                            |
| Ingredients map to our catalogue; allergens are calculated from it | Unchanged, and enforced by `validate:content` and the tests.                                                                              |
| Servings needed for scaling                                        | Every authored recipe has servings.                                                                                                       |
| Times                                                              | Approximate. Cooks adjust; they power the "Under 30 mins" filter.                                                                         |
| No substitutes or availability layer yet                           | Unchanged.                                                                                                                                |
| Image provenance                                                   | The manifest records illustration vs photo; the page labels AI illustrations.                                                             |

## Honest limits

- AI-written recipes can be wrong: a quantity, a step order, a regional
  detail. That is why each batch is reviewed, and it is best to cook a few
  before launch. Common, well-documented dishes are more reliable than rare
  regional ones.
- AI images can look subtly wrong (the wrong colour of jollof, a wrong
  garnish). Generate again until the dish looks right; you know these dishes.
- Images: ChatGPT cannot save or name files into the project. You download
  and rename them; the prepare script does everything else. With an image API
  key (OpenAI, Google, Replicate…), a script can do all 96 unattended for a
  few cents to ~20 cents each; ask if you want that.
