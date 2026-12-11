# 05. API

CulinaGlobe has three kinds of server entry point. All are **public endpoints**:
anyone on the internet can call them with a script, so each one validates its input and
re-checks who is calling.

| Kind              | What it is                                                       | Used for                                        |
| ----------------- | ---------------------------------------------------------------- | ----------------------------------------------- |
| Route handlers    | `route.ts` files: plain HTTP endpoints (`GET`, `POST`, `DELETE`) | Activity beacon, auth redirects, OpenAPI        |
| Server Actions    | `'use server'` functions the browser calls like functions        | Sign-in code, age check, account, staff review  |
| Supabase directly | supabase-js from the browser, as the signed-in user              | Kitchen sync (saved recipes, list, preferences) |

## 1. Route handlers

### `POST /api/activity` — one heartbeat

[src/app/api/activity/route.ts](../../src/app/api/activity/route.ts)

Request (JSON, ≤ 16 KB, `HeartbeatSchema` in [lib/activity/events.ts](../../src/lib/activity/events.ts), `.strict()` so unknown keys fail):

```json
{
  "activeSeconds": 30,
  "entryPath": "/recipes/egusi-soup",
  "events": [
    {
      "type": "dish_view",
      "path": "/recipes/egusi-soup",
      "dishSlug": "egusi-soup",
      "at": "2026-12-10T10:00:00Z"
    }
  ]
}
```

| Check, in order                        | Failure                                     |
| -------------------------------------- | ------------------------------------------- |
| `Origin` header host = site host       | 403 `forbidden` (missing Origin also fails) |
| Rate limit 120 / minute / IP           | 429 `rate_limited`                          |
| `Content-Length` and real body ≤ 16 KB | 413 `payload_too_large`                     |
| Consent cookie is `all`                | 204 and the data is dropped                 |
| Valid JSON, valid schema               | 400 `invalid_request` with `issues[]`       |
| Supabase function succeeds             | 503 `unavailable`, session cookie reset     |
| Success                                | 204, sets `cg_vid` and `cg_sid` (httpOnly)  |

Limits: `activeSeconds` 0–300; at most 50 events; `event_type` from an allow-list
(also enforced by a database `check`); paths must start with `/`, and query strings and
fragments are removed in the browser (`cleanPath`) because they can contain search
text or tokens; `detail` values are short strings, finite numbers or booleans.

The **user id is taken from the verified session cookie**, never from the body.

### `DELETE /api/activity`

Same-site only. Deletes `cg_vid` and `cg_sid`. Called when consent is withdrawn.

### `GET /auth/callback` and `GET /auth/confirm`

Where Google/Apple (callback) and the email link (confirm) send the user back. They
exchange a one-time code for a session, then redirect. Details in
[06-auth-sessions.md](06-auth-sessions.md).

### `GET /api/openapi.json`

The OpenAPI 3 document, **generated from the same zod schemas** that validate requests
([lib/api/openapi.ts](../../src/lib/api/openapi.ts)). Documentation therefore cannot drift from the code;
a test checks the document. Swagger UI at `/api-docs` shows it in development, and in
production only when `API_DOCS=on`, so the internal API is not advertised by default.

## 2. The error envelope

[lib/api/envelope.ts](../../src/lib/api/envelope.ts). Every API error has one shape:

```json
{
  "error": {
    "code": "invalid_request",
    "message": "The heartbeat failed validation.",
    "issues": [{ "path": "events.0.type", "message": "Invalid option" }],
    "requestId": "…"
  }
}
```

| `code`              | HTTP |
| ------------------- | ---- |
| `invalid_request`   | 400  |
| `unauthenticated`   | 401  |
| `forbidden`         | 403  |
| `not_found`         | 404  |
| `payload_too_large` | 413  |
| `rate_limited`      | 429  |
| `internal`          | 500  |
| `unavailable`       | 503  |

Clients branch on `code` (stable, machine-readable) and show `message` (human-readable).
Success returns the resource directly or `204 No Content`. Internal details go to
the server log, never into the response.

## 3. Server Actions

Next.js checks that each Server Action call comes from this site (Origin vs Host), so
another website cannot trigger them. They are still public: every action validates
its input with zod and checks the caller **again**, because the browser's checks are
only for convenience.

| Action (file)                                    | Input                      | Checks                                                                                | Effect                                                                       |
| ------------------------------------------------ | -------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `sendEmailCode` (`features/auth/actions.ts`)     | email, next, captchaToken? | email ≤ 254; 10 per IP and 5 per email per 15 min; Turnstile token passed to Supabase | Supabase emails a one-time code (sign-up and sign-in are the same call)      |
| `verifyEmailCode`                                | email, code                | code is 6–10 digits; 30 tries per IP per 15 min                                       | Session cookies set; returns where to go next                                |
| `confirmAge`                                     | dateOfBirth, country, next | signed in (verified); strictest age of chosen + IP country                            | Saves "passed" (not the date); under age → signed out everywhere and deleted |
| `updateDisplayName`                              | name                       | 1–80 characters; signed in                                                            | Updates own profile **as the user** (RLS applies)                            |
| `deleteAccount`                                  | confirm = `DELETE`         | signed in                                                                             | Global sign-out, then delete user; cascades remove all rows                  |
| `reviewVideo` (`features/admin/videoActions.ts`) | id (uuid), decision, note? | zod; `requireAdmin()` re-run on every call                                            | Approve / reject / undo / make main; rebuilds the recipe page                |

Return type: `{ ok: true, … } | { ok: false, field?, message }`. Messages are safe to
show; failures are logged on the server with the error code only.

## 4. The browser talking to Supabase directly

Kitchen sync uses supabase-js in the browser with the **publishable (public) key** and
the user's session. This is safe only because the database enforces:

- **Row Level Security:** `using (user_id = auth.uid())` on every kitchen table;
- **Grants:** e.g. saved recipes allow `select, insert, delete` but not `update`;
- **Defaults:** `user_id default auth.uid()`;
- **Checks and triggers:** slug format, 500-row limit, list size ≤ 256 KB.

The browser cannot call any database function: the hardening migration revoked
`execute` from `anon` and `authenticated`, and GraphQL is turned off.

## 5. Outside APIs (called by developer scripts only)

| API                 | Script              | Notes                                                                                                                                                                                      |
| ------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| YouTube Data API v3 | `scripts/videos.ts` | `search.list` (100 units), `videos.list` (1 unit per 50 ids). Responses validated with zod. Retries 5xx up to 3 times. Data refreshed every 25 days (YouTube policy limits caching to 30). |
| YouTube oEmbed      | `scripts/mealdb.ts` | Checks a video is still public and embeddable; no key needed.                                                                                                                              |
| TheMealDB           | `scripts/mealdb.ts` | Photos and video links for matching dishes, credited as their terms require.                                                                                                               |

None of these run when a visitor loads a page, so visitors cannot use up the quota,
and the API key never reaches the server runtime or the browser.

## 6. How to explain the API design in one minute

> The API is small on purpose. Reads are static pages, so most traffic never hits a
> server function. Writes go through three doors: one HTTP endpoint for activity,
> Server Actions for account operations, and direct Supabase calls protected by Row
> Level Security. Every door validates with zod schemas, which also generate the OpenAPI
> document, so the docs cannot drift. Every error has the same envelope with a stable
> code. Identity always comes from the verified session, never from the request body.
