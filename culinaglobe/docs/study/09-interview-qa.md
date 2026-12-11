# 09. Interview questions and answers

Answer in your own words. The aim is to understand each answer well enough to explain
it on a whiteboard and to say which file it lives in.

## System design

**Q: Walk me through the architecture.**
A Next.js 16 app on Vercel. Recipe and cuisine pages are pre-rendered and rebuilt at
most hourly, so most traffic is static from the CDN. Supabase provides auth and
Postgres. The browser keeps a working copy of the user's kitchen in localStorage and
syncs it to Supabase when signed in; health data stays in IndexedDB on the device.
Writes go through Server Actions, one route handler for activity, or directly to
Supabase under Row Level Security.

**Q: Why static generation instead of server-rendering every page?**
Recipes change rarely and are read constantly. Static pages are the fastest, cheapest
and best for search engines. Incremental regeneration (`revalidate = 3600`) plus
`revalidatePath` after a video approval keeps them fresh without a rebuild.

**Q: How would this scale to 10,000 recipes and a million users?**
Move the catalogue from TypeScript files to the planned Supabase schema behind the
same repository interface (pages don't change). Search moves to Postgres full-text or
a search service. Rate limiting moves from in-memory to a shared store (Redis/Upstash)
or Vercel's firewall. Static pages already scale through the CDN. Activity writes would
be batched or queued.

**Q: Why keep the health profile only on the device?**
Allergies and diets are special-category health data under GDPR Article 9 and Nigeria's
NDPA. Not storing it on the server removes the legal duties and the breach risk. The
cost is no cross-device sync, and the safety filter has to run in the browser.

**Q: What's the hardest bug you fixed?**
The soft 404. Missing recipes returned HTTP 200 with a "not found" page. A root
`loading.tsx` starts streaming before `notFound()` runs, and once streaming starts the
status is locked to 200. The fix was per-route loading files, `dynamicParams = false`,
and a cuisine layout that calls `notFound()` before anything streams.

## Data and algorithms

**Q: How does recipe scaling avoid nonsense?**
Each ingredient has a scaling policy: linear, fixed or non-linear-with-warning. Counts
that become fractional get a warning. Time is never scaled. The function returns raw
numbers and a separate formatter rounds to measurable amounts and picks units.

**Q: Why does unit conversion return a Result instead of a number?**
Converting cups of flour to grams needs that ingredient's density. If it is missing,
guessing (e.g. with water's density) gives a confident wrong answer. Returning an error
forces the caller to show the original unit instead.

**Q: Explain the feed ranking.**
Safety filter first (removes conflicts with allergies and diet). Then a score: 3 × taste

- 1.5 if a loved cuisine + popularity in your country + freshness − penalties for
  difficulty, spice and repeated ignoring. Taste is a weighted count of your interactions
  with exponential decay (half-life 14 days), squashed by tanh. Shelves fill greedily with
  a per-cuisine cap for variety, and a deterministic tie-break so results are reproducible.

**Q: Why not machine learning?**
With few users there is no data to train on. Weighted counts work from the first click,
are explainable ("because you saved suya"), and are testable with a backtest. The
scoring function is isolated, so a model can replace it later.

**Q: How do you merge a device's shopping list with the account's?**
Saved recipes: set union, nothing lost. Shopping list: the newer whole list wins, and an
empty side always loses. Adding them would double quantities when the same list had
been synced before.

**Q: Describe your rate limiter and its weaknesses.**
Fixed-window counter in a `Map` keyed by IP or email, capped at 10,000 keys with a
sweep of expired windows. It is O(1) per request. Weaknesses: it allows bursts of up to
2× at window edges, and it is per server instance. It is one layer; Supabase,
Turnstile and Vercel provide global limits.

**Q: How do you stop people faking time on site?**
The browser reports seconds, but the Postgres function credits at most the real time
since the previous beat plus 10 seconds, capped at 300 per beat and 24 hours per visit.
Event timestamps are clamped to the last 10 minutes. The session row is locked with
`FOR UPDATE` so concurrent beats cannot double-count.

## Security

**Q: How is access control enforced?**
In the database. Every table has Row Level Security; kitchen tables allow only
`user_id = auth.uid()`. Column grants stop users editing fields like
`age_confirmed_at`. Function `execute` is revoked from public roles and GraphQL is
off. The server re-checks identity in every Server Action, and staff pages check a
server-side allow-list on every request.

**Q: `getSession()` vs `getClaims()`?**
`getSession()` decodes the cookie without verifying it, and the user controls the cookie.
`getClaims()` verifies the JWT signature against Supabase's keys. On the server,
identity always comes from `getClaims()`.

**Q: What is PKCE and why does it matter?**
The browser creates a secret verifier and sends only its hash when starting OAuth. The
code that comes back can be exchanged only together with the verifier, which never left
that browser. A stolen redirect URL is useless.

**Q: What does the nonce do in Google One Tap?**
We send Google the SHA-256 of a random nonce; Google puts it in the ID token. We give
Supabase the raw nonce; it hashes it and compares. A token captured from another site
has a different nonce and is refused (replay protection).

**Q: What is an open redirect and how did you prevent it?**
`/sign-in?next=https://evil.com` would send a just-signed-in user to a phishing page.
`safeNextPath` accepts only same-site paths: it rejects `//`, `/\`, absolute URLs and
control characters.

**Q: Your CSP has 'unsafe-inline'. Why?**
Next.js needs inline scripts for hydration. The alternative, nonces, forces every page to
render per request and loses static generation. The trade-off is documented; the CSP
still restricts script sources to self, Google sign-in and Turnstile, and blocks objects,
framing and foreign form targets.

**Q: How do you keep secrets out of the browser?**
Only `NEXT_PUBLIC_` variables reach the bundle, and no secret has that prefix. The
module holding the secret key imports `server-only`, so the build fails if a client
component imports it. The repository is public, so I checked the git history for secrets.

**Q: Is the "installed app requires sign-in" rule a security control?**
No. It runs in the browser, so anyone can bypass it, and recipe pages are public
anyway. It exists so we know who uses the app. Private data is protected by RLS on the
server.

**Q: What would you fix first before launch?**
Upgrade Next.js (three critical advisories in 16.3.3), add the database tests to CI,
turn off public API docs, enable Turnstile and custom SMTP, and add error monitoring.

## Process

**Q: How did you test it?**
309 unit and component tests, 84 database security checks on a real Postgres engine
(PGlite), an architecture test enforcing layer rules, property-based tests on the feed,
content validation in CI, and production-build checks with curl.

**Q: How did you use AI?**
See [10-built-with-ai.md](10-built-with-ai.md). Short version: I directed the product,
approved every feature from a checklist, ran the dashboards and tests, and reviewed the
results. An AI coding assistant wrote most of the code under rules I set (security
constraints, folder rules, documentation in the same change). I can explain every part,
which is what these documents are for.
