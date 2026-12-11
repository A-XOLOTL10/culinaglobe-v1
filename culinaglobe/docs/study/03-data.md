# 03. Data handling

## 1. Data map: what lives where

| Data                                          | Stored in                                         | Who can read it                            | Kept for                                   |
| --------------------------------------------- | ------------------------------------------------- | ------------------------------------------ | ------------------------------------------ |
| Recipe catalogue, cuisines, ingredients       | `src/content/*.ts` (in the code)                  | Everyone                                   | Forever (versioned in git)                 |
| Dish images                                   | `public/images/dishes/*.webp`                     | Everyone                                   | Until removed                              |
| Saved recipes, shopping list (working copy)   | Browser `localStorage` key `culinaglobe.guest.v1` | This browser                               | Until cleared or sign-out                  |
| Saved recipes (account copy)                  | `public.user_saved_recipes`                       | The owner (RLS)                            | Until unsaved or account deleted           |
| Shopping list (account copy)                  | `public.user_shopping_lists` (one JSON document)  | The owner (RLS)                            | Until account deleted                      |
| Taste preferences (spice, skill, units)       | `public.user_food_preferences`                    | The owner (RLS)                            | Until account deleted                      |
| **Allergies, diets, food needs**              | IndexedDB `culinaglobe` / `food-profile` only     | This device only, never sent anywhere      | Until the user clears it                   |
| Resume points ("continue where you left off") | IndexedDB `culinaglobe-resume`, gzip-compressed   | This device only                           | 20 dishes, 14 days                         |
| Snooze times (sign-up and install prompts)    | IndexedDB `culinaglobe-prefs`                     | This device only                           | Until cleared                              |
| "Shown this visit" flags, first-scroll time   | `sessionStorage`                                  | This tab                                   | Until the tab closes                       |
| Account (email, provider ids)                 | Supabase `auth.users` (managed by Supabase)       | Supabase; staff via dashboard              | Until account deleted                      |
| Profile (name, country, age check passed)     | `public.profiles`                                 | The owner (read); limited columns writable | Until account deleted                      |
| Visits and activity                           | `public.visit_sessions`, `public.activity_events` | Owner reads own rows; only server writes   | Events 180 days; anonymous visits 400 days |
| Tutorial videos                               | `public.dish_videos`                              | Everyone sees **approved** rows only       | Refreshed every 25 days (YouTube policy)   |
| Admin reports                                 | Views in schema `admin`                           | Dashboard only (not exposed to the API)    | Computed live                              |

**Never stored anywhere:** date of birth (checked, then discarded), IP address (used
only as a rate-limit key in memory), passwords (there are none: Google, Apple or an
emailed code).

## 2. The catalogue (content as code)

Domain types are in [lib/data/types.ts](../../src/lib/data/types.ts). The important ones:

```ts
RecipeSummary  // what a card needs: slug, title, cuisine, times, difficulty, image, allergens
RecipeDetail   // + ingredients, instructions, servings range, nutrition, video, sources
RecipeIngredient {
  ingredient?: Ingredient       // link to the ingredient catalogue (density, allergens, animal products)
  quantity?: number; quantityMax?: number; unit?: UnitCode
  isQualitative: boolean        // "salt to taste"
  scaling: 'linear' | 'fixed' | 'nonlinear_warn'
}
```

Design points worth explaining in an interview:

- **Allergens are derived, never typed by hand.** Each ingredient in the catalogue lists
  its allergens; a recipe's allergens are the union over its ingredients
  ([lib/allergens](../../src/lib/allergens/index.ts)). A typo cannot hide peanuts.
- **Dietary claims are checked.** A recipe tagged "vegan" fails `pnpm validate:content`
  if any ingredient is meat, seafood, dairy or egg ([lib/dietary](../../src/lib/dietary/index.ts)).
- **Integrity at load.** [lib/data/local/dataset.ts](../../src/lib/data/local/dataset.ts) resolves every slug
  reference when the module loads and throws on a dangling one.
- **List payloads never carry detail fields**, so a grid of 50 cards stays small.
- **Slugs** are validated everywhere with `^[a-z0-9]+(-[a-z0-9]+)*$` (also as a
  database `check`), which blocks path tricks and injection through slugs.

## 3. Device storage

### localStorage: `guestStore` (the only module allowed to touch it)

[lib/data/guest/guestStore.ts](../../src/lib/data/guest/guestStore.ts) and [schema.ts](../../src/lib/data/guest/schema.ts):

- Key `culinaglobe.guest.v1`. The `.v1` is a schema version: if the shape changes, the
  key changes and old data is ignored instead of being mis-read.
- **Every read is validated with zod, item by item.** A tampered item is dropped; the
  rest of the list survives. Caps: 500 shopping items, 500 saved recipes, string and
  array lengths limited, unknown keys stripped.
- Every access is wrapped in try/catch. Private mode, disabled storage or a full quota
  fall back to an in-memory store and set `degraded`, so the page never breaks.
- It is an **external store** (`subscribe` / `getSnapshot` / `getServerSnapshot`),
  read with `useSyncExternalStore`. A frozen `SERVER_SNAPSHOT` keeps server and client
  render identical.

### IndexedDB (via idb-keyval)

| Database / store                | Contents                                  | Module                                   |
| ------------------------------- | ----------------------------------------- | ---------------------------------------- |
| `culinaglobe` / `food-profile`  | The food profile (validated on read)      | `features/profile/deviceProfileStore.ts` |
| `culinaglobe-resume` / `resume` | One gzip blob of resume points            | `features/resume/resumeStore.ts`         |
| `culinaglobe-prefs` / `prefs`   | `signup-snoozed-at`, `install-snoozed-at` | `AuthProvider.tsx`, `InstallSheet.tsx`   |

IndexedDB is used where localStorage falls short: binary data (the gzip blob), larger
size, and asynchronous access that does not block the page.

## 4. Supabase schema (in use)

Migrations: `supabase/migrations/`, run in filename order.

```
auth.users (Supabase)
   │ 1:1, on delete cascade
   ├── profiles             id, display_name, avatar_url, country_code, age_confirmed_at,
   │                        minimum_age, analytics_consent, onboarded_at
   ├── visit_sessions       id, visitor_id, user_id?, started_at, last_seen_at,
   │      │                 active_seconds (0..86400), page_views, device_type, os, browser, country_code
   │      └── activity_events  id, session_id, user_id?, event_type (allow-list), path,
   │                           dish_slug, detail (jsonb ≤ 2 KB), occurred_at
   ├── user_saved_recipes   (user_id, dish_slug) PK, saved_at        — max 500 (trigger)
   ├── user_shopping_lists  user_id PK, items jsonb (≤ 500, ≤ 256 KB), updated_at
   └── user_food_preferences user_id PK, loved_cuisines, spice, skill, units, personalise

dish_videos   dish_slug, youtube_id (11 chars), title, channel, duration, views, likes,
              captions, chapters jsonb, blocked/allowed countries, score,
              status candidate|approved|rejected, is_primary (one per dish: partial unique index)
```

Techniques used in this schema:

| Technique                             | Example                                                                   | Why                                                                            |
| ------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `on delete cascade` from `auth.users` | every user table                                                          | Deleting the account deletes all their rows: one call, nothing left            |
| `check` constraints                   | slug regex, lengths, `jsonb_typeof`, `pg_column_size`, allow-listed enums | The database rejects bad data even if the app has a bug                        |
| `default auth.uid()`                  | kitchen tables' `user_id`                                                 | The client cannot insert rows for another user                                 |
| Partial unique index                  | `dish_videos_one_primary … where is_primary`                              | At most one main video per dish, enforced by Postgres                          |
| Composite primary key                 | `(user_id, dish_slug)`                                                    | Saving twice is impossible; no surrogate id needed                             |
| Indexes matching queries              | `(user_id, started_at desc) where user_id is not null`                    | Fast "my recent visits" without indexing anonymous rows                        |
| Triggers                              | `handle_new_user` creates the profile; `touch_updated_at`; 500-row limit  | Rules that hold regardless of which client writes                              |
| `security invoker` views in `admin`   | `admin.user_engagement`, `admin.app_users`…                               | Reports run with the caller's rights, and the schema is not exposed to the API |
| The whole JSON list as one document   | `user_shopping_lists.items`                                               | The list is always read and written whole; one row is simpler than 500         |

The older `20261118000000_global_catalog_foundation.sql` (recipes, translations,
chefs, restaurants) is the future catalogue. It is **not** run yet.

## 5. Cookies

| Cookie                                      | Set by                       | Contents                                    | Flags                              | Lifetime           | Needs consent          |
| ------------------------------------------- | ---------------------------- | ------------------------------------------- | ---------------------------------- | ------------------ | ---------------------- |
| `sb-…-auth-token` (may be split `.0`, `.1`) | Supabase via `@supabase/ssr` | Access + refresh token                      | SameSite=Lax, Secure in prod       | Refresh-token life | No (essential)         |
| `sb-…-code-verifier`                        | Supabase (PKCE)              | One-time verifier during OAuth / email link | short-lived                        | Minutes            | No                     |
| `cg_consent`                                | Consent banner               | `essential` or `all`                        | SameSite=Lax                       | 365 days           | No (stores the choice) |
| `cg_vid`                                    | `/api/activity`              | Random visitor UUID                         | **httpOnly**, SameSite=Lax, Secure | 395 days           | Yes                    |
| `cg_sid`                                    | `/api/activity`              | Visit id + owner                            | **httpOnly**, SameSite=Lax, Secure | 30 min, rolling    | Yes                    |

`cg_sid` is **rolling**: every heartbeat resets the 30-minute expiry, so 30 minutes
of silence ends the visit. The cookie records which user (or `anon`) owns the visit;
if someone signs in or out, a new visit starts instead of mixing two people's time.

## 6. Data flows

### Heartbeat (time on site and events)

```
ActivityTracker (browser)
  counts a second only if tab visible AND (input in last 60 s OR video playing)
  every 30 s: fetch(..., {keepalive: true}); on tab hide/close: navigator.sendBeacon
  body: {activeSeconds, entryPath?, events[]}   (features/activity/tracker.ts)
        ▼
POST /api/activity
  same-site Origin? → rate limit (120/min/IP) → size cap → consent cookie = all?
  → zod HeartbeatSchema → user id from verified session (never from body)
  → read/create cg_vid and cg_sid (httpOnly)
        ▼
record_activity()  (Postgres function, secret key only)
  credit = min(reported, real seconds since last beat + 10, 300)
  event timestamps clamped to [now − 10 min, now]
  session must belong to this visitor
```

### Kitchen sync at sign-in

```
device list (localStorage) ─┐
                            ├─ lib/kitchen/sync.ts
account (Supabase) ─────────┘    saved:  union, newest first
                                 list:   newer whole list wins; empty side always loses
     → write merged result to device → push what the account lacks
     → afterwards every change is pushed ~1 s later (debounced)
```

Why not add the two shopping lists together? The same list synced earlier from this
device would double every quantity. Choosing one whole list is the honest option.

### Video pipeline

```
scripts/videos.ts (developer machine)
  YouTube search (100 units) → videos.list (1 unit per 50) → filter + score
  → insert candidates into dish_videos (secret key)
        ▼
/admin/videos (staff only)  watch → Approve / Reject / Make main
  Server Action re-checks staff → update row → revalidatePath('/recipes/<slug>')
        ▼
Recipe page (static) reads approved rows with the public key (RLS: approved only)
```

## 7. Retention and deletion

- `prune_activity()` deletes events older than 180 days and anonymous visits older than
  400 days. Run daily with Supabase Cron (`select public.prune_activity();`).
- **Account deletion** ([features/auth/actions.ts](../../src/features/auth/actions.ts) `deleteAccount`):
  sign out **everywhere first** (deleting a user does not revoke tokens already
  issued), then `auth.admin.deleteUser`; cascades remove every row; the page clears
  the device copy.
- **Withdrawing consent** calls `DELETE /api/activity`, which deletes `cg_vid` and `cg_sid`.
