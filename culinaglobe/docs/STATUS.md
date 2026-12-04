# CulinaGlobe — project status

_Last updated 2026-12-03._

This page lists what is built, what you need to do in dashboards, what is still to
build, and the edge cases the code already handles or still needs to handle.

Related docs:
- [VIDEOS.md](VIDEOS.md) — YouTube tutorials: how they are found, approved and played.
- [data/RECIPE-API-REQUIREMENTS.md](data/RECIPE-API-REQUIREMENTS.md) — the exact data a recipe API must provide.
- [data/FOOD-DATA-SOURCES.md](data/FOOD-DATA-SOURCES.md) — which data sources may legally be used.
- [TEST-PLAN.md](TEST-PLAN.md) and [IDEAS.md](IDEAS.md).

**Checks as of 2026-12-03:** 255 unit/component tests (31 files), plus database
security tests 31 + 10 + 15 (`pnpm test:db`). Type check and lint are clean. A
production build (`next build`) has **not** been run yet.

---

## 1a. Built on 2026-12-03

| Area | What it does | Where |
| --- | --- | --- |
| Kitchen-coloured notifications | Every action (save, add to list, clear, sign in/out…) confirms with a toast in the dish's kitchen colour. Undo is offered where possible. Toasts move **inside** an open recipe modal so they show above it and stay clickable. | `features/notify/` |
| Modal closes on navigation | Following a link out of a recipe modal (cuisine name, "Open list") used to leave the modal open over the new page. Fixed with `@modal/[...catchAll]` + `@modal/page.tsx`. | `src/app/@modal/` |
| YouTube video finder | Searches YouTube per dish, filters out unusable videos, scores the rest and saves candidates for **human approval**. Refreshes data every 25 days (YouTube policy). | `scripts/videos.ts`, `lib/media/youtube/`, [VIDEOS.md](VIDEOS.md) |
| Video player upgrades | Clickable chapters, captions and menus in the viewer's language, creator credit. YouTube's own captions, auto-translate, speed, quality and fullscreen all remain. | `RecipeVideo.tsx` |
| `dish_videos` table | Candidates / approved / rejected. The public can read approved videos only. | `supabase/migrations/20261203000000_dish_videos.sql` |
| Account gate | Saving, the shopping list, the food/allergy profile and AI features need a free account. Reading, videos, search and scaling stay open. | `lib/auth/gate.ts`, `AccountGate.tsx` |
| Sign-up pop-up | Once per visit after 2 pages or 40 s; never over the cookie question or on sign-in/legal pages; "Not now" snoozes it for 7 days. Also opens when someone taps a locked feature. | `AuthProvider.tsx`, `SignUpDialog.tsx` |
| Kitchen sync | Saved recipes, shopping list and taste preferences are stored in the account and follow the user across devices. On first sign-in the device's data merges in, with no doubled quantities. Signing out clears the device copy. | `KitchenSync.tsx`, `lib/kitchen/sync.ts`, `…_user_kitchen.sql` |
| Health data stays on the device | Allergies, foods to avoid, diets (gluten-free, dairy-free…) and medical needs are never stored in the account. The database test proves there are no health columns. | `…_user_kitchen.sql` |
| Privacy notice | Updated for account storage, YouTube API Services, and the new tables. | `src/content/legal.ts` |
| Seed dish list | 96 iconic dishes (12 per kitchen), with a description of how each really looks. | `src/content/seed-dishes.ts` |
| Dish image pipeline | Ready-to-paste prompts and file names per dish; `pnpm images:prepare` crops any image to 1600×1200 WebP, links it to the recipe by name and refuses misspelt names. Tested end to end with a stand-in image. | `scripts/images.ts`, `lib/media/dishImages.ts` |
| Faster images | `DishImage` now uses Next.js image optimisation (right size per screen, lazy loading, the recipe hero loads first) and labels AI illustrations. | `components/patterns/DishImage.tsx` |

## 1b. Built on 2026-12-02

| Area | What it does | Where |
| --- | --- | --- |
| Database schema | Profiles, visit sessions and activity events. Row Level Security is on everywhere. The website's server writes activity using the secret key; browsers can only read their own rows. Admin reports live in a private `admin` schema. | `supabase/migrations/20261202000000_accounts_and_activity.sql` |
| Database security test | 31 checks on a real Postgres (PGlite), covering reading others' rows, passing your own age gate, inflating time, hijacking a session, and reading admin reports from the browser. | `pnpm test:db` |
| Sign-in page | One page for both sign-up and sign-in. The device is detected on the server: Google is shown everywhere except in app built-in browsers (Instagram, Facebook, TikTok…, where Google blocks sign-in); Apple is shown on iPhone, iPad and Mac once it is switched on. Email code sign-in has a 60-second resend timer and submits itself when the code is complete. | `/sign-in` |
| Google One Tap | The "Continue as …" card, with a nonce against replay. Loads only when a client ID is set, nobody is signed in, the browser is not an app's built-in browser, and the visitor accepted cookies or is on `/sign-in`. | `GoogleOneTap.tsx` |
| Sessions & cookies | Supabase session cookies, refreshed by `src/proxy.ts`. `/account` and `/welcome` require sign-in. | `src/proxy.ts` |
| Age gate | Asked once after the first sign-in. Uses the strictest age of the chosen country and the IP country. The date of birth is never stored; under-age accounts are signed out everywhere and deleted. | `/welcome` |
| Account page | Name, sign-in methods, a "Measure my activity" toggle, "what we recorded", sign out here or everywhere, and account deletion (which also clears this device). | `/account` |
| Cookie consent | Two equal buttons. Nothing is tracked until "Accept". | `ConsentBanner.tsx` |
| Time on site | Counts a second only when the tab is visible and the person was active in the last minute or a video is playing. Sends a heartbeat every 30 s and when the tab hides. The server clamps the time to what really passed. | `ActivityTracker.tsx`, `POST /api/activity` |
| Admin reports | `admin.user_engagement` (every user, sessions, total and average minutes), `daily_engagement`, `platform_summary`, `dish_interest`, `device_mix`. | Supabase → Table Editor → schema **admin** |
| Continue where you left off | Stores scroll position, step and video time per dish on the device, gzip-compressed, up to 20 dishes. A picture-in-picture card offers the most interesting unfinished dish, at most once per visit. | `ContinuePrompt.tsx`, `useRecipeResume.ts` |
| Video progress | Uses the YouTube/Vimeo postMessage protocols, so no SDK scripts are loaded. Resumes at the saved time and sends play, 25/50/75 % and complete events. | `RecipeVideo.tsx`, `lib/media/player.ts` |
| Back buttons | On every page except home. Acts as the browser's back when the previous page was on CulinaGlobe; otherwise goes up a level. | `BackButton.tsx` |
| Legal URLs | `/privacy`, `/terms` and `/health-and-allergens` (route group `(legal)/[slug]`). Old `/legal/…` links redirect permanently. | `src/app/(legal)/[slug]` |
| Privacy notice | Rewritten for Google verification: Google user data (access, use, storage, sharing, deletion, Limited Use statement), on-device data, a cookie table, retention, security, rights, children and advertising. | `src/content/legal.ts` |
| Swagger / OpenAPI | Generated from the same zod schemas the server validates with. There is one error shape for every endpoint, ready for AI Studio. | `/api-docs` (dev), `/api/openapi.json` |

---

## 2. What you need to do (dashboards — no code)

Do these in order. Each one only takes a few minutes.

1. **Run the database migrations, in this order.** Supabase → **SQL Editor** →
   New query → paste one whole file → Run, then the next:
   1. `supabase/migrations/20261202000000_accounts_and_activity.sql`
   2. `supabase/migrations/20261203000000_dish_videos.sql`
   3. `supabase/migrations/20261203010000_user_kitchen.sql`

   Do not run the older `…_global_catalog_foundation.sql` yet. That is for
   when the recipe API is chosen (see [data/RECIPE-API-REQUIREMENTS.md](data/RECIPE-API-REQUIREMENTS.md)).
2. **Google client ID: done** (saved, correct format, checked 2026-12-03).
   **Fix:** `NEXT_PUBLIC_SITE_URL` in `.env.local` is `http://…`; change it to
   `https://culinaglobe.vercel.app`, here and in Vercel.
3. **Supabase → Authentication → Sign In / Providers → Google**: make sure the
   same client ID appears under *Client IDs* (One Tap needs it), and leave
   *Skip nonce check* **off**.
4. **Supabase → Authentication → URL Configuration**:
   - Site URL: `https://culinaglobe.vercel.app`
   - Redirect URLs: `https://culinaglobe.vercel.app/**` and `http://localhost:3000/**` (for testing on your computer)
   - **Google Cloud → your OAuth client → Authorized JavaScript origins**:
     `https://culinaglobe.vercel.app`, `http://localhost:3000` and `http://localhost` (for One Tap).
4b. **YouTube Data API key** for the video finder. Step-by-step in
   [VIDEOS.md](VIDEOS.md) → "Manual steps".
5. **Google Cloud → OAuth consent screen**:
   - Privacy policy URL → `https://culinaglobe.vercel.app/privacy`
   - Terms URL → `https://culinaglobe.vercel.app/terms`
   - Fill in the `[legal entity name]` / `[registered address]` placeholders in
     `src/content/legal.ts` first. Google rejects policies that look like templates.
6. **Custom email (strongly recommended before real users).** Supabase's
   built-in email sends only a handful of emails per hour. Free-plan projects
   on it also cannot edit email templates, so the email has a link but no
   6-digit code. The link works, but only in the same browser.
   - Create a free [Resend](https://resend.com) account, then Supabase →
     Authentication → **SMTP Settings** → enter Resend's SMTP details.
   - Then Authentication → **Emails** → *Magic Link* **and** *Confirm signup*
     templates: add `Your code: {{ .Token }}` and change the link to
     `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`.
   - Replace `[Email delivery provider]` in the privacy notice with "Resend".
7. **Vercel → Project → Settings → Environment Variables**: add the same
   variables as `.env.local` (Production and Preview). `SUPABASE_SECRET_KEY`
   must **not** start with `NEXT_PUBLIC_`.
8. **(Optional) Delete old data automatically.** Supabase → Integrations →
   **Cron** → enable, then a job running daily: `select public.prune_activity();`
9. **(Later) Apple sign-in.** This needs an Apple Developer account ($99/yr).
   Set it up in Supabase → Providers → Apple, then set
   `NEXT_PUBLIC_APPLE_SIGN_IN=on`.

To see users and average time: Supabase → **Table Editor** → schema dropdown →
**admin** → `user_engagement`.

---

## 3. Functional work still to do

| # | Item | Why it matters | Depends on |
| --- | --- | --- | --- |
| F1 | **Our own recipe data** (replaces an external API) | 96-dish seed list done; image pipeline done; recipes are written by Claude in batches and reviewed by you. Plan: [data/OWN-DATA-PLAN.md](data/OWN-DATA-PLAN.md). (TheMealDB was measured and set aside: [data/THEMEALDB-PLAN.md](data/THEMEALDB-PLAN.md).) | Your go-ahead per batch; your allergen review |
| F15 | **Dish images** | Pipeline built: prompts in [data/IMAGE-PROMPTS.md](data/IMAGE-PROMPTS.md), drop files in `image-inbox/`, run `pnpm images:prepare`. 0 of 96 done. | You generating the images |
| F2 | **Run the video finder** | Built (`pnpm videos:find`). Needs the YouTube key, then human approval of candidates. Scoring could also add channel subscriber counts. | YouTube API key |
| F12 | **AI "match the recipe to the video"** | Claude reads an approved video's description, produces the video's version of the ingredients, our code recalculates allergens, and a person approves. Limit: many descriptions lack ingredients, and captions of other people's videos cannot be downloaded via the API. | F1, Anthropic API key |
| F13 | **Local substitutes by country** | One substitute table per ingredient per country (AI-drafted, human-reviewed), applied to every dish by our code. Portions are already scaled by code, not AI. | F1 |
| F14 | **Food / allergy profile screen** | Locked behind sign-in (gate ready). Allergies stay on the device; they must be **stored per user** on the device so a shared device never mixes two people's allergies. | F3 |
| F3 | **AI onboarding** ("tell us how you eat" → allergies/diet saved on device) | The `FoodProfile` store and safety filter exist; the LLM step and screen do not. | AI provider + key |
| F4 | **Personalised feed UI** (shelves with "Why this?" / "Not interested") | The engine and tests exist (`lib/feed`); the home page does not use it yet. | F1 |
| F5 | **Ads system** (advertiser sign-up, KYC uploads, admin approval, PiP / pre-roll, on-device allergen filter) | Revenue. `ad_impression` / `ad_click` / `ad_dismiss` events are already accepted. | Payment provider, legal review |
| F6 | **Meilisearch** search with local + international names | Search across 10,000+ dishes. | Meilisearch running |
| F7 | **PostHog** dashboards + MCP | Charts on top of the admin views. | PostHog key |
| F8 | **AI Studio endpoints** | Use the `ApiError` envelope and add each endpoint to `lib/api/openapi.ts`. | AI provider |
| ~~F9~~ | ~~Sync saved recipes across devices~~ | **Done 2026-12-03** (KitchenSync). | — |
| F10 | **Admin web page** (instead of the Supabase dashboard) | Staff without Supabase access. | Needs an `admin` role check |
| F11 | **"Download my data"** button | Rights requests are by email today. | — |

## 4. Non-functional work still to do

| # | Item | Notes |
| --- | --- | --- |
| N1 | **Rate limiting** on `/api/activity` and the email-code action | The database clamps time per beat, but a script could still send many beats. Add Vercel Firewall rules or Upstash rate limiting. Supabase already limits code emails per address. |
| N2 | **Bot protection on sign-up** (Cloudflare Turnstile) | Stops scripted sign-ups that burn email quota. Supabase supports it natively (Auth → Bot protection). |
| N3 | **Custom SMTP** (see §2.6) | Delivery limits and code-in-email. |
| N4 | **Legal review** | Every legal page is marked *Draft*. Fill in the placeholders and have a lawyer check them for your launch countries. |
| N5 | **Retention job** (§2.8) | `prune_activity()` exists but is not scheduled. |
| N6 | **Monitoring & alerts** | Errors are logged with `[auth]` / `[activity]` prefixes; nothing alerts yet. Options: Sentry free tier, Vercel log drains. |
| N7 | **Supabase advisors** | Run Supabase → Advisors (Security + Performance) after the migration. Expect a notice that `record_activity` / `prune_activity` are SECURITY DEFINER in `public`; both have EXECUTE revoked from browser roles on purpose. |
| N8 | **Node 22+** | supabase-js dropped Node 20 support (2026-06-30). Vercel's default is fine; update `@types/node` when convenient. |
| N9 | **End-to-end tests** (Playwright) | Unit and database tests exist; a real browser run of sign-in → age gate → account → delete is not automated. |
| N10 | **Performance check** | Swagger UI is isolated to `/api-docs`. Re-run Lighthouse on home/recipe pages to confirm LCP/CLS after the new client helpers. |
| N11 | **Full architecture doc** | Planned for after testing. |
| N12 | **Production build** (`next build`) | Not run yet. It is the check that would catch CSP or Swagger problems, and confirm real 404 status codes. |
| N13 | **YouTube quota increase** | The free quota is about 95 dishes/day. Request an increase (free audit) before importing thousands. |
| N14 | **Recipe API licence review** | Confirm the chosen API allows storage, modification, images and ad-supported use ([checklist](data/RECIPE-API-REQUIREMENTS.md#0-licence-first-check-before-anything-else)). |

## 5. Edge cases

### Already handled

- **Instagram / Facebook / TikTok in-app browser.** Google is hidden with an explanation. Android gets an "Open in Chrome" button, iPhone gets "Open in browser" instructions, and email always works.
- **Apple not set up yet.** The Apple button never appears, so there is no dead end.
- **Signing in from a shared link** (`/sign-in?next=…`). Only same-site paths are followed; tested against 10 open-redirect tricks.
- **Code typos, expired codes, resend spam.** Friendly messages, a 60-second resend timer, and auto-submit when the code is complete.
- **Email link opened in another browser** (default template). It fails safely and the page asks for a new code. Custom SMTP fixes this (§2.6).
- **New user closes the tab before the age check.** On the next visit the header sends them back to `/welcome`, and `/account` refuses until it is done.
- **Under-age sign-up.** Signed out everywhere, the account is deleted, and no date of birth is kept.
- **Choosing a lower-age country to get in.** The strictest of the chosen country and the IP country applies.
- **Deleting an account.** Global sign-out happens first, because deleting a user does not cancel tokens already issued. The database cascades, and the device is cleared.
- **Tracking without consent.** Nothing is sent. Withdrawing consent deletes the tracking cookies.
- **Tab left open overnight.** No time is counted.
- **Phone closes the tab.** The last heartbeat goes via `sendBeacon` when the tab hides.
- **Tampered heartbeat.** Strict schema (no extra fields, no user id from the client), 16 KB cap, same-site only, time clamped in the database, and session ids tied to the visitor cookie.
- **Someone signs in or out mid-visit.** A new session starts, so one visit never mixes two people.
- **Supabase not configured or migration not run.** The site works as before: no header button, and tracking is a no-op. Sign-in does not lock people out if the profiles table is missing.
- **Resume data corrupt or from an old version.** It is ignored without breaking the page.
- **Resume prompt stacking on the cookie banner.** It waits for the banner and appears at most once per visit.
- **Dishes the user already finished, or opened 2 minutes ago.** They are not suggested.
- **Spoofed `postMessage` from another page.** Player messages are only read from the real YouTube/Vimeo origins and from our own iframe.
- **Old `/legal/privacy` links (e.g. in Google Cloud).** 308 redirect to `/privacy`.
- **Mistyped top-level URL (e.g. `/privcy`).** Shows the "not found" page, marked `noindex`. In development the status code is 200 rather than 404, as for every missing page on this site (streaming). Confirm in a production build (N12).
- **Notification behind a modal.** Toasts move inside the open `<dialog>`, so they are visible and clickable (tested).
- **Accidental removals.** Unsave, clear list, remove a dish's ingredients and adding a dish twice can all be undone from the notification.
- **Adding the same dish to the list twice.** Quantities add up, and the notification says so with an Undo.
- **Signing in on a device that already had saved recipes.** They merge into the account; shopping lists are never added together (no doubled quantities).
- **Signing out on a shared device.** The saved recipes and list are removed from that device (they remain in the account).
- **A locked feature tapped while signed out.** Opens the sign-up dialog with a matching message; nothing is lost and reading continues.
- **Sign-up pop-up fatigue.** At most once per visit, never on sign-in/legal/account pages, snoozed 7 days by "Not now".
- **Kitchen tables not created yet.** Sync quietly does nothing and the device copy keeps working.
- **Approved video later deleted, made private or embedding switched off.** Removed by `pnpm videos:refresh`.

### Still to handle

- **Shared or family devices.** The kitchen is now cleared on sign-out, but "Continue where you left off" and (when built) the allergy profile belong to the device. The allergy profile must be stored per user (F14).
- **Two devices editing the shopping list while one is offline.** The last change to sync wins the whole list. Fine for one person; a per-item merge would be needed for shared family lists.
- **Video region-blocked for one visitor.** YouTube shows its own message. A second approved video could be offered per country.
- **Recipe description vs video differ** (until F12). The written recipe is the source of truth for allergens; the player caption says videos may differ.
- **Private browsing.** IndexedDB may be unavailable or wiped; resume quietly does nothing. Fine, but there is no message.
- **Multiple tabs.** Each tab sends its own heartbeats; the database clamp stops double counting from exceeding real elapsed time per beat, but two active tabs can still count about 2×. Fix by electing one tab with `BroadcastChannel`.
- **Ad blockers** may block `/api/activity`. Accept some loss, or rename the route.
- **Clock skew.** Event times are clamped to the last 10 minutes, so devices with wrong clocks are tolerated.
- **Email changes in Google.** Supabase keeps the Google identity, so the stored email may go stale. Decide whether to refresh it on sign-in.
- **Account linking.** Supabase links Google and email-code sign-ins with the same verified email automatically. Apple's private relay emails will **not** link. Document this for support.
- **Unconfirmed accounts** (signed in, never answered the age gate). Add a cron job to delete them after 7 days.
- **Countries missing from the age table** fall back to 18 — strict but safe. Review the table for launch countries.
- **One Tap and FedCM** behave differently per browser (Safari has limited support). The sign-in page buttons are always there as the fallback.
