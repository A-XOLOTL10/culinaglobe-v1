# 04. Algorithms and data structures

Each section covers: the problem, the method, the data structures, the edge cases it
handles, and the file. All of these are pure functions in `src/lib` with unit tests
beside them in `__tests__/`.

---

## 1. Recipe scaling — `lib/scaling/scaleRecipe.ts`

**Problem.** Change "serves 4" to "serves 7" without producing nonsense.

**Method.**

1. `target = clamp(round(requested), minServings, maxServings)`. If clamped → warning `CLAMPED_SERVINGS`.
2. `factor = target / servings`. If `factor === 1`, return the recipe unchanged (fast path).
3. For each ingredient line, by its `scaling` policy:
   - qualitative ("salt to taste") → unchanged;
   - `fixed` (one bay leaf, one packet of yeast) → unchanged + `FIXED_INGREDIENT`;
   - `nonlinear_warn` (chilli, salt, baking powder) → scaled + `NONLINEAR_INGREDIENT`;
   - count units (eggs, cloves) that end up fractional → scaled + `PARTIAL_COUNT`;
   - otherwise → `quantity × factor` (and `quantityMax × factor` for ranges).
4. `factor ≥ 2` → `TIMING_ADVISORY`.

**Key decision.** **Time is never scaled.** Cooking time depends on pot geometry and
heat transfer, not quantity. Doubling a stew does not double its simmer.

**Separation.** It returns raw numbers. Rounding and unit display belong to the
formatter, so tests can assert exact arithmetic.

**Complexity.** O(n) in ingredient lines.

## 2. Unit conversion — `lib/units/convert.ts`, `table.ts`

**Data structure.** Lookup tables keyed by `UnitCode`:
`DIMENSION_OF` (mass / volume / count / imprecise), `TO_CANONICAL` (factor to g or ml),
`CANONICAL_OF` (g for mass, ml for volume).

**Method.**

- Same dimension: `value × TO_CANONICAL[from] / TO_CANONICAL[to]` through the canonical unit.
- Volume ↔ mass: needs the ingredient's `densityGPerMl`.
- Count ↔ mass: needs `gramsPerPiece`.
- Imprecise units (pinch, to taste): never convertible.

**Returns `Result<Quantity, UnitError>`.** Missing data is an error
(`MISSING_DENSITY`, `MISSING_PIECE_WEIGHT`, `INCOMPATIBLE_DIMENSION`), never a guess.
The comment explains why: "720 g flour" when the truth is 375 g is worse than "3 cups",
because the user cannot tell it is wrong.

## 3. Quantity formatting — `lib/units/format.ts`

Pipeline: **promote → round → render**.

1. **Promote** by magnitude: g ≥ 1000 → kg; ml ≥ 1000 → l; tsp divisible by 3 → tbsp; tbsp ≥ 16 → cup.
2. **Round to what a cook can measure:** counts to the nearest ¼; ≥ 100 to the nearest 5;
   ≥ 10 to the nearest whole number; below that to the nearest ½.
3. **Render fractions** (`toFraction`): split into whole + fraction; if the fraction is
   < 0.04, show the whole number; otherwise pick the closest vulgar glyph
   (½ ⅓ ¼ ¾ ⅔ ⅛…) by linear search; if the closest is more than 0.06 away, show a decimal.

## 4. Allergens, diet and cautions — `lib/allergens`, `lib/dietary`, `lib/health`

- **Allergens:** the 14 EU/UK declarable allergens (a published standard, ADR-022).
  `deriveAllergens(ingredients)` = **set union** of each ingredient's allergens, returned
  in a fixed order. O(n·k).
- **Diet check:** `animalProductsOf(ingredient)` gives a `Set<'meat'|'seafood'|'dairy'|'egg'>`;
  `checkDietaryTags` checks the four tags (vegetarian, vegan, dairy-free, gluten-free): for example "vegan" fails if the union is not empty, "vegetarian" if it holds meat or seafood. Optional ingredients count too.
  Run in `pnpm validate:content` and CI, so a wrong label cannot ship.
- **Health cautions** (hot chilli, high salt…) are derived the same way and feed the safety filter.

## 5. Shopping-list merge — `lib/grocery/merge.ts`, `aisles.ts`

**Rule:** two lines combine only if combining is arithmetically honest: **same catalogue
ingredient AND same unit**, or both qualitative. Different units are never converted
here (that would need a density).

**Data structures.** Each item keeps a `sources[]` list of `{recipeSlug, servings, contributed}`,
so removing a recipe subtracts exactly what it added (`removeRecipeContributions`).
A new contribution un-ticks the item (what was bought is no longer enough).

**Ordering.** `AISLE_ORDER` is the walk through a shop (fresh first, freezer and drinks
last); `aisleRank` maps an aisle to its index for sorting.

## 6. Search ranking — `lib/data/local/repositories.ts`

**Method.** Normalise the query to lower-case tokens, then score each recipe by
**weighted field matches**:

| Match                     | Weight |
| ------------------------- | ------ |
| Exact title               | 100    |
| Title starts with query   | 60     |
| Token in title            | 40     |
| Token in subtitle         | 15     |
| Token in ingredient names | 12     |
| Token in cuisine name     | 10     |
| Token in tag names        | 8      |
| Token in description      | 6      |

Drop score 0, sort by score, then newest, then slug (a **total order**: an unstable sort would make pagination repeat or drop results), then paginate.
Each result reports `matchedOn` (which fields matched) for highlighting.
O(recipes × tokens). Fine for hundreds of recipes; the Supabase adapter would move this
to Postgres full-text search.

## 7. Personal feed — `lib/feed/` (engine built and tested; not on the home page yet)

Pipeline: **1 safety filter → 2 score → 3 sort → 4 fill shelves with variety rules.**

**1. Safety filter** (`safety.ts`). A dish that conflicts with the user's allergies,
diet or food needs is **removed**, never just ranked lower. Runs in the browser because
the food profile never leaves the device.

**2. Taste model** (`taste.ts`). No machine learning: **weighted counts with exponential time decay.**

```
event weights: open 1, read 1, video_half 2, save 3, add_to_list 3, cooked 5,
               unsave −1, not_interested −4, impression 0
weight(event) = EVENT_WEIGHT × 0.5^(ageDays / 14)          (half-life 14 days)
features(dish) = c:cuisine, k:category, t:each tag, i:each ingredient (each with its own weight)
taste model = Map<featureKey, Σ weighted events>
scoreTaste(dish) = tanh( Σ features(dish) / 6 )            (range −1..1)
```

`tanh` stops one heavily weighted feature from dominating. Dishes shown but never opened
build up "fatigue". At most 2,000 events are kept.

**3. Score** (`shelves.ts`):

```
score = 3·taste + 1.5·(loved cuisine) + popularity(country) + 0.3·freshness
        − 0.5·(harder than user's skill) − 0.5·(hot chilli for a "mild" user)
        − min(1, 0.15·timesIgnored)
freshness = max(0, 1 − daysSincePublished / 30)
```

**4. Sort and fill.** Sort by score with the slug as tie-break, so the same input always
gives the same feed (deterministic and testable). Fill shelves greedily in order:
featured (8), for_you (12), quick ≤ 30 min (8), near_you (8), explore (8). A `Set` of
used slugs stops a dish appearing twice; a `Map<cuisine, count>` enforces the variety cap
(3 per cuisine; 4 on "for you"; 1 on "explore"). Every dish carries a `reason`
("because you saved suya").

**Testing.** A property test (fast-check) generates random dishes and profiles and
asserts that no unsafe dish appears and no cap is broken. A backtest on synthetic users
checks the model actually learns preferences (it caught a too-strict cuisine cap).

## 8. "Continue where you left off" — `lib/resume/resume.ts`

**Data.** Up to 20 `ResumePoint`s `{slug, scroll 0..1, step, stepCount, videoSeconds,
videoDuration, secondsSpent, visits, updatedAt}`, newest first.

**Unfinished** if any: video between 15 s and 30 s before the end; step < stepCount;
scroll between 10 % and 90 %.

**Pick one suggestion:** ignore points younger than 2 minutes (they just left on purpose),
older than 14 days, dismissed since their last update, or the current page. Then

```
interest = ln(1 + minutesSpent) + 0.5·ln(1 + visits)
recency  = 1 − age / 14 days
score    = interest + 2·recency           → highest wins (linear scan, O(n))
```

Logarithms give diminishing returns: the 20th visit matters less than the 2nd.

**Storage.** JSON → **gzip with the browser's built-in `CompressionStream`** → a
`Uint8Array` in IndexedDB. A few KB becomes well under 1 KB. Falls back to plain JSON
where unsupported; anything unreadable decodes to an empty state, never an exception.

## 9. Activity time clamp — `record_activity()` SQL function

The client says "I was active N seconds". The server never trusts it:

```
v_seconds = clamp(reported, 0, 300)
credit    = min(v_seconds, ceil(now − last_seen_at) + 10)
total     = min(total + credit, 86400)
event.at  = clamp(client time, now − 10 min, now)
```

A tampered client cannot credit more time than really passed. `SELECT … FOR UPDATE`
locks the session row so two simultaneous beats cannot both be credited. A session id
that belongs to a different visitor is rejected.

## 10. Rate limiter — `lib/security/rateLimit.ts`

**Fixed-window counter.** `Map<key, {start, count}>`.

```
hit(key):
  no window, or window expired → new window {start: now, count: 1} → allow
  else count++ → allow if count ≤ limit
```

**Memory safety:** at most `maxKeys` (10,000). When full, expired windows are swept;
if still full, new keys are refused. A flood of fake IPs cannot exhaust memory.
O(1) per request (O(n) only for the sweep when full).

**Trade-off vs sliding window:** a fixed window allows up to 2× the limit at a window
boundary. Accepted, because this is one layer of several (Supabase and Vercel enforce
global limits). Per-instance memory means it is not global across server instances.

`clientIp` takes the first `x-forwarded-for` entry (set by Vercel), validates it as an
IP-shaped string, and falls back to `unknown`. Used only as a key, never stored.

## 11. Image file → dish matcher — `lib/media/dishImages.ts` `matchDishSlug`

**Problem.** Images arrive with names like `Nigerian Egusi Soup and Pounded Yam.png`;
they must be linked to the slug `egusi-soup` automatically, and never to the wrong dish.

**Method.**

1. Normalise (NFKD, lower-case, non-alphanumerics → `-`); reject names containing `/` or `\` (path traversal).
2. Exact slug match wins.
3. Split into a **word set**, removing filler words; `stem()` maps nigeria/nigerian, ghana/ghanaian, and drops a plural "s".
4. For each dish, score against its slug and its name separately (keep the better):
   `hits + hits / ownWords`, only if coverage ≥ 50 %.
5. +0.5 if the file names the dish's kitchen; −1 if it names a different kitchen.
6. If the runner-up is within 0.5 of the winner → `ambiguous` (refuse to guess).

Result type: `exact | guessed | ambiguous | none`. Refusing ambiguity is the safety
property: a wrong image on a dish is worse than no image.

## 12. YouTube candidate scoring — `lib/media/youtube/candidates.ts`

**Hard filters (reject):** not embeddable, not public, live/upcoming, unreadable
duration, too short, longer than an hour, title does not name the dish
(`mentionsDish` ignores generic words like "rice", "soup", "chicken"), non-tutorial words,
or blocked in every launch country.

**Score the rest:**

```
+2    title looks like a recipe ("how to", "recipe")
+min(3, log10(views)/2)      (1 M views ≈ +3: log scale so huge channels don't dominate)
+min(1.5, likes/views × 50)  (3 % like ratio ≈ +1.5)
+1    has captions   +1 has chapters   +1 length 4–25 min
−0.5  made for kids  −0.5 region-restricted somewhere
```

Scores only order candidates for a human. **Nothing goes live without approval.**
Chapters are parsed from the description (`chapters.ts`: timestamps like `1:23` or
`1:02:03`; at least a minimum count, the first at 0:00, each a minimum gap after the last, max 60; otherwise no chapters at all); ISO 8601 durations (`PT12M5S`) are parsed to seconds.

**Quota maths.** Search costs 100 units; details cost 1 unit per 50 videos. 16 recipes ≈ 1,616 units of 10,000/day.

## 13. Kitchen sync merge — `lib/kitchen/sync.ts`

- `mergeSaved(device, account)`: **ordered set union**, device first, de-duplicated. Nothing anyone saved is lost.
- `chooseList(device, account)`: the newer `updatedAt` wins whole; an empty side always loses; equal → `same`.
- `savedDiff(before, after)`: two set differences → rows to insert and rows to delete,
  so later syncs send only changes.

## 14. Age check — `lib/compliance/accountAge.ts`

`minimumAccountAge(countries) = max(12, max(ruleAge(c) for each known country))`, or 18
if no country is known. The countries are **the one the user picks AND the one their IP
comes from**: the strictest wins, so choosing a lenient country cannot bypass a stricter
home rule.
`ageInYears` uses UTC and subtracts one if the birthday has not happened yet this year.
Dates like `2023-02-31` (which JavaScript silently rolls over to March) are rejected by
round-tripping the parsed date.

## 15. Prompt timing rules — `lib/auth/gate.ts`, `lib/pwa/install.ts`

All are pure functions over an input object (testable without a browser):

```
shouldNudge (sign-up pop-up): signedOut ∧ ¬shownThisVisit ∧ ¬quietPath
            ∧ (no snooze ∨ snooze > 1 day ago) ∧ firstScrollAt ≠ null ∧ now − firstScrollAt ≥ 10 s

shouldOfferInstall: path ≠ none ∧ ¬otherDialogOpen ∧ ¬shownThisVisit ∧ ¬quietPath
            ∧ (no snooze ∨ snooze > 3 days ago) ∧ msOnSite ≥ (signedIn ? 5 s : 25 s)

installPathFor: standalone ∨ in-app browser → none
            beforeinstallprompt captured → prompt
            iPhone/iPad (iPad = "Macintosh" UA + maxTouchPoints > 1) → ios
            otherwise → none

appPageNeedsAccount(path): ¬ path matches /(sign-in|welcome|auth|offline|privacy|terms|health-and-allergens)/
```

## 16. Service-worker caching strategies — `public/sw.js`

| Request                                                                               | Strategy                                           | Limit                |
| ------------------------------------------------------------------------------------- | -------------------------------------------------- | -------------------- |
| Page navigation                                                                       | **Network first**, cache fallback, then `/offline` | 60 pages (FIFO trim) |
| `/_next/static`, `/icons`, `/brand`, `/images`                                        | **Cache first** (file names change per release)    | —                    |
| `/_next/image` (optimised images)                                                     | **Stale-while-revalidate**                         | 150 images           |
| `/api`, `/auth`, `/account`, `/welcome`, `/sign-in`, `/admin`, other origins, non-GET | **Never cached**                                   | —                    |

A page is cached only if it is `200`, same-origin, has no `Set-Cookie`, and is not
`Cache-Control: private/no-store`. Personal pages can never end up in the cache.

## 17. Small but important

| Function                                     | What it guarantees                                                                                                                           |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `safeNextPath` (`lib/auth/redirect.ts`)      | `?next=` is a same-site path: rejects `//evil.com`, `/\evil.com`, absolute URLs, control characters, and loops back into `/sign-in`          |
| `lib/media/video.ts`                         | Video URLs are parsed to a validated id, and the embed URL is **rebuilt** from an allow-list (YouTube nocookie, Vimeo), never passed through |
| `lib/consent/consent.ts` `readSessionCookie` | The visit cookie is reused only if its owner matches the current user; otherwise a new visit id                                              |
| `lib/media/player.ts`                        | Reads YouTube/Vimeo `postMessage` events, checking the message origin, to track video progress without loading their SDK scripts             |
