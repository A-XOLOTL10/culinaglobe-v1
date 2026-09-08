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
pnpm test               # 63 unit tests
pnpm build
```

`pnpm validate:content` is the one worth knowing about. It checks referential
integrity across the seed data and then runs the real scaler over every recipe
at every serving count it claims to support. If it reports an error, a recipe is
genuinely broken; it exits non-zero and CI stops.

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
DOM, router or mocks — and why the V2 database swap touches one file.

## The four rules

1. **Expected failure is a `Result`, not an exception.** Exceptions mean a
   programmer made a mistake. A missing recipe is not a mistake.
2. **Never guess a number.** `convert()` fails with `MISSING_DENSITY` rather
   than assuming water. A confidently wrong quantity is worse than a refusal.
3. **Derive, don't store.** Allergens are computed from ingredients on every
   render, so the "Contains:" line cannot drift from the list below it.
4. **State lives in the URL.** Filters are links. Every view is shareable,
   back-button-correct and server-rendered.

## Swapping in a database (V2)

Implement the five interfaces in `src/lib/data/repositories.ts`, run
`src/lib/data/__tests__/repository-contract.ts` against the new adapter, then
set `DATA_SOURCE=supabase`. Nothing in `app/`, `features/` or `components/`
changes.

The contract suite is the gate. Passing types is not the same as passing
behaviour.

---

Full implementation notes, including every decision that changed during the
build, are in the project doc `culinaglobe-v1-implementation.md`.
