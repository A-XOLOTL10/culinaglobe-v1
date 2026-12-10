# Tutorial videos from YouTube

How CulinaGlobe finds, approves and plays YouTube cooking tutorials until it
has its own chefs, plus every manual step you need to do.

---

## How it works

```
 dish list ──► pnpm videos:find ──► YouTube Data API ──► score & filter
                                                             │
                                Supabase dish_videos  ◄──────┘  (status = candidate)
                                         │
              you watch and approve / reject at /admin/videos
                                         │
                   recipe page shows the approved video (YouTube's own player)
```

- **We never download or re-host videos.** They play in YouTube's embedded
  player. YouTube's terms require this, and it is what gives viewers all of
  YouTube's features for free.
- **Nothing goes live without a person approving it.** The finder's score
  only puts candidates in order for you.
- **Data is refreshed every 25 days** (`pnpm videos:refresh`). YouTube's
  policy says stored API data must be refreshed or deleted within 30 days.
  Videos that were deleted, made private or had embedding switched off are
  removed automatically.

### What viewers get

| Feature                                                                               | Who provides it                                      |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Play, pause, seek, speed (0.25×–2×), quality up to 4K, fullscreen, picture-in-picture | YouTube player                                       |
| Captions / subtitles (CC button), creator-uploaded or auto-generated                  | YouTube player                                       |
| **Auto-translated subtitles into any language** (⚙ → Subtitles → Auto-translate)      | YouTube player                                       |
| Audio-language choice, where the creator uploaded dubbed tracks                       | YouTube player                                       |
| Chapters on the progress bar                                                          | YouTube player                                       |
| Player menus in the viewer's language, and captions preferred in it                   | CulinaGlobe sets `hl` / `cc_lang_pref`               |
| Captions **on by default** when the video's language differs from the viewer's        | CulinaGlobe                                          |
| Chapters as a clickable list under the video, highlighting the current one            | CulinaGlobe (parsed from the description timestamps) |
| Resume where you stopped + "Continue watching" pop-up                                 | CulinaGlobe                                          |
| Watch progress in the admin reports (play, 25/50/75 %, complete)                      | CulinaGlobe (with consent)                           |
| Credit and link to the creator's channel                                              | CulinaGlobe                                          |

What is **not** possible with YouTube videos: removing YouTube's ads or logo,
downloading or offline viewing, custom-styled controls that hide YouTube's,
or editing the video. These need your own hosted videos (later: Mux,
Cloudflare Stream or Bunny Stream, all of which support captions in many
languages and chapters).

---

## Manual steps

### 1. Turn on the YouTube Data API (5 minutes, free)

1. Open [console.cloud.google.com](https://console.cloud.google.com) and select
   the **same project** you made the Google sign-in client in.
2. **APIs & Services → Library**, search **YouTube Data API v3**, and click **Enable**.
3. **APIs & Services → Credentials → + Create credentials → API key.**
4. Click the new key, then **Edit API key**:
   - **Name:** `CulinaGlobe video finder`
   - **API restrictions → Restrict key → YouTube Data API v3** only.
   - **Application restrictions: None.** It is used from scripts and the
     server, never the browser. Restricting the API is what matters.
   - Save.
5. Paste it into `.env.local` (and **Ctrl+S**):
   ```
   YOUTUBE_API_KEY=your-key-here
   ```
   It has **no** `NEXT_PUBLIC_` prefix. Never paste it in chat or in browser code.

### 2. Create the table in Supabase

Supabase → **SQL Editor** → New query → paste all of
`supabase/migrations/20261203000000_dish_videos.sql` → **Run**.

(If you have not yet run `20261202000000_accounts_and_activity.sql`, run that
one first, in a separate query.)

### 3. Find candidates

```
pnpm videos:find -- --dry-run --limit 3     # try it: prints results, saves nothing
pnpm videos:find                            # every dish without an approved video
pnpm videos:find -- --dish jollof-rice      # one dish
```

Each dish costs about 101 of your 10,000 free daily quota units, so about
95 dishes a day. When your recipe API brings thousands of dishes, request a
higher quota: Google Cloud → **IAM & Admin → Quotas**, or the YouTube API
audit and quota extension form. It is free but takes a few days and needs
the privacy/terms wording (already on the site).

### 4. Approve videos — the review page

**Status (2026-12-08):** the finder has run. There are 69 candidates for all
16 recipes (2–5 each) waiting for review.

One-time setup:

1. In `.env.local` (and Vercel → Environment Variables), add your email:
   `ADMIN_EMAILS=you@example.com` (several: separate them with commas).
2. Restart `pnpm dev` (or redeploy on Vercel).

Then:

1. Sign in on the site with that email (Google or email code).
2. Open **`/admin/videos`** (e.g. `https://culinaglobe.vercel.app/admin/videos`).
3. Each recipe lists its videos. Press **play** to watch one on the page. Check:
   - Is it really this dish, cooked the way people in its country cook it?
   - Is it safe? No raw-chicken shortcuts, no dangerous oil handling.
   - Is it free of anything offensive, and is the sound and picture clear?
4. Click **Approve**, **Reject**, or **Make main video** (approves it and makes
   it the one shown first). The recipe page updates straight away.
5. Open the recipe page to see the result: the player, chapters list,
   captions, and creator credit.

Security of the review page:

- Signed out: you are sent to sign in. Signed in with an email that is not in
  `ADMIN_EMAILS`: the page answers **404**, so it does not even admit it exists.
- Every button press is checked again on the server: admin email, an email
  confirmed by Supabase, and an account that is not banned. Calling the action
  from a script without a staff session does nothing.
- The secret key is only used on the server. The page is never cached by the
  app's offline mode, and search engines are told not to index it.

You can still use Supabase → **Table Editor** → `dish_videos` instead:
set `status` to `approved`. The site then updates within an hour.

### 5. Keep the data fresh (YouTube policy)

Run once a week, or schedule it:

```
pnpm videos:refresh
```

To automate it later, use a GitHub Action or a Vercel Cron Job calling the
same code. Ask me when you want it scheduled.

### 6. Vercel

Add `YOUTUBE_API_KEY` to Vercel → Project → Settings → Environment Variables
only if you later run the finder on Vercel (e.g. a cron job). The website
itself does not need it; it only reads approved rows from Supabase.

---

## Rules worth knowing (YouTube API Services Developer Policies)

- Embed with YouTube's player; do not hide or cover its controls, branding or ads.
- Do not change a video's title or attribute it to anyone but its creator.
  The page credits the channel.
- The privacy notice must say we use YouTube API Services and link to Google's
  Privacy Policy; the terms must link to YouTube's Terms. **Done.**
- Stored API data must be refreshed or deleted within 30 days. **Done** by `videos:refresh`.
- Do not autoplay with sound, and do not count views artificially.

## Edge cases handled

- **No approved video:** the recipe's own video URL is used if it has one,
  otherwise "Video coming soon". The written steps stand alone.
- **Video deleted or embedding switched off after approval:** removed at the
  next refresh. Until then, YouTube shows "Video unavailable" in the player.
- **Blocked in the viewer's country:** YouTube shows its own message.
  Videos blocked in _all_ launch countries are never suggested.
- **Shorts, live streams, mukbangs, reaction videos, other dishes with similar names:** filtered out.
- **Descriptions with malformed timestamps:** no chapter list. This follows
  YouTube's rules, so the list always matches the player's own chapters.
- **Quota used up mid-run:** the script stops with a clear message; run it again tomorrow.
- **Re-running the finder** never un-approves or duplicates anything.
