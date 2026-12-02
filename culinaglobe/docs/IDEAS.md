# CulinaGlobe — ideas to approve

Tick `[x]` next to each idea you want built, save the file, and ask Claude to
"build the ticked ideas in docs/IDEAS.md". Items marked **(recommended)** are
the ones I would do first. Anything not ticked stays unbuilt.

Already done is listed at the bottom so you can see what exists.

---

## 1. Food data — where the popular dishes come from

Popular dishes, not every dish: the catalogue stays editorially chosen (see
[data/FOOD-DATA-SOURCES.md](data/FOOD-DATA-SOURCES.md) for licensing details).

- [ ] **(recommended)** Use **Wikidata** as the starting list of dishes per
      country of origin. Its data is CC0 (free for commercial use). A small
      script queries "dishes whose country of origin is X" and writes a
      _candidate_ list for an editor to pick from — nothing is published
      automatically.
- [ ] Use **TheMealDB** for discovery: it filters by "area" (cuisine) and many
      meals already carry a YouTube link. The free test key is for development
      only; production needs the supporter key (£10 lifetime at the time of
      checking) and attribution. Recipe text should still be rewritten or
      commissioned — an API returning text is not a licence to republish it.
- [ ] Ask **TasteAtlas** for a partnership. It is the closest thing to
      "popular dishes by country", but no public API or data licence was
      found, so scraping it is off the table.
- [ ] Use **Spoonacular** or **Edamam** (paid) only for on-demand lookups —
      their terms restrict caching and bulk import.
- [ ] Use **USDA FoodData Central** (public domain) for ingredient nutrition.
- [ ] Popularity signal: store Google Trends interest per country as a
      _separate_ number beside editorial choice, never as proof of popularity.

## 2. Ingredients that are native in one place but not another

- [ ] **(recommended)** "Where are you cooking?" country selector (manual, no
      GPS), stored on the device. Substitutes and store suggestions then use
      that country.
- [ ] Per-country availability (`ingredient_availability` table in the
      Supabase migration) with a "last checked" date — stale data is shown as
      unknown, not as in stock.
- [ ] Partner-store links for hard-to-find ingredients, labelled as paid where
      a commission exists (FTC endorsement rules, 2023).
- [ ] **Decision needed:** the app now allows free-text substitutes ("Habanero")
      as well as catalogue ones. The Supabase table only allows catalogue
      ingredients. Keep free text (simpler for editors) or require every
      substitute to be a catalogue ingredient (stricter allergen data)?

## 3. Health and allergies

- [ ] **Decision needed:** add `cautions` and `animal_product` columns to the
      Supabase `ingredients` table so the health notes and dietary-tag checks
      built in V1 survive the database move. (recommended: yes)
- [ ] "My allergies" filter that hides recipes containing chosen allergens.
      Allergy choices can be sensitive health data under privacy law — keep them
      on the device only, or get legal advice before storing them on a server.
- [ ] Substitutes that would introduce a new allergen get a red warning, not
      just a note.

## 4. Video and images

- [ ] **(recommended)** Add real YouTube/Vimeo links to recipes as chefs film
      them. The player is already built; recipes without one say "Video coming
      soon" automatically.
- [ ] Self-hosted private videos (Supabase Storage or Mux) for CulinaGlobe's
      own chefs, instead of YouTube.
- [ ] Dish photographs with recorded rights and alt text (the migration's
      `recipe_media.rights_confirmed` must be true before publishing).
- [ ] **Decision needed:** the Supabase migration's video check only accepts
      YouTube links, but the app also accepts Vimeo. Allow Vimeo in the
      database, or YouTube only?

## 5. Chefs, comments, ratings, restaurants

All need accounts (Supabase Auth) first. The tables already exist in the
migration; the app does not use them yet.

- [ ] **(recommended)** Accounts with Supabase Auth (email link + Google).
      Users must tick "I agree to the Terms" when signing up (click-wrap — much
      stronger legally than a footer link).
- [ ] Chef profiles: bio, cuisines, where they cook, average rating.
- [ ] Comments with photos of results; chefs see and reply to comments on
      their recipes; report button; moderation queue before photos go live.
- [ ] Chef ratings (one per user per chef, only after the user has commented
      or saved that chef's recipe, to limit fake reviews).
- [ ] Restaurant listings per dish and country ("where to taste this near
      you"), supplied by partner agreements, not scraped. Paid placements
      labelled.

## 6. Translation (global)

- [ ] **(recommended)** Adopt **next-intl** for the interface. Which languages
      first? Write them here: `en, ___, ___`
- [ ] Translation tests: (a) every language has every key, (b) every
      `{placeholder}` in English exists in the translation, (c) no empty
      strings. These run in CI and fail the build.
- [ ] Ingredient names per country/language for the shopping list (aubergine →
      eggplant in the US, red bell pepper → tatashe in Nigeria). Wikidata labels
      can draft these; a human reviews before publishing. The
      `ingredient_translations` table already has a "reviewed by" field.
- [ ] Machine translation (DeepL / Google) for drafts only. Safety, allergen
      and legal text must be human-reviewed before it is shown — tests can
      prove a translation is complete, not that it is correct.
- [ ] Unit system toggle (metric/imperial) on the shopping list — the
      conversion code already exists in `src/lib/units`.

## 7. One app per cuisine

- [ ] **(recommended)** Keep one codebase and one main domain. Each cuisine is
      a "hub" that only sees its own recipes (built — see `lib/data/scoped.ts`).
      Later a hub can get its own sub-domain (`nigerian.culinaglobe.com`)
      without changing the code.
- [ ] Hub-scoped recipe URLs `/cuisines/nigerian/recipes/beef-suya` that return
      404 for another cuisine's recipe (canonical link stays `/recipes/...`).
- [ ] Mobile app later with React Native / Expo, reusing everything in
      `src/lib` (the architecture test keeps it UI-free so this works).

## 8. Security and reliability

- [ ] **(recommended)** Return a real HTTP 404 (not 200) for unknown pages.
      Today the root `app/loading.tsx` starts streaming before "not found" is
      known, so missing recipes show the 404 page with status 200 (a "soft
      404"). Fix: move the loading skeleton into the routes that need it.
- [ ] When accounts launch: protect `/chef/*` and `/admin/*` with a Next.js
      `proxy.ts` session check **and** Supabase row-level security (the
      database is the real lock; the proxy is the doorbell).
- [ ] Rate-limit comments, uploads and search.
- [ ] Error monitoring (Sentry) so production errors are seen, not guessed.

## 9. Legal (needs a lawyer before launch)

- [ ] Decide the legal entity, address and governing law — they are
      placeholders in `src/content/legal.ts`.
- [ ] Lawyer review of the Terms, Health & Allergy notice and Privacy notice in
      each launch country, then set `status: 'final'`.
- [ ] Nigeria: NDPA 2023 + GAID 2025 (in force 19 Sept 2025) — appoint a data
      protection contact once accounts exist.
- [ ] Cookie consent banner — only needed once analytics or other
      non-essential cookies are added.

## 10. Speed and smooth loading (LCP · INP · CLS)

- [ ] **(recommended)** Switch `DishImage` to `next/image`: the first visible
      photo is preloaded, the rest lazy; AVIF/WebP sizes per screen. Today it
      is a plain `<img loading="lazy">`, which would delay the main photo once
      real photos exist.
- [ ] **(recommended)** Per-page loading skeletons shaped exactly like the
      final page, so nothing jumps when content arrives (also fixes the soft
      404 in section 8).
- [ ] Long lists (10,000 dishes): paginated server pages plus "load more",
      with **TanStack Virtual** for the feed so only on-screen cards exist.
- [ ] Animations with **Motion** (motion.dev) for the modal, cards and feed,
      only `transform`/`opacity`, all off under "reduce motion".
- [ ] Real-user speed reporting with the **web-vitals** library.

## 11. Search and filters for 10,000+ dishes

**Decided:** Supabase (Postgres) is the source of truth; **Meilisearch
Community Edition** (MIT licence, free to self-host) is the search engine,
kept in sync from Supabase. Typesense was the alternative — its cloud credit
is one-time and its licence is GPL; Meilisearch is simpler to learn.
"Free" means self-hosted: it needs a small server of its own.
Postgres full-text search stays as the fallback if Meilisearch is down.

- [ ] Run Meilisearch locally for development (Docker Desktop — not
      installed yet — or the single Windows `.exe` download).
- [ ] Sync job: every published dish (plus its "also known as" names) is
      pushed from Supabase to Meilisearch; deletions too.
- [ ] Search repository for Meilisearch behind the existing interface, so
      the pages do not change and tests run against both.
- [ ] **(recommended)** "Also known as" names per dish: local names, native
      script, transliterations, regional and international names, each
      tagged with language and country (ofe egusi · miyan gushi · melon seed
      soup). Meilisearch synonyms + a Supabase table; a person reviews.
- [ ] Filters with counts: country, region, course, diet, "free from"
      allergens, time, difficulty, spice level, has video.
- [ ] Instant filter updates with **nuqs** (already installed).
- [ ] Weekly "searches with no results" report for editors.

## 12. Accounts — YouTube-style sign up and sign in

- [x] Account age rules per country — **built**
      (`src/lib/compliance/accountAge.ts`). An account needs the age at which
      local law lets a young person agree without a parent (Nigeria 18,
      UK/US 13, Brazil 12, EU 13–16…); CulinaGlobe's own floor is 12; an
      unknown country gets 18; the stricter of detected and chosen country
      applies. Younger visitors browse without an account, so no
      parental-consent system is needed. **A lawyer reviews the table
      before each launch country.**
- [ ] **Supabase Auth**: "Continue with Google" (One Tap), Apple, and email
      with a 6-digit code. Needs your Supabase project.
- [ ] Country detected from the connection (`x-vercel-ip-country`), shown
      and freely changeable — it only shapes the feed and ads.
- [ ] "Your devices" list with "sign out of other devices" (**ua-parser-js**).
- [ ] **Cloudflare Turnstile** bot check on email sign-up.

## 13. 30-second onboarding with AI

**Decided:** health information stays **on the user's device only**.

- [x] On-device food profile — **built** (`src/lib/profile/foodProfile.ts`,
      `src/features/profile/deviceProfileStore.ts`): allergies, ingredients
      to avoid, diet, food needs (no alcohol, low salt, pregnancy-safe, no
      whole nuts), loved cuisines, spice, skill, and a personalisation
      on/off switch. Stored in IndexedDB, so it survives sign-out and
      expired sessions; backup export/import file; no diagnoses collected.
- [ ] The flow: one-tap sign in → "Tell us how you eat" (type or speak) →
      the AI fills in the chips → you correct anything wrong → done.
- [ ] The AI call: the user's text goes to the LLM, the structured answer
      comes back and is saved **on the device only**; our server keeps no
      copy and the provider's zero-retention option is used where offered.
      The privacy notice says so.
- [ ] Speaking instead of typing: the browser's Web Speech API.

## 14. Home feed — "kitchen table" shelves

**Decided:** not a TikTok copy. A few purposeful shelves instead of an
endless scroll, and every dish says why it is there.

- [x] Feed engine — **built** (`src/lib/feed/`): safety filter (removes,
      never down-ranks) → taste model from on-device activity (weighted,
      two-week half-life) → scoring → shelves: Featured & special · For you
      · Quick tonight · Popular where you are · Something new. Variety
      rules; "not interested" hides a dish for good; with personalisation
      off the feed is still safety-filtered, just not personal.
- [x] Tests — **built**: a property test (fast-check, 300 random users and
      catalogues: no unsafe dish ever reaches a shelf) and a backtest with
      simulated users over 10,000 dishes ("For you" 48% from their hidden
      favourites vs 10% for popularity; 10,000 dishes ranked in ~47 ms).
- [ ] Interaction tracker component (IntersectionObserver for "seen",
      events kept on the device, capped at 2,000).
- [ ] Run the engine in a **Web Worker** (with **Comlink**, ~1 kB) so
      ranking never blocks scrolling or taps (INP).
- [ ] The shelves UI, with "Why this?" and "Not interested" on each card.

## 15. Insights dashboard

**Decided:** PostHog Cloud free tier (1M events/month, no card needed), in
**cookieless mode**, sending only counts — never food-profile data.

- [ ] PostHog setup and events: feed shown, shelf clicked, search with no
      results, safety-filter counts, ad seen/clicked.
- [ ] **In-chat analysis (recommended):** PostHog's official **MCP server**
      connects your analytics to an AI assistant such as Claude Code, so you
      can ask "which shelves got the most clicks this week?" in chat. Free
      to connect; a few of its AI-powered tools may use PostHog AI credits.
- [ ] Optional later: a small protected `/admin/insights` page for views
      PostHog cannot show.

## 16. Ads from food and ingredient manufacturers

**Decided:** only CulinaGlobe is paid (creator payouts later). Ads are
served from Supabase, never slow the page, never use health data.

- [ ] Formats: a small **picture-in-picture** card in a corner
      (dismissible), a **YouTube-style** short ad before tutorial videos
      (skippable), later a slim **marquee** strip. Always labelled
      "Sponsored". At most one ad visible at a time.
- [ ] Fast: ads load after the recipe (no effect on LCP), into a reserved
      space (no effect on CLS); ad choice runs in the Web Worker.
- [ ] Matching: recipe ingredients + the viewer's country; the device then
      hides any product containing the viewer's allergens (the advertiser
      never learns this).
- [ ] **Advertiser registration + KYC**: company details, business
      registration document, ID of the account owner, and **per product**:
      ingredient/allergen list, label photo, and the food-safety
      registration where the ad will run (e.g. NAFDAC number in Nigeria).
      Documents go to a private Supabase Storage bucket; nothing goes live
      until an admin approves both the advertiser and the product.
- [ ] Campaigns: country, cuisine, ingredient, dates, budget; reports show
      totals only.
- [ ] Payments: **Paystack** (Nigeria/Africa) and **Stripe** (international).
- [ ] Ad content rules: no health claims, no alcohol ads to minors,
      labelling per local advertising rules (e.g. ARCON vetting in Nigeria —
      confirm with a lawyer).

## 17. Documentation after testing

- [ ] Full system document: architecture, every page and feature in short
      form, content flow and access tree, how to detect a broken workflow,
      worst-case and failure diagrams, risk register with monitoring.
- [ ] Library and API inventory (security libraries first) with versions, so
      updates can be tracked.
- [ ] Catalogue of recurring errors for this kind of platform, each with
      how it is detected, prevented and fixed.

## APIs and services to research (bring me the links you choose)

Supabase (Auth, pgvector, Storage) · Google Identity Services (One Tap) ·
Sign in with Apple · an LLM API with structured output (e.g. Anthropic's
Claude API) · Web Speech API · Vercel geolocation headers · Cloudflare
Turnstile · PostHog · Sentry · Typesense / Meilisearch / Algolia · Stripe ·
Paystack · Flutterwave · Google Ad Manager / Kevel · Mux (video) ·
Wikidata SPARQL · USDA FoodData Central · Open Food Facts (product allergens
by barcode — useful for advertiser products).

---

## Already built (this round)

- Scrolling and navbar fix: the sticky header had no working z-index, so
  scrolled content slid over it. Cause: Tailwind v3 syntax (`-[--var]`) that
  Tailwind v4 silently turns into invalid CSS. The same bug was breaking
  every rounded corner and cuisine colour (~90 places). All converted, and a
  test now fails if the old syntax comes back.
- Recipe modal: the dialog is now the scroll container, so the bottom of long
  recipes is reachable; clicking the dark backdrop closes it; the page behind
  no longer jumps sideways; each recipe opens at its top.
- Page changes no longer animate a slow scroll to the top; anchor links stop
  below the header instead of underneath it.
- [TEST-PLAN.md](TEST-PLAN.md): every kind of test, its tool, cost and when it
  runs.
- Account age rules, on-device food profile, and the feed engine with its
  safety property test and 10,000-dish backtest (sections 12–14).

## Built earlier

- Content fixes: onion soup no longer tagged vegetarian (beef stock); party
  jollof no longer "dairy-free" (butter); soy sauce and oyster sauce now
  declare gluten.
- Ingredients can carry several allergens; dietary tags are checked against
  ingredients by `pnpm validate:content` so those mistakes cannot recur.
- Health & safety notes on recipes (raw poultry/meat/egg, hot chillies,
  alcohol, high salt, whole nuts), each linked to the Health & Allergy notice.
- "Can't find an ingredient?" substitutes on recipes (with their allergens) and
  on the shopping list.
- Video player for YouTube/Vimeo with "Video coming soon" when there is none.
- Draft legal pages at `/legal/terms`, `/legal/health-and-allergens`,
  `/legal/privacy`, linked from the footer and every allergen notice.
- Security: strict slug validation in every repository lookup, cuisine-scoped
  data access, validated shopping-list storage, security headers + CSP.
- Tests: 63 → 120, including an architecture test that fails if imports point
  the wrong way up the tree.
- Tooling: typecheck generates route types first; LF line endings enforced;
  stale `package-lock.json` removed; CI workflow moved to the repository root
  so GitHub actually runs it.
