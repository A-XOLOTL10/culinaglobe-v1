# Security: keeping scripts and bots out

CulinaGlobe's public key (the "publishable" key) is inside every visitor's
browser. That is how Supabase is designed, so assume anyone can write a
script that uses it. Security therefore never depends on hiding that key. It
depends on the layers below.

## What is already in the code

| Layer                                   | What it stops                                                                                                                                                                | Where                                                  |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Row Level Security on every table       | A script reading or changing anyone else's data. Signed-out visitors can read only approved videos.                                                                          | `supabase/migrations/*`                                |
| Column grants                           | Users marking their own age check as passed, or reading review notes                                                                                                         | migrations                                             |
| Server-only functions                   | Fake activity or time-on-site: only the server (secret key) can write it, and time is capped to what really passed                                                           | `record_activity`                                      |
| **Hardening migration**                 | Calling any database function through the API; new tables or functions being public by accident; the GraphQL door                                                            | `20261208000000_security_hardening.sql`                |
| Admin reports in a private schema       | The public API reaching the reports at all                                                                                                                                   | `admin` schema                                         |
| Staff pages check a server-side list    | Anyone but you opening `/admin/videos` or pressing its buttons (each press re-checked)                                                                                       | `ADMIN_EMAILS`, `features/admin/requireAdmin.ts`       |
| Same-site check + size cap + validation | Other websites or scripts posting to `/api/activity`                                                                                                                         | `app/api/activity/route.ts`                            |
| Rate limits                             | Floods of sign-in codes (10 per IP, 5 per email / 15 min), guessing codes (30 tries per IP / 15 min), and activity (120 per IP / minute)                                     | `lib/security/rateLimit.ts`                            |
| **Bot check (Cloudflare Turnstile)**    | Scripts creating accounts or spamming sign-in emails, including scripts that skip the website and call Supabase directly                                                     | `features/auth/captcha.ts`; **off until you add keys** |
| Server Action origin check              | Another website triggering sign-in, delete account, or staff actions                                                                                                         | built into Next.js                                     |
| Content-Security-Policy                 | Injected or outside scripts running on the site. Only Google sign-in and Cloudflare Turnstile may load scripts. Iframes are limited to YouTube, Vimeo, Google and Turnstile. | `next.config.ts`                                       |
| Open-redirect guard                     | `?next=https://evil.com` links                                                                                                                                               | `lib/auth/redirect.ts`                                 |
| Secrets never in the browser            | Key theft from page source. The `server-only` import breaks the build if the secret key is ever used in browser code.                                                        | `features/auth/supabaseServer.ts`                      |

The rate limits are kept in memory, per server instance. On Vercel that
slows a script down rather than being a hard global wall. The global walls
are Supabase's own limits, Turnstile and Vercel's firewall (below).

The installed app's sign-in requirement and the sign-up pop-up run in the
browser. They make sure we know who uses the app, but they are **not** a
security wall: anyone can read public recipe pages with a script. Private
data is protected by the server and the database rules above, never by
hiding things in the browser.

## Manual steps (dashboards — only you can do these)

### 1. Run the hardening migration (2 minutes)

Supabase → **SQL Editor** → New query → paste all of
`supabase/migrations/20261208000000_security_hardening.sql` → **Run**.
Already run (2026-12-08). Then run `20261210000000_app_usage.sql` the same way. Both are safe to run twice.

### 2. Turn on the bot check: Cloudflare Turnstile (10 minutes, free)

1. Create a free account at [dash.cloudflare.com](https://dash.cloudflare.com) → **Turnstile** → **Add widget**.
   - Name: `CulinaGlobe`
   - Hostnames: `culinaglobe.vercel.app` and `localhost`
   - Widget mode: **Managed**
2. Copy the **Site key** and the **Secret key**.
3. Supabase → **Authentication → Attack Protection** (or Settings → Auth) →
   **Enable CAPTCHA protection** → provider **Turnstile** → paste the **Secret key** → Save.
4. Put the **Site key** in `.env.local` and in Vercel → Environment Variables:
   `NEXT_PUBLIC_TURNSTILE_SITE_KEY=…` → **Ctrl+S**, then redeploy.

Do steps 3 and 4 together. With only step 3, email sign-in fails, because
the site sends no token. With only step 4, the check runs but Supabase
ignores it. The Google button (the redirect to Google) is not affected.
Google One Tap gets a token automatically.

### 3. Supabase rate limits

Supabase → **Authentication → Rate Limits**. Sensible values:

- Emails sent: per hour, as your email provider allows. The built-in email
  is only 2 per hour, so set up Resend SMTP before launch.
- Sign-ups and sign-ins per IP: 30 per 5 minutes.
- Token verifications per IP: 30 per 5 minutes.

### 4. Vercel firewall

Vercel → your project → **Firewall**:

- Turn on **Bot Protection** / **Attack Challenge Mode** if your plan shows them.
- Optional custom rule: rate-limit `/api/activity` and `/sign-in` per IP.

### 5. Keep secrets secret

- `SUPABASE_SECRET_KEY`, `YOUTUBE_API_KEY` and `ADMIN_EMAILS` have **no**
  `NEXT_PUBLIC_` prefix. Never rename them to add one.
- Never paste keys in chat, screenshots or GitHub. If one leaks, roll it in
  its dashboard (Supabase → API Keys → roll the secret key).

## Checked live (2026-12-08)

Using only the public key, against the real Supabase project:

- reading `profiles` → refused (42501);
- reading `dish_videos.review_note` → refused (42501);
- calling `record_activity` → not exposed (PGRST202).
