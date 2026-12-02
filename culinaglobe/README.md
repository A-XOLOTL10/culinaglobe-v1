# CulinaGlobe

Find and cook the famous dishes of the world. Structured recipes that scale to
your table and turn into one shopping list.

Next.js 16 · React 19 · TypeScript 5.9 (strict) · Tailwind v4

---

## Run it

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

## Verify it

Run these in order — it is the same order CI runs them, cheapest first.

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm validate:content   # the recipe-data gate
pnpm test               # 120 unit tests, incl. an architecture test
pnpm build
```

`pnpm validate:content` is the one worth knowing about. It checks referential
integrity across the seed data and then runs the real scaler over every recipe
at every serving count it claims to support. If it reports an error, a recipe is
genuinely broken; it exits non-zero and CI stops. It also checks every dietary
tag against the ingredients — a "vegetarian" recipe with beef stock fails.

CI lives at the repository root (`../.github/workflows/ci.yml`), because GitHub
only reads workflows there, and runs every step inside `culinaglobe/`.

---

## Where things are

```
src/
  app/          routes only
  features/     vertical slices — catalog, kitchen, shell
  components/   ui/ primitives, patterns/ compositions
  lib/          pure domain logic — no React
  content/      the recipe data, as typed seed files
```

`lib/` never imports from `features/` or `app/`. That is why its tests need no
DOM, router or mocks — and why the V2 database swap touches one file. This is
enforced, not hoped for: `src/__tests__/architecture.test.ts` fails if an import
points the wrong way up the tree.

Each cuisine is a hub that sees only its own recipes (`lib/data/scoped.ts`);
asking the Italian hub for a Nigerian recipe is a 404. Every slug from a URL is
checked against one strict pattern (`lib/security/slug.ts`) before any lookup.

## The four rules

1. **Expected failure is a `Result`, not an exception.** Exceptions mean a
   programmer made a mistake. A missing recipe is not a mistake.
2. **Never guess a number.** `convert()` fails with `MISSING_DENSITY` rather
   than assuming water. A confidently wrong quantity is worse than a refusal.
3. **Derive, don't store.** Allergens are computed from ingredients on every
   render, so the "Contains:" line cannot drift from the list below it.
4. **State lives in the URL.** Filters are links. Every view is shareable,
   back-button-correct and server-rendered.

## Supabase foundation

The app still reads its V1 TypeScript seed data. A first Supabase schema
foundation is in `supabase/migrations/`; it models a shared global catalog,
country-level ingredient availability, reviewed alternatives, media rights,
translations, chefs, restaurants, and moderated comments/ratings.

The migration has not been applied to a Supabase project, and the Next.js app is
not connected to Supabase yet. Do not put a service-role key in browser code.
Every exposed table has row-level security; Supabase Storage buckets need their
own object policies before uploads are enabled.

After initializing the Supabase CLI project and linking a Supabase project,
apply migrations with the Supabase CLI and run database tests with
`supabase test db`. The starter pgTAP
checks are in `supabase/tests/platform_foundation.test.sql`. Run the repository
contract against any future Supabase adapter as well as the database policy
tests; schema success alone does not prove the app behavior.

The global terms/privacy/safety file in `docs/policies/` is a draft for review,
not legal advice or a publishable waiver. The food-data sourcing approach is in
`docs/data/FOOD-DATA-SOURCES.md`.

The on-site legal pages (`/legal/terms`, `/legal/health-and-allergens`,
`/legal/privacy`) render from `src/content/legal.ts`. They are drafts marked
"under legal review" and contain placeholders for the legal entity and
governing law.

---

Ideas waiting for a decision — food-data APIs, translation, chefs and comments,
per-cuisine apps — are a checklist in [`docs/IDEAS.md`](docs/IDEAS.md).
