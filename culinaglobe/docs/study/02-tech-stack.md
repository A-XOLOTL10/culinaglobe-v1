# 02. Tech stack: what, where, why

Versions are from `package.json` on 2026-12-10.

## Runtime (shipped to users)

| Tool                                               | Where                                       | Why this one                                                                                                          |
| -------------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **Next.js 16.3** (App Router)                      | everything in `src/app`                     | Static pages, server code and API routes in one project. React Server Components send less JavaScript.                |
| **React 19.2**                                     | all UI                                      | Server Components, `useSyncExternalStore`, `useActionState`-style forms.                                              |
| **TypeScript 5** (strict)                          | all code                                    | Catches wrong shapes at build time. Types are the contract between layers.                                            |
| **Tailwind CSS 4**                                 | styling, `globals.css` design tokens        | Utility classes plus CSS variables for themes (each kitchen has its own colour).                                      |
| **@supabase/supabase-js 2.120**                    | database and auth calls                     | Postgres with Row Level Security, plus hosted auth (Google, Apple, email code).                                       |
| **@supabase/ssr 0.12**                             | `proxy.ts`, `supabaseServer.ts`             | Stores the Supabase session in cookies so server-rendered pages know who is signed in.                                |
| **zod 4**                                          | every trust boundary; OpenAPI generation    | One schema gives runtime validation, a TypeScript type, and API documentation.                                        |
| **idb-keyval**                                     | food profile, taste events, resume, snoozes | Tiny promise wrapper over IndexedDB. IndexedDB holds more than localStorage and stores binary (the gzip resume blob). |
| **nuqs**                                           | search and filter state                     | Keeps filters in the URL with types, so results can be shared and the back button works.                              |
| **sonner**                                         | toasts (`features/notify`)                  | Accessible notifications with undo actions.                                                                           |
| **ua-parser-js**                                   | `lib/device/detect.ts`                      | Device, OS and browser from the user agent: picks sign-in buttons and labels activity reports.                        |
| **lucide-react**                                   | icons                                       | Tree-shaken SVG icons.                                                                                                |
| **class-variance-authority, clsx, tailwind-merge** | `components/ui`                             | Component variants without conflicting class names.                                                                   |
| **swagger-ui-react**                               | `/api-docs`                                 | Interactive API documentation from the generated OpenAPI document (development only).                                 |
| **server-only**                                    | `supabaseServer.ts`, admin code, video data | Fails the build if a file holding secrets is ever imported into browser code.                                         |
| **@fontsource** fonts                              | `layout.tsx`                                | Self-hosted fonts: no request to Google Fonts, which helps privacy and the CSP (`font-src 'self'`).                   |

## Services

| Service                        | Used for                                                        | Why                                                                                      |
| ------------------------------ | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **Vercel**                     | Hosting, CDN, image optimisation, IP country header             | Made by the Next.js team; zero-config ISR; free tier.                                    |
| **Supabase**                   | Auth, Postgres, RLS                                             | Real SQL with row-level rules; auth built in; free tier.                                 |
| **Google Identity Services**   | "Continue with Google" and One Tap (FedCM)                      | Most users already have a Google account.                                                |
| **Sign in with Apple**         | Apple button on Apple devices                                   | Required in practice for iPhone users; hides the email if they choose.                   |
| **Cloudflare Turnstile**       | Bot check before sending sign-in codes (optional)               | Free, usually invisible; Supabase checks the token server-side.                          |
| **YouTube (nocookie) / Vimeo** | Tutorial videos in iframes                                      | No hosting cost. nocookie sets no tracking cookies until play.                           |
| **YouTube Data API v3**        | `scripts/videos.ts` finds candidate videos (developer only)     | Search costs 100 units of a 10,000/day quota, so it runs as a script, never per visitor. |
| **TheMealDB**                  | `scripts/mealdb.ts`: photos and video links for matching dishes | Free dataset; credited as its terms require.                                             |

## Development tools

| Tool                                   | Where                            | Why                                                                                       |
| -------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------- |
| **Vitest 4** + Testing Library + jsdom | `src/**/__tests__`               | Fast unit and component tests, same config style as Vite.                                 |
| **fast-check**                         | property tests in `lib/feed`     | Generates hundreds of random inputs to find edge cases a hand-written test misses.        |
| **fake-indexeddb**                     | tests                            | IndexedDB in Node for testing device storage.                                             |
| **PGlite**                             | `supabase/tests/*.pglite.mjs`    | Real Postgres compiled to WebAssembly, in-process. Tests RLS and grants without Docker.   |
| **sharp**                              | `scripts/images.ts`              | Crops images to 1600×1200 and converts to WebP.                                           |
| **tsx**                                | `scripts/`                       | Runs TypeScript scripts directly, reusing `lib/` code.                                    |
| **ESLint 9** (next config) + Prettier  | `pnpm lint`, `pnpm format:check` | Consistent code; React hooks and Next rules.                                              |
| **GitHub Actions**                     | `.github/workflows/ci.yml`       | Type check, lint, tests and build on every push. (Adding `test:db` there is still to do.) |
| **pnpm** (via corepack)                | package manager                  | Strict, fast installs; a lockfile pins exact versions.                                    |

## What was deliberately not used

| Not used                          | Instead                                        | Reason                                                             |
| --------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------ |
| An ORM (Prisma, Drizzle)          | supabase-js + SQL migrations                   | RLS policies and grants are SQL anyway; one less layer.            |
| A state library (Redux, Zustand)  | small external stores + React context          | Little global state; `useSyncExternalStore` is built in.           |
| A PWA library (next-pwa, Workbox) | a hand-written 123-line `public/sw.js`         | Full control over what is never cached (personal pages).           |
| An analytics SDK                  | own `/api/activity` endpoint                   | No third-party trackers, consent fully under our control.          |
| YouTube iframe API script         | `postMessage` protocol (`lib/media/player.ts`) | No extra outside script, so the CSP stays strict.                  |
| Redis for rate limiting           | in-memory limiter                              | Free; good enough as one layer among several.                      |
| Machine learning for the feed     | weighted counts with time decay                | Works from the first click, explainable, testable with a backtest. |
