# 06. Authentication, sessions and cookies

## 1. Vocabulary

| Term                   | Meaning here                                                                                                |
| ---------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Authentication**     | Proving who you are (Google, Apple, or a code sent to your email).                                          |
| **Authorisation**      | What you may do once known (RLS policies, `requireAdmin`).                                                  |
| **Access token (JWT)** | Short-lived (about 1 hour) signed token holding the user id (`sub`). Sent to Supabase on each request.      |
| **Refresh token**      | Long-lived, single-use token that gets a new access token. Rotated on each use.                             |
| **Session**            | The pair above, stored in `sb-…-auth-token` cookies by `@supabase/ssr`.                                     |
| **PKCE**               | OAuth extension: the browser keeps a secret _verifier_; only that browser can exchange the returned _code_. |
| **Nonce**              | Random value bound into a token so a captured token cannot be replayed.                                     |
| **OTP**                | One-time password: the 6-digit code emailed for sign-in.                                                    |
| **Publishable key**    | Public Supabase key, safe in the browser; it gives only what RLS allows.                                    |
| **Secret key**         | Bypasses RLS. Server only. Never prefixed `NEXT_PUBLIC_`.                                                   |

There are **no passwords**. Sign-up and sign-in are the same action: the first sign-in
creates the account, and a database trigger (`handle_new_user`) creates the profile row.

## 2. Which buttons a visitor sees — `lib/device/detect.ts`

The sign-in page reads the user agent **on the server** and decides:

- **Google**: everywhere except in-app browsers (Instagram, Facebook, TikTok…), where
  Google blocks OAuth. There the page offers the email code and "open in your browser".
- **Apple**: on iPhone, iPad and Mac, once `NEXT_PUBLIC_APPLE_SIGN_IN=on`.
- **Email code**: always.

## 3. Flow A — Google or Apple (OAuth 2.0 + PKCE)

```
Browser                       Supabase Auth              Google/Apple          /auth/callback
  │ signInWithOAuth(provider,      │                          │                        │
  │   redirectTo=/auth/callback?next=…)                       │                        │
  │ ── stores code_verifier cookie │                          │                        │
  │ ─────────── redirect ─────────►│── redirect ─────────────►│ user approves          │
  │                                │◄──────── auth code ──────│                        │
  │◄────────── redirect with ?code=… ──────────────────────────────────────────────────►│
  │                                │◄── exchangeCodeForSession(code + verifier cookie) ─│
  │                                │──── access + refresh tokens ──────────────────────►│
  │◄──────── Set-Cookie sb-…-auth-token; redirect to /welcome (first time) or next ─────│
```

[src/app/auth/callback/route.ts](../../src/app/auth/callback/route.ts):

- `next` is cleaned with `safeNextPath` (open-redirect guard) **before** anything else.
- No `code` (user pressed Cancel) → back to `/sign-in?error=oauth`.
- A stolen callback URL is useless: the code only works with the verifier cookie held
  by the browser that started the flow.
- Google gets `prompt=select_account`, so people choose the account instead of being
  signed in silently with the last one.

## 4. Flow B — Google One Tap (ID token + nonce + FedCM)

[GoogleOneTap.tsx](../../src/features/auth/components/GoogleOneTap.tsx)

1. Loads only if: a Google client id is set, nobody is signed in, not an in-app browser,
   and the visitor accepted cookies **or** is on `/sign-in`.
2. Generates `nonce = randomUUID() + randomUUID()` and sends Google **SHA-256(nonce)**.
3. Google returns an ID token (a JWT) containing the hashed nonce.
4. The browser calls `signInWithIdToken({ provider: 'google', token, nonce })` with the
   **raw** nonce. Supabase hashes it and compares it with the token. A token captured
   elsewhere has a different nonce and is refused.
5. Optional Turnstile token is attached. `use_fedcm_for_prompt` uses the browser's own
   sign-in UI (FedCM), which works without third-party cookies.

## 5. Flow C — Email code (OTP)

```
sendEmailCode (Server Action)                    verifyEmailCode (Server Action)
  zod email ≤ 254                                  zod code 6–10 digits
  Turnstile token (if configured)                  30 checks / IP / 15 min
  10 / IP and 5 / email per 15 min                 supabase.auth.verifyOtp({ email, token, type: 'email' })
  supabase.auth.signInWithOtp({ shouldCreateUser,  → session cookies set on this response
     captchaToken, emailRedirectTo: /auth/confirm }) → destinationAfterSignIn()
```

The email also contains a link, for people who tap instead of typing.
[/auth/confirm](../../src/app/auth/confirm/route.ts) accepts two shapes:
`?token_hash=…&type=email` (custom template: works on any device), or `?code=…`
(Supabase default template: PKCE, works only in the same browser). OTP types are
allow-listed.

## 6. Keeping the session alive — `src/proxy.ts`

The proxy (Next 16's name for middleware) runs before page requests:

1. **Fast path:** no `sb-` cookie and the page is public → do nothing. Static pages stay
   static and cost nothing.
2. Otherwise build a Supabase server client over the request cookies and call
   `getClaims()`. If the access token has expired, Supabase uses the refresh token, and
   the new cookies are written onto the response, with no-cache headers so a CDN never
   stores a response carrying someone's session.
3. Signed out on `/account`, `/welcome` or `/admin` → redirect to `/sign-in?next=…`.

**`getClaims()` vs `getSession()`.** `getClaims()` verifies the JWT signature against
Supabase's published keys. `getSession()` only decodes the cookie, which the user can
edit. On the server, identity always comes from `getClaims()`
([supabaseServer.ts](../../src/features/auth/supabaseServer.ts) `getSignedInUserId`).

## 7. After first sign-in — the age check (`/welcome`)

`destinationAfterSignIn` sends anyone whose profile has no `age_confirmed_at` to
`/welcome`. `confirmAge`:

- takes the strictest minimum age of the country chosen **and** the IP country (`x-vercel-ip-country`);
- **passes** → writes `age_confirmed_at`, `minimum_age`, `country_code` with the secret
  key (users cannot write those columns themselves: column grants);
- **fails** → global sign-out, then delete the account. The date of birth is never stored.

## 8. Two clients, two levels of power

| Client                 | Key         | Acts as                     | Used for                                                                                        |
| ---------------------- | ----------- | --------------------------- | ----------------------------------------------------------------------------------------------- |
| `getServerSupabase()`  | publishable | the signed-in user (RLS)    | reading/updating own data, verifying identity                                                   |
| `getBrowserSupabase()` | publishable | the signed-in user (RLS)    | kitchen sync, OAuth start, One Tap                                                              |
| `getAdminSupabase()`   | **secret**  | service role (bypasses RLS) | recording activity, passing the age check, deleting an account, staff video review, admin check |

`supabaseServer.ts` starts with `import 'server-only'`: if any browser component imports
it, **the build fails**. The secret key cannot leak into a JavaScript bundle by accident.

## 9. Staff access — `features/admin/requireAdmin.ts`

All of these must hold, checked on the server for every page load and every button press:

1. `getClaims()` gives a verified user id;
2. that user exists (`auth.admin.getUserById`): a deleted user's still-valid token fails;
3. the email is confirmed;
4. the account is not banned;
5. the email is in the server-only `ADMIN_EMAILS` list.

Not admin → **404**, not 403, so the page's existence is not confirmed. The page uses
`await connection()` so this check runs on every request rather than once at build time.

## 10. Sign-out and deletion

- Sign out here: `supabase.auth.signOut()` clears the cookies; the kitchen copy on the
  device is cleared.
- Sign out everywhere: `signOut({ scope: 'global' })` revokes all refresh tokens.
- Delete account: global sign-out **first** (deleting a user does not revoke tokens
  already issued), then `auth.admin.deleteUser`, and `on delete cascade` removes every row.

## 11. The installed app requires an account

In the home-screen app (`display-mode: standalone`, or `navigator.standalone` on iOS),
`AuthProvider` sends signed-out users to `/sign-in?next=…` on every page except
sign-in, welcome, auth, offline and the legal pages, and shows a full-screen cover while
it redirects. On the website the pop-up appears after 10 seconds of scrolling instead.

This gate runs in the browser. It decides **who uses the app**, not **who may see data**:
recipe pages are public anyway, and private data is protected by RLS on the server.
Being clear about that difference is a good interview answer.

## 12. Cookie security settings

| Setting        | Value here                            | Protects against                            |
| -------------- | ------------------------------------- | ------------------------------------------- |
| `HttpOnly`     | `cg_vid`, `cg_sid`                    | Page scripts (and XSS) reading the ids      |
| `Secure`       | set when the request is HTTPS         | Sending cookies over plain HTTP             |
| `SameSite=Lax` | all cookies                           | Cookies attached to cross-site POSTs (CSRF) |
| `Path=/`       | all cookies                           | —                                           |
| Rolling expiry | `cg_sid` 30 min                       | Visits that never end                       |
| HSTS           | `max-age=63072000; includeSubDomains` | Downgrade to HTTP after the first visit     |

The Supabase auth cookie is readable by page JavaScript, because the browser client
needs the token to call Supabase directly. That is why XSS prevention (CSP, React's
escaping, no `dangerouslySetInnerHTML` with user data) matters so much: see
[08-sdlc-security.md](08-sdlc-security.md).
