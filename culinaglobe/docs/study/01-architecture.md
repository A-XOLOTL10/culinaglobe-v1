# 01. Architecture

## 1. The system at a glance

```
                         ┌──────────────────────────── BROWSER ────────────────────────────┐
                         │ React pages (Server-rendered HTML + client components)          │
                         │ localStorage ── guestStore: saved recipes, shopping list         │
                         │ IndexedDB ───── food profile, taste events, resume points, snoozes│
                         │ Service worker ─ page / asset / image caches (production only)   │
                         └───────┬──────────────────────────────┬──────────────────────────┘
                                 │ HTTPS                        │ HTTPS (supabase-js, as the user)
                                 ▼                              ▼
┌──────────────────────── VERCEL (Next.js 16) ─────────────┐  ┌────────── SUPABASE ──────────┐
│ src/proxy.ts      runs before every page: refresh session │  │ Auth: Google, Apple, email   │
│ Static pages      recipes, cuisines (rebuilt hourly)      │──│ Postgres + Row Level Security│
│ Dynamic pages     search, account, admin                  │  │ admin schema (reports)       │
│ Server Actions    sign-in code, age check, delete account │  └──────────────────────────────┘
│ Route handlers    /api/activity, /auth/callback, /auth/confirm, /api/openapi.json         │
└───────────────────────────────────────────────────────────┘
        Browser also loads: Google sign-in script, Cloudflare Turnstile,
        YouTube (youtube-nocookie.com) and Vimeo players in iframes.

Developer machine only (never at runtime): scripts/ call YouTube Data API,
TheMealDB, and sharp to prepare images and video candidates.
```

Three places hold state, each for a reason:

| Place               | Holds                                                 | Why there                                                                              |
| ------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------- |
| The device          | Kitchen working copy, health profile, reading history | Instant and offline. Health data on the device keeps the app outside health-data law.  |
| Supabase            | Accounts, synced kitchen, activity, approved videos   | Needs to survive across devices, or be seen by staff.                                  |
| The code repository | The recipe catalogue (`src/content/`)                 | Small, edited by the developer, reviewed in git, type-checked, served as static pages. |

## 2. Layers and the rules between them

```
src/
  app/         Routes only: pages, layouts, route handlers. Thin.
  features/    One folder per feature: its components, hooks, server code.
  components/  Reusable UI: ui/ (buttons, sheets) and patterns/ (DishImage, GridSkeleton).
  lib/         Pure domain logic: no React, no Next.js, no seed data.
  content/     The catalogue and legal text, as typed TypeScript data.
  config/      Site-wide constants.
scripts/       Developer tools run with tsx (images, videos, TheMealDB, validation).
supabase/      SQL migrations and database tests.
public/        Static files: service worker, icons, dish images.
```

Allowed imports point **down** only:

```
app  →  features  →  components  →  lib
                 ↘      content    ↗   (content may import only types from lib)
```

These rules are enforced by a test, not a promise:
[src/\_\_tests\_\_/architecture.test.ts](../../src/__tests__/architecture.test.ts) reads every
import in every file and fails the build if:

- `lib/` imports React, Next.js, `app`, `features`, `components`, `content` or `config`;
- `components/` imports `features` or `app`;
- `features/` imports `app`;
- any file other than `lib/data/guest/guestStore.ts` touches `localStorage`;
- any file other than the local repositories module reads the seed dataset.

**Why this matters.** `lib/` is plain TypeScript functions over plain data. It can be
tested without a browser, reused in scripts, and moved to another framework. All
the hard logic (scaling, allergens, the feed, rate limiting) lives there, which is
why most tests are fast unit tests.

## 3. Patterns used

### Repository pattern (ADR-002)

[lib/data/repositories.ts](../../src/lib/data/repositories.ts) defines interfaces
(`RecipeRepository`, `CuisineRepository`, `SearchRepository`…). Today one adapter
implements them from the seed files ([lib/data/local/repositories.ts](../../src/lib/data/local/repositories.ts)).
A Supabase adapter can replace it later without touching any page.

A shared contract test, [repository-contract.ts](../../src/lib/data/__tests__/repository-contract.ts),
runs the same assertions against any adapter, so a future adapter must behave identically.

### Result instead of exceptions (ADR-014)

[lib/result.ts](../../src/lib/result.ts): `Result<T, E> = { ok: true, value } | { ok: false, error }`.

- **Expected** failures (not found, invalid input, conversion impossible) are values in
  the return type. TypeScript forces the caller to handle them.
- **Unexpected** failures (a bug, broken seed data) throw. Broken seed data throws at
  module load, so the app refuses to start rather than serve wrong recipes.

[lib/errors.ts](../../src/lib/errors.ts) is the error taxonomy (`NOT_FOUND`,
`VALIDATION_FAILED`, `RATE_LIMITED`…), each mapped to an HTTP status.
`NOT_FOUND` also covers "exists but you may not see it": answering "forbidden" would
confirm the thing exists.

### Scoped repositories

[lib/data/scoped.ts](../../src/lib/data/scoped.ts): a cuisine hub (e.g. Nigerian) gets
repositories that only see its own recipes. The scope's slug always overrides the
caller's query, so it cannot be widened. This prepares for one sub-domain per cuisine.

### Validate at every boundary (zod)

Anything that crosses a trust boundary is parsed with a zod schema, then used as a
typed value: request bodies, Server Action inputs, localStorage, IndexedDB, YouTube
and Supabase responses. Device storage counts as untrusted input, because a user
or a browser extension can edit it.

### External store + `useSyncExternalStore`

Browser-only state (localStorage, display mode, install prompt) is exposed as a tiny
store with `subscribe` and `getSnapshot`, read through React's `useSyncExternalStore`
with a server snapshot. This avoids hydration mismatches: the server renders the
"unknown" state and the client switches without a flash or warning. Examples:
[guestStore.ts](../../src/lib/data/guest/guestStore.ts), [installStore.ts](../../src/features/pwa/installStore.ts).

## 4. Rendering strategy

| Route                                          | Mode                                 | How                                                                  | Why                                                                  |
| ---------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `/recipes/[slug]`, `/cuisines/[slug]`, culture | Static, rebuilt at most hourly (ISR) | `generateStaticParams`, `revalidate = 3600`, `dynamicParams = false` | Read-mostly content: fastest, cheapest, best for search engines      |
| `/` (home), `/recipes`, `/saved`               | Static, rebuilt at most hourly       | `revalidate = 3600`; personal parts filled in by client components   | The shell is the same for everyone; the feed is built in the browser |
| `/privacy`, `/terms`, `/health-and-allergens`  | Static                               | `generateStaticParams`                                               | Never changes between deploys                                        |
| `/sign-in`, `/welcome`                         | Dynamic                              | `headers()` reads the user agent / IP country                        | Picks Google/Apple buttons per device; age check uses the IP country |
| `/search`                                      | Dynamic                              | reads `searchParams` (via `nuqs`)                                    | Depends on the query                                                 |
| `/account`, `/welcome`, `/admin`               | Dynamic, signed-in only              | proxy redirects signed-out visitors                                  | Personal                                                             |
| `/admin/videos`                                | Dynamic                              | `await connection()` forces request-time render                      | Without it the build baked the "not admin" 404 in permanently        |
| Recipe modal                                   | Intercepting + parallel route        | `@modal/(.)recipes/[slug]`                                           | Opens a recipe over the list; a full page on refresh                 |

**Real 404s.** `dynamicParams = false` makes unknown slugs a true 404 instead of an
attempted render. `loading.tsx` was moved out of the root: a root loading boundary
starts streaming before `notFound()` runs, which locks the status at 200 (a "soft
404" that search engines dislike). Now loading skeletons live per route.

**Approved videos stay static.** The recipe page reads approved videos with the
public key and no cookies, so it can still be pre-rendered. When staff approve a
video, the Server Action calls `revalidatePath('/recipes/<slug>')` to rebuild that page at once.

## 5. Key decisions and their trade-offs

| Decision                                            | Why                                                                             | Cost accepted                                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Catalogue as TypeScript files, not a database       | Type-checked, reviewed in git, free to serve statically, no DB needed to browse | Adding a recipe needs a deploy; the Supabase adapter is planned     |
| Health profile only on the device                   | Avoids GDPR Art. 9 / NDPA sensitive-data duties and breach risk                 | Not synced between devices; the safety filter runs in the browser   |
| Device copy is the working copy, synced to account  | Instant and offline; sync failures never block the user                         | Merge logic needed at sign-in                                       |
| Activity written only by the server with secret key | Browsers cannot forge or inflate activity                                       | One server hop per heartbeat                                        |
| CSP without nonces                                  | Nonces force every page dynamic, losing static generation                       | Needs `'unsafe-inline'` scripts; mitigated by a strict source list  |
| In-memory rate limiter                              | Zero dependencies and cost                                                      | Per server instance, not global (Supabase/Vercel limits are global) |
| Videos found by script, approved by a human         | YouTube quota is small; nothing unreviewed goes live                            | Manual review step                                                  |
| Images in `public/`, served by Vercel's CDN         | Free, cached, optimised by next/image                                           | Adding an image needs a deploy                                      |
| Free tiers only (Vercel, Supabase, Turnstile)       | A one-person project with no budget                                             | Some protections are "slow down" rather than "stop"                 |
