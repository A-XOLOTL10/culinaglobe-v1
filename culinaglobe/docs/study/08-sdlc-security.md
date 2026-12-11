# 08. Software development life cycle and security

For each phase: **what a security reviewer checks**, then **what CulinaGlobe does and
how**, then **open gaps**. The gaps matter: being able to say what is not done yet,
and why, is part of a security mindset.

---

## Phase 1 — Requirements and planning

**A reviewer checks:** what data is collected and why; which laws apply; what must
never happen (abuse cases); whether privacy is designed in or added later.

**What this project does:**

| Decision                                                                                 | How it is implemented                                                                                                            |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Data minimisation:** collect only what a feature needs                                 | No passwords, no date of birth stored, no IP stored, no health data on the server (`lib/profile/foodProfile.ts` header)          |
| Health data stays on the device                                                          | Food profile in IndexedDB only; the feed's safety filter runs in the browser. A database test proves there are no health columns |
| Children: no parental-consent system to get wrong                                        | Age check uses the strictest of chosen and IP country (`lib/compliance/accountAge.ts`); under-age accounts are deleted at once   |
| Consent before tracking                                                                  | `cg_consent` cookie; `/api/activity` drops data without `all`; Google One Tap waits for consent (except on `/sign-in`)           |
| Laws considered: GDPR / UK GDPR, Nigeria NDPA, Google API Limited Use, YouTube API terms | Privacy notice in `src/content/legal.ts`, updated in the same change as each feature                                             |
| Abuse cases listed up front                                                              | Fake activity, inflated time, sign-in email spam, code guessing, reading others' data, open redirects, malicious embeds          |

**Gap:** legal entity name and address placeholders in the privacy notice still need filling.

## Phase 2 — Design (architecture and threat model)

**A reviewer checks:** trust boundaries; where authentication and authorisation happen;
least privilege; defence in depth; how secrets are handled.

**Trust boundaries in this system:**

```
[Browser: untrusted] ──► [Vercel server: trusted, holds secret key] ──► [Supabase: enforces RLS]
        │                                                                     ▲
        └──────────── publishable key + user JWT, directly ───────────────────┘
```

Everything that comes from the browser is untrusted: request bodies, cookies the page
can edit, localStorage, IndexedDB, URL parameters, even the `Origin` header for
non-browser clients.

**STRIDE applied:**

| Threat                     | Example here                                      | Control                                                                                |
| -------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **S**poofing               | Pretend to be another user in a heartbeat         | User id only from the verified JWT (`getClaims`), never from the body                  |
| **T**ampering              | Inflate time on site; edit localStorage           | SQL clamps time to real elapsed seconds; zod re-validates device storage on every read |
| **R**epudiation            | "I never approved that video"                     | `reviewed_at` stamped by a trigger; review actions only by named staff emails          |
| **I**nformation disclosure | Read others' kitchens; learn an admin page exists | RLS `user_id = auth.uid()`; non-admins get 404; `NOT_FOUND` for "exists but not yours" |
| **D**enial of service      | Flood sign-in emails or the activity table        | Rate limits, body size cap, 50-event cap, Turnstile, Supabase limits                   |
| **E**levation of privilege | Mark own age check passed; call DB functions      | Column grants; `execute` revoked on all functions; secret key server-only              |

**Design principles used:**

- **Least privilege:** three keys with three powers (publishable, user JWT, secret). The
  secret key is used for five operations only (see [06](06-auth-sessions.md) §8).
- **Defence in depth:** e.g. an invalid event type is stopped by zod in the route **and**
  by a `check` constraint in Postgres.
- **Secure by default:** the hardening migration sets default privileges so **future**
  tables and functions start private.
- **Fail closed:** unknown admin → 404; missing session → treated as signed out; unreadable storage → empty state.
- **Don't reveal existence:** `NOT_FOUND` instead of `FORBIDDEN`.

## Phase 3 — Implementation (secure coding)

**A reviewer checks:** OWASP Top 10, input validation, output encoding, authentication
code, secrets in code, dependency choice.

**OWASP Top 10 mapping:**

| OWASP risk                           | Where it could happen                       | What the code does                                                                                                                                                                      |
| ------------------------------------ | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A01 Broken access control            | Supabase tables, admin page, Server Actions | RLS on every table; column grants; `requireAdmin()` on every page load **and** every action; proxy guards `/account`, `/welcome`, `/admin`                                              |
| A02 Cryptographic failures           | Tokens, transport                           | HTTPS + HSTS (2 years); tokens signed and verified by Supabase; SHA-256 nonce for One Tap; no custom crypto                                                                             |
| A03 Injection (SQL, XSS)             | Queries, recipe text, JSON-LD, embeds       | supabase-js builds parameterised queries; `set search_path = ''` in every `security definer` function; React escapes output; JSON-LD escapes `<`; embed URLs rebuilt from validated ids |
| A04 Insecure design                  | Trusting client time or ids                 | Server-side clamping; identity from JWT; derived allergens instead of hand-typed                                                                                                        |
| A05 Security misconfiguration        | Headers, GraphQL, public functions          | CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `poweredByHeader: false`; GraphQL dropped; function `execute` revoked                                 |
| A06 Vulnerable components            | npm packages                                | Lockfile pins versions; `pnpm audit` run. **Gap below.**                                                                                                                                |
| A07 Identification and auth failures | Sign-in                                     | No passwords; OTP rate-limited per IP and per email; PKCE; nonce; Turnstile; `prompt=select_account`; global sign-out on deletion                                                       |
| A08 Software and data integrity      | Seed data, service worker, scripts          | Content validated in CI; `sw.js` never cached; CSP limits script sources to self + Google + Cloudflare                                                                                  |
| A09 Logging and monitoring failures  | Server errors                               | Errors logged with codes, no personal data; Vercel logs. **Gap below.**                                                                                                                 |
| A10 Server-side request forgery      | Server fetching URLs                        | The server never fetches user-supplied URLs; YouTube and TheMealDB are only called by developer scripts                                                                                 |

**Specific techniques worth naming in an interview:**

1. **Open-redirect guard** — `safeNextPath` (`lib/auth/redirect.ts`).
2. **Origin check** — `/api/activity` requires a same-host `Origin`; Server Actions get it from Next.js.
3. **`server-only` import** — the build fails if secret-holding code reaches the browser.
4. **`security definer` + empty `search_path`** — stops a function running with raised rights from being tricked into using an attacker's object with the same name.
5. **httpOnly cookies** for tracking ids — page scripts cannot read them.
6. **Input caps everywhere** — body 16 KB, 50 events, 500 items, `pg_column_size` limits, string lengths.
7. **Path traversal** — image filenames with `/` or `\` are rejected; slugs must match a strict regex.
8. **postMessage origin check** — video progress messages accepted only from the player's exact origin.
9. **Iframe allow-list** — CSP `frame-src` lists only YouTube nocookie, Vimeo, Google and Turnstile; `frame-ancestors 'none'` stops clickjacking.
10. **Secrets** — `.env.local` is git-ignored; only `.env.example` (names, no values) is committed; no secret has a `NEXT_PUBLIC_` prefix. Checked across all git history.

**Gaps:** CSP allows `'unsafe-inline'` scripts (a nonce would make every page dynamic;
trade-off documented in `next.config.ts`). The Supabase auth cookie is readable by
JavaScript (needed by the browser client), so XSS prevention is critical.

## Phase 4 — Testing and verification

**A reviewer checks:** are security rules tested, not just features? Negative tests
(what must fail)? Tests on the real database engine?

**What this project does:**

| Test kind                    | Tool                    | Security examples                                                                                                                                                                     |
| ---------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Database security tests (84) | PGlite (real Postgres)  | As user A, read B's rows → nothing; pass own age check → denied; inflate time → clamped; hijack a session → error; call `record_activity` as anon → denied; read admin views → denied |
| Unit tests (309)             | Vitest                  | Open-redirect cases, rate limiter windows and memory cap, zod rejecting tampered storage, heartbeat validation                                                                        |
| Architecture test            | Vitest                  | Only `guestStore` touches localStorage; layer import rules                                                                                                                            |
| Property tests               | fast-check              | No unsafe dish ever reaches the feed, for random profiles and catalogues                                                                                                              |
| Content validation           | `pnpm validate:content` | Dietary labels match ingredients; no dangling references                                                                                                                              |
| Live checks                  | curl with public key    | Profiles → `42501` (permission denied); `record_activity` → not found; GraphQL disabled                                                                                               |
| Production build check       | `next start` + curl     | Missing pages return real 404s; `/admin` redirects when signed out                                                                                                                    |

**Gaps:** `test:db` is not yet in CI; no automated end-to-end browser tests; no DAST
scan (e.g. OWASP ZAP) yet.

## Phase 5 — Deployment and release

**A reviewer checks:** secrets management, environment separation, CI gates, HTTPS,
headers, what is public in production.

**What this project does:**

- CI on every push: format, lint, type check, content validation, tests, production build.
- Secrets live in Vercel environment variables and `.env.local`, never in the repo
  (the repository is public, so this was verified across the whole git history).
- Database changes are **migrations in git**, run in order, each safe to run twice; each
  has its own PGlite test.
- Security headers on every response (see `next.config.ts`).
- Swagger UI hidden in production unless `API_DOCS=on`.
- Admin access is an environment variable (`ADMIN_EMAILS`), not a database flag a bug could flip.

**Gaps to close before real users:**

1. **Upgrade Next.js** from 16.3.3 to ≥ 16.4.6: `pnpm audit` reports 3 critical advisories (remote code execution in image optimisation, `use cache` and `next/og`). Also zod ≥ 4.6.6, sharp ≥ 0.35.5.
2. Set `API_DOCS=off` in Vercel (it appears to be on).
3. Turn on Turnstile (keys) and Supabase CAPTCHA protection.
4. Custom SMTP (Resend): Supabase's built-in email is heavily rate-limited.
5. Merge the branch to `main` so production gets the latest fixes.

## Phase 6 — Operations and maintenance

**A reviewer checks:** monitoring, incident response, patching cadence, data retention,
key rotation, backups.

**What this project does:**

- Retention: `prune_activity()` (180 days events, 400 days anonymous visits), run by Supabase Cron.
- YouTube data refreshed every 25 days (`pnpm videos:refresh`) to respect the 30-day caching limit.
- Apple client secret must be regenerated every 6 months (calendar reminder in STATUS.md).
- Server logs carry error codes, not personal data.
- Backups depend on the Supabase plan; the free plan's options are limited, so check before launch.

**Gaps:** no alerting (e.g. Sentry or Vercel log drains); no written incident-response
steps; dependency updates are manual (Dependabot or Renovate would automate them);
rate limits are per server instance.

---

## What to look for as a security reviewer: a checklist

Use this on any web project, including this one:

1. Where is the user id taken from? It must come from a verified token, never from the request.
2. Is every table protected by row-level rules, and are they **tested** with two users?
3. Can the public key call database functions or GraphQL?
4. Does any secret have a public prefix, or appear in the bundle, the repo or git history?
5. Are redirects after sign-in limited to the same site?
6. Are cookies `HttpOnly`, `Secure`, `SameSite` where possible?
7. What does the CSP allow? Where can scripts and iframes come from?
8. Are inputs size-capped before parsing?
9. Are there rate limits on anything that sends email or checks a secret?
10. Do error messages reveal internals or whether a resource exists?
11. Are personal pages excluded from every cache (CDN, service worker)?
12. Are dependencies audited, and are known critical advisories patched?
13. Is there a retention policy, and does account deletion really delete everything?
14. Are client-side gates mistaken for security boundaries?
