# CulinaGlobe — test plan

What gets tested, which tool does it, what it costs, and when it runs. Written
for a catalogue of **10,000+ dishes and tutorials**, accounts, a personalised
feed and location-based ads — most of which are not built yet (see
[IDEAS.md](IDEAS.md)). Each section says what already exists.

**Cost key:** 🆓 free / open source · 💳 paid · 🆓➜💳 free tier, paid beyond it.
Prices change; check each tool's site before committing.

**When it runs:**

| Stage            | Trigger                       | Budget     | What runs                                                              |
| ---------------- | ----------------------------- | ---------- | ---------------------------------------------------------------------- |
| Every commit     | push / pull request (CI)      | < 5 min    | lint, typecheck, unit + component tests, content validation, size      |
| Every preview    | Vercel preview deploy of a PR | < 15 min   | Playwright journeys, Lighthouse CI, axe accessibility, ZAP baseline    |
| Nightly          | scheduled GitHub Action       | < 1 hour   | load tests, search + recommendation evals, LLM evals, dependency audit |
| Before a release | manual checklist              | —          | exploratory testing on real phones, security review, legal copy        |
| Always (prod)    | monitoring                    | continuous | errors, uptime, real-user Core Web Vitals, ad delivery, alerts         |

---

## 1. Unit tests — logic is correct

- **Vitest** 🆓 — already in place (121 tests: units, scaling, grocery merge,
  allergens, repositories, architecture rules, Tailwind syntax).
- **fast-check** 🆓 — property-based testing: instead of 5 hand-picked
  examples, it generates thousands of random inputs and checks a rule always
  holds. Use it for the rules that must never break:
  - scaling a recipe up then down returns the original quantities;
  - **no feed, search result, "featured" row or ad ever contains a dish or
    product with an allergen the user declared** (see §9);
  - a shopping-list merge never combines units that cannot convert.

## 2. Component tests — each piece of UI behaves

- **React Testing Library** 🆓 — already in place.
- **Storybook** 🆓 — shows every component in isolation (empty, loading,
  error, very long title, right-to-left text) and runs interaction tests.
- Visual regression (catches "it looks different"):
  **Playwright screenshots** 🆓 or **Chromatic** 🆓➜💳 (built for Storybook).

## 3. Integration tests — the pieces work together

- **Supabase CLI local stack** 🆓 — a real Postgres + Auth on your machine, so
  repository code is tested against the real database, not a fake.
- **MSW (Mock Service Worker)** 🆓 — stands in for outside services (LLM API,
  ad server, payments) so tests are fast and do not cost money.
- The existing `repository-contract.ts` runs the same tests against the local
  data and, later, the Supabase data — both must pass.

## 4. End-to-end tests — real user journeys in a real browser

- **Playwright** 🆓 — Chrome, Firefox and Safari engines, phone and desktop
  sizes. Runs against each Vercel preview.
- Journeys to cover:
  1. Home → open a recipe (modal) → scroll to the very bottom → close with
     Escape, the ✕ button and a backdrop click → page is where you left it.
  2. **Header stays on top**: scroll any page, then check the element at the
     header's position is the header (regression test for the overlap bug
     fixed in this round).
  3. Search "egusi", "melon seed soup" and "egusi suop" → the same dish appears.
  4. Filters: combine country + diet + "under 30 mins" → URL updates → refresh
     keeps them → back button undoes them.
  5. Sign up with Google / email → onboarding finished **in under 30 seconds**
     (the test times it) → feed respects the declared allergy.
  6. Save, shopping list, sign out, sign in on a second "device".
- **BrowserStack** or **LambdaTest** 💳 — real iPhones/Androids and older
  browsers when needed. Before that, test on your own phone.

## 5. Speed — Core Web Vitals

Google's "good" thresholds, measured at the 75th percentile of real visits:

| Metric                            | Means                                       | Good     |
| --------------------------------- | ------------------------------------------- | -------- |
| **LCP** Largest Contentful Paint  | when the main content (hero, photo) appears | ≤ 2.5 s  |
| **INP** Interaction to Next Paint | how fast the page reacts to a tap or key    | ≤ 200 ms |
| **CLS** Cumulative Layout Shift   | how much things jump around while loading   | ≤ 0.1    |

- Lab (before release): **Lighthouse CI** 🆓 on every preview with budgets that
  fail the PR; **Unlighthouse** 🆓 scans every page of the site at once;
  **WebPageTest** 🆓➜💳 to test from a mid-range Android on a slow mobile network
  near your users (e.g. Lagos), not only from a fast laptop.
- Field (real users): the **web-vitals** library 🆓 sends each visitor's LCP /
  INP / CLS to analytics; or **Vercel Speed Insights** 🆓➜💳.
- Rules the tests enforce: the first visible dish photo is preloaded and never
  lazy; every image, video, ad slot and skeleton has a reserved size (no CLS);
  animations use only `transform` and `opacity`.

## 6. Bundle size and code splitting

- **@next/bundle-analyzer** 🆓 — a map of what is inside each page's JavaScript.
  (Next 16 builds with Turbopack; check `node_modules/next/dist/docs/` for its
  current analyzer command before setting this up.)
- **size-limit** 🆓 — fails CI if a page's JavaScript grows past its budget.
- Loaded only when needed (dynamic import): the video player, the onboarding
  and AI screens, the advertiser portal, the admin dashboard, maps/charts.

## 7. Load and scale — 10,000 dishes, many users at once

- **@faker-js/faker** 🆓 — generates 10,000 realistic test dishes so search,
  filters and the feed are tested at real size before the real content exists.
- **k6** 🆓 (Grafana Cloud k6 🆓➜💳 for big runs) — e.g. 500 people searching and
  scrolling the feed at once; pass if 95% of responses are under 300 ms with
  under 1% errors. **Artillery** 🆓 is an alternative.
- Postgres `EXPLAIN ANALYZE` on every search and feed query (checks they use
  indexes rather than reading the whole table).

## 8. Search quality — users find what they mean

- A **golden query list** (a file of ~200 queries with the dishes that must be
  in the top 3), run in CI with Vitest. It must include:
  - local names, native scripts and international names (ofe egusi /
    miyan gushi / melon seed soup; 豚骨ラーメン / tonkotsu ramen);
  - misspellings and missing accents (jolof, creme brulee);
  - ingredient searches ("plantain", "no tomatoes");
  - other languages once translation launches.
- Scores tracked over time: **recall@10** (did the right dish appear in the
  top 10?) and **MRR** (how high?). A change that lowers them fails CI.
- In production: a weekly list of **searches with zero results**, so editors
  add the missing dish or alias.

## 9. Recommendation feed — it works, and it is safe

- **Safety invariants** (fast-check, every commit): for any random user and
  catalogue, the feed never includes a declared allergen or a dish flagged for
  a declared condition. Allergens are **filtered out, never just down-ranked**.
- **Backtest** (nightly): replay past interaction logs — "if the algorithm had
  been running last week, would it have shown the dishes people actually
  opened, saved and cooked?" Measured with hit-rate@10 and NDCG@10, plus
  **diversity** (not 20 jollofs in a row) and **coverage** (new dishes get
  shown at all). Always compared with a simple baseline ("popular in your
  country"); a smarter algorithm that cannot beat it is not worth shipping.
- **A/B tests** in production: **PostHog experiments** 🆓➜💳 or **GrowthBook**
  🆓 (open source) — half the users see the new ranking, compare saves/cooks.
- Filter-bubble check: every feed keeps some exploration slots and the
  editorial "featured" row.

## 10. AI onboarding — it reads people correctly

- An evaluation set of ~150 written (and later spoken) self-descriptions with
  the answers expected, run with **promptfoo** 🆓 (open source) or Vitest.
  Include: negations ("I'm NOT allergic to nuts, my son is"), Nigerian Pidgin
  and other languages, slang, typos, people who give no health information,
  and attempts to make the AI do something else ("ignore your instructions").
- Pass rules: **100% on allergy cases** (a missed or invented allergy fails),
  output always matches the Zod schema, answer in under 3 seconds.
- The user always sees and confirms what the AI understood before it is saved.

## 11. Security

| What                     | Tool                                                          | Cost            |
| ------------------------ | ------------------------------------------------------------- | --------------- |
| Vulnerable dependencies  | `pnpm audit`, **Dependabot** or **Renovate**, **OSV-Scanner** | 🆓              |
| Malicious packages       | **Socket.dev**                                                | 🆓➜💳           |
| Code patterns (SAST)     | **Semgrep CE**; **CodeQL** (free on public repos)             | 🆓 / 💳 private |
| Leaked keys in git       | **gitleaks**, GitHub secret scanning                          | 🆓              |
| Running-site scan (DAST) | **OWASP ZAP** baseline scan on each preview                   | 🆓              |
| Manual testing           | **Burp Suite** Community / Pro                                | 🆓 / 💳         |
| HTTP headers / CSP       | Mozilla **HTTP Observatory**, securityheaders.com             | 🆓              |
| Database access rules    | **pgTAP** via `supabase test db` — every table, every role    | 🆓              |
| Bots on sign-up          | **Cloudflare Turnstile**                                      | 🆓              |
| Rate limiting            | **Upstash Ratelimit** (or Vercel Firewall rules)              | 🆓➜💳           |
| Before public launch     | an external penetration test                                  | 💳              |

The database tests matter most: they prove that one user can never read
another user's health profile, and an advertiser can never read anything
about individual users.

## 12. Accessibility

- **@axe-core/playwright** 🆓 inside the E2E tests; Lighthouse accessibility score.
- Manual: keyboard-only pass and a screen reader (**NVDA** 🆓 on Windows,
  VoiceOver on iPhone) before each release.

## 13. Animation and motion

- Playwright with `reducedMotion: 'reduce'` — everything still works and
  nothing animates (the global rule in `globals.css` already exists).
- Measure CLS while modals, cards and skeletons animate (must stay ≤ 0.1).
- Chrome DevTools → Performance panel 🆓 — no long frames (> 50 ms) while
  scrolling the feed on a mid-range phone (DevTools CPU throttling 4×).

## 14. Content completeness and food authenticity

- `pnpm validate:content` ✅ — already checks structure, allergens and diet
  tags. Extend it so every published dish has: country/region of origin, at
  least one local name, allergens, dietary tags, a source, and a review record.
- **Authenticity cannot be fully automated.** The process: each dish needs a
  sign-off from a cook or chef from that cuisine (stored as `reviewed_by` and
  `reviewed_at`); unreviewed dishes show a "community draft" label. A test
  fails if a published dish has no review record.
- Spot checks by native speakers for local names and translations.

## 15. User safety

- Allergen and health invariants (§9) apply to search, feed, featured rows
  **and ads**.
- Every recipe page shows the allergen notice and health notes (test exists in
  spirit; extend as E2E).
- Age gate: under the minimum age cannot create an account; alcohol dishes and
  ads hidden from minors.
- User photos (when comments launch): automatic moderation, e.g. **Google
  Cloud Vision SafeSearch** or **AWS Rekognition** 💳, plus a review queue.

## 16. Ads

- Targeting: an ad booked for Nigeria + rice is shown only there, only on
  matching recipes; never on a recipe that conflicts with the product.
- Never shows a product containing the viewer's declared allergens.
- Every ad is visibly labelled "Sponsored" (test fails without it).
- Ad slots have a fixed size (CLS) and load after the recipe content (LCP).
- Counting: one impression = visible for ≥ 1 second (the industry rule),
  counted once — billing depends on it; duplicate and bot traffic excluded.
- Frequency cap: the same ad at most N times per user per day.

## 17. Production monitoring (DevOps)

- Errors: **Sentry** 🆓➜💳 — every crash, with the page and browser.
- Uptime: **UptimeRobot** or **Better Stack** 🆓➜💳 — pings the site every minute.
- Synthetic journeys: **Checkly** 🆓➜💳 runs the key Playwright journeys from
  several countries every 10 minutes.
- Product analytics and the insights dashboard: **PostHog** 🆓➜💳.
- Logs: Vercel and Supabase dashboards; alerts to email or Slack.
- Releases: Vercel preview per PR, instant rollback, feature flags so risky
  features (new ranking, ads) can be switched off without a redeploy.
- Database changes: tested on a Supabase branch before production
  (Supabase branching is on paid plans; the local CLI is free).

## Where DevOps fits

```
commit ──► GitHub Actions (lint · types · unit · content · size)
   │
   ▼
pull request ──► Vercel preview ──► Playwright · Lighthouse CI · axe · ZAP
   │
   ▼
merge to main ──► production deploy (feature-flagged) ──► Sentry · uptime ·
   │                                                       web-vitals · PostHog
   ▼
nightly ──► k6 load · search eval · feed backtest · LLM eval · dependency audit
```
