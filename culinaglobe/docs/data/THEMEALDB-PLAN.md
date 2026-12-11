# TheMealDB ingestion — plan, gaps and decisions

> **Superseded on 2026-12-03.** Matching our 96 seed dishes showed TheMealDB has
> a real match for only ~24 of them, and none of the Nigerian or Ghanaian ones.
> So it is not used as a recipe or image source. See
> [OWN-DATA-PLAN.md](OWN-DATA-PLAN.md). This page is kept for the measurements
> and in case it is useful later.

_Written 2026-12-03, before any ingestion code. Every number below was measured
from the live API that day (free key `1`, all 26 first-letter searches)._

Hard rules for this work are the 17 rules agreed on 2026-12-03 (source of
truth = TheMealDB; nothing fabricated; AI values labelled and reviewed; no
publishing before review; allergens from our own catalogue; no substitutes or
availability during ingestion). Where the ingestion brief and the hard rules
disagree, **the hard rules win** (see §3).

---

## 1. What TheMealDB actually contains

| Measure                                                                  | Result                                                                      | What it means for us                                                                     |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Meals                                                                    | **790** (complete; no 100-item cap on letter search)                        | A seed, not the 10,000+ catalogue (rule 15)                                              |
| `strArea` filled                                                         | 600 of 790 (**76 %**)                                                       | 190 meals have no area: country must be AI-classified and reviewed                       |
| Areas with at least one meal                                             | **38** (the area list shows 195, most of them empty)                        | Many countries have nothing                                                              |
| Area labels                                                              | Mixed: "British", "Spanish" vs "United States", "France", "Norway", "India" | Needs a mapping table to ISO country + cuisine                                           |
| African meals                                                            | **39** (Algerian 12, Tunisian 8, Egyptian 8, Moroccan 6, Kenyan 5)          | **No Nigerian or Ghanaian meals at all.** West African dishes must stay our own content  |
| Categories                                                               | Beef, Chicken, Dessert, Vegetarian, Side… (14)                              | Mostly _protein_ types, not courses. Becomes tags; course needs mapping                  |
| Instructions                                                             | 100 %; 91 % have 3+ paragraphs                                              | Splitting into steps is mostly mechanical                                                |
| Ingredient lines                                                         | 8,152; only 30 with no measure                                              | Good                                                                                     |
| Measures that start with a number/unit                                   | **~88 %**                                                                   | Code can parse most; ~12 % are messy ("Juice", "175g/6oz", "1 Jar", "Dash", "spinkling") |
| Distinct ingredient names                                                | **946**; 405 used in only one recipe                                        | The biggest review job (rules 9–10)                                                      |
| Servings stated anywhere                                                 | ~**20 %** (mentioned in the text)                                           | ~630 meals need an AI estimate plus review before scaling (rule 6)                       |
| Any time mentioned in the text                                           | 85 %                                                                        | Mostly step times, not prep/cook totals: AI estimate, flagged (rule 7)                   |
| Description                                                              | **none**                                                                    | A "Must" field: AI draft plus review                                                     |
| Local / other names (`strMealAlternate`)                                 | **0 %**                                                                     | Multilingual search aliases: paused                                                      |
| `strYoutube`                                                             | 75 %                                                                        | Goes through our video approval (some will be dead or unembeddable)                      |
| `strSource` (original website)                                           | 95 %                                                                        | Most recipes come from other sites (copyright, see §2)                                   |
| Image licence metadata (`strImageSource`, `strCreativeCommonsConfirmed`) | **0 %**                                                                     | Image rights unknown for every meal (rule 14)                                            |
| `dateModified`                                                           | 62 %                                                                        | Re-import everything instead (790 meals = 26 requests)                                   |

### How much ingredient review unlocks how many recipes

Rule 10 means a recipe can only publish once **all** its ingredients are in our
reviewed catalogue. Reviewing the most common ingredients first gives:

| Ingredients reviewed | Recipes publishable |
| -------------------- | ------------------- |
| 100                  | 38 (5 %)            |
| 200                  | 118 (15 %)          |
| 300                  | 227 (29 %)          |
| 500                  | 459 (58 %)          |
| all 946              | 790 (100 %)         |

It's a long tail. **Better:** choose the dishes first (an editorial seed of
iconic dishes per cuisine), then review only _their_ ingredients.

---

## 2. TheMealDB terms (read 2026-12-03)

- Test key `1`: "during development of your app or for educational use". A
  public release needs the **supporter key** (one-off lifetime payment; price
  not shown on the site). It also unlocks the full list and multi-ingredient
  filter.
- Copying and modifying API data is allowed ("copy and modify any content
  returned from the API … official end points"). No storage limit is stated.
- Credit is required: "Recipe data and imagery: TheMealDB (https://www.themealdb.com/)".
- **Images** are mostly user-made artwork, and **no image carries licence
  metadata**. Commercial / ad-supported use is **not addressed**.
- Their terms also say third-party content needs the owner's permission. 95 %
  of meals link to an original website, so the _method text_ may be someone
  else's writing.
- Rate limit: not stated.
- Image sizes: append `/small` (200 px), `/medium` (350 px) or `/large` (500 px).

**Action for you:** email the owner (address on themealdb.com/api.php). Ask for
written confirmation that an ad-supported website may show the recipes and
images with credit, and buy the supporter key before launch.

---

## 3. Conflicts in the brief (resolved by the hard rules)

| Brief says                                 | Hard rule says                                   | Resolution                                                                                                                           |
| ------------------------------------------ | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| §9 Never invent servings                   | Rule 6: estimate when needed, flag               | AI estimate, `source = ai_estimate`, `review_status = pending`; scaling hidden until approved                                        |
| §8 Never invent times                      | Rule 7: may estimate, flag                       | Same as servings; "Under 30 mins" ignores unreviewed times                                                                           |
| §14 Classify ingredient availability now   | Rule 17: availability is a separate future layer | **Paused.** No availability data during ingestion                                                                                    |
| §5 Normalise names ("Tomatoes" → "tomato") | Rule 9: map to _our_ catalogue                   | Normalised name is only the matching key; the link to a catalogue ingredient is what counts                                          |
| §10 Don't rewrite instructions             | Copyright risk (§2)                              | Keep the original stored privately (rule 12). **Decision needed:** publish the original with credit, or AI-reworded steps (reviewed) |
| §34 `lib/themealdb/client.ts`              | Project rule: `lib/` stays pure                  | Network client lives in `scripts/mealdb/`; parsing and validation (pure) in `lib/mealdb/`                                            |

---

## 4. The tree

Every branch is an **offline step** with its own output. The website only ever
reads **published** recipes, which are pre-built and cached, so nothing here
can slow down or break what visitors use. A branch that fails stops only its
own children.

```
Recipe foundation
│
├─ 1. FETCH ......................................... GO   (no AI, no DB)
│     scripts/mealdb/fetch.ts → data/mealdb/raw/*.json  (26 requests, ~1 min)
│
├─ 2. NORMALISE (code only) ......................... GO
│   ├─ 2a pair ingredient + measure, keep originals
│   ├─ 2b measure parser → quantity, unit, qualitative, scalable   (~88 %)
│   ├─ 2c split instructions into steps, keep original text
│   ├─ 2d area → ISO country + cuisine (mapping table for the 38 labels)
│   ├─ 2e category → course + protein tag (mapping table)
│   └─ 2f slug, image sizes, YouTube + source URL, credit text
│
├─ 3. VALIDATE ...................................... GO
│     PASS / WARNING / NEEDS_REVIEW per meal → a readable report
│     ✋ checkpoint: you review 10 sample meals before going further
│
├─ 4. INGREDIENT CATALOGUE .......................... GO (human-heavy)
│   ├─ 4a distinct names → match to existing catalogue / new candidates
│   ├─ 4b allergens, cautions, animal product → AI draft (needs key) or by hand
│   └─ 4c you approve → recipes whose ingredients are all approved unlock
│
├─ 5. AI FILL-INS ................................... PAUSED until ANTHROPIC_API_KEY
│     servings · prep/cook time · description · ambiguous country ·
│     the ~12 % messy measures. All labelled ai_estimate, review pending
│
├─ 6. REVIEW + PUBLISH GATE ......................... after 3–5
│     Supabase tables with original + normalised value + source + review
│     status per required field. Published = every required field approved
│
├─ 7. SITE READS SUPABASE ........................... after 6
│     repository adapter switch (DATA_SOURCE=supabase); pages stay static
│
├─ 8. VIDEOS ........................................ GO (already built)
│     strYoutube → dish_videos candidates → embeddable check → your approval
│
└─ PAUSED (rules or missing data)
      ingredient availability · country substitutes · ingredient requests ·
      local-name search aliases · nutrition · "popular near you" ·
      AI recipe-to-video matching
```

## 5. Features that TheMealDB data cannot support yet

| Feature                             | Status with TheMealDB                             | Why                                                            |
| ----------------------------------- | ------------------------------------------------- | -------------------------------------------------------------- |
| Portion scaling                     | **Paused per recipe** until servings are approved | Servings are missing for ~80 % of meals                        |
| "Under 30 mins" filter, Quick shelf | Uses approved times only                          | Times are not provided                                         |
| Allergen safety filter              | **Works**, once ingredients are reviewed          | Calculated from our catalogue (rule 10)                        |
| Country pages, kitchen colours      | Works after the area mapping                      | 24 % need classification                                       |
| West African cuisines               | **Not covered**                                   | 0 Nigerian or Ghanaian meals; keep our own recipes             |
| Multilingual / local-name search    | Paused                                            | No alternative names                                           |
| Nutrition                           | Paused                                            | Not provided (later: USDA per ingredient)                      |
| "Popular near you"                  | Paused                                            | No popularity data; later from our own activity                |
| Recipe images                       | **Pending permission**                            | No licence metadata; designed placeholders exist as a fallback |
| Video tutorials                     | Works through approval                            | 75 % have a link, possibly dead                                |
| Substitutes / availability          | Paused by rules 16–17                             | Separate future layer                                          |
