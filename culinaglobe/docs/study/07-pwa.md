# 07. The installable app (PWA)

A Progressive Web App is the website, installed to the home screen, opening in its own
window without browser bars. There is one codebase: no App Store build.

## 1. The three ingredients

| Piece            | File                                                                       | Role                                                                                                                                       |
| ---------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Web app manifest | [src/app/manifest.ts](../../src/app/manifest.ts) → `/manifest.webmanifest` | Name, icons (incl. Android _maskable_), `display: 'standalone'`, `start_url` and `scope` `/`, shortcuts to Recipes / Saved / Shopping list |
| Service worker   | [public/sw.js](../../public/sw.js)                                         | Caching and offline (strategies in [04-algorithms.md §16](04-algorithms.md))                                                               |
| HTTPS            | Vercel                                                                     | Browsers only allow service workers on secure origins                                                                                      |

## 2. Service worker lifecycle

```
register('/sw.js', { scope: '/', updateViaCache: 'none' })   (production only, after page load)
   │
install   → cache /offline → skipWaiting()       (new version takes over without waiting)
activate  → delete caches starting "cg-" that are not the current VERSION → clients.claim()
fetch     → route by request type (network-first pages, cache-first assets, SWR images,
            never-cache personal paths)
```

- `sw.js` is served with `Cache-Control: no-cache, no-store` (in `next.config.ts`), and
  registered with `updateViaCache: 'none'`, so a new release is picked up on the next
  visit. A stale worker serving old pages forever is the classic PWA bug.
- To drop every old cache: bump `VERSION` in `sw.js`.
- `sw.js` gets its own strict CSP: `default-src 'self'; script-src 'self'`.
- Registered only in production, so development never serves cached pages.

## 3. Install flow

Browsers differ, so [lib/pwa/install.ts](../../src/lib/pwa/install.ts) `installPathFor` picks one of three paths:

| Path     | When                                                                        | What the user sees                                     |
| -------- | --------------------------------------------------------------------------- | ------------------------------------------------------ |
| `prompt` | Chrome / Edge / Android fired `beforeinstallprompt`                         | "Install app" → the browser's native install dialog    |
| `ios`    | iPhone or iPad (iPadOS says "Macintosh", so: Mac UA + `maxTouchPoints > 1`) | Three steps: Share (or •••) → Add to Home Screen → Add |
| `none`   | Already installed, in-app browser (Instagram etc.), or unsupported          | Nothing                                                |

**Capturing the prompt.** `beforeinstallprompt` fires **once, early**, often before React
has mounted. [installStore.ts](../../src/features/pwa/installStore.ts) therefore listens at
**module load**, calls `preventDefault()` (stops the browser's own mini-bar), and keeps
the event. `promptInstall()` later calls `event.prompt()` and reads `userChoice`. The
event can be used only once, so it is cleared afterwards. `appinstalled` records an
`app_installed` activity event (with consent).

**Where it is offered** ([InstallSheet.tsx](../../src/features/pwa/InstallSheet.tsx)):

- a **"Get the app"** pill in the header ("App" on phones), visible whenever a path exists;
- a footer link;
- an **automatic offer** once per visit: after 5 s for signed-in users, 25 s for guests;
  never over the sign-up pop-up; never on sign-in, legal, admin or offline pages;
  "Not now" snoozes it for 3 days (stored in IndexedDB).

It is a bottom sheet on phones and a corner card on desktop, with a reduced-motion
variant of the slide-in animation.

## 4. Detecting "running as the app"

```ts
matchMedia('(display-mode: standalone)').matches || // Android, desktop
  navigator.standalone === true; // iOS Safari
```

Exposed through `useSyncExternalStore` (server snapshot `false`), so server and first
client render agree and React does not warn about hydration.

## 5. App sign-in gate and tracking

- In the installed app, signed-out users are sent to sign-in on every page except
  sign-in, welcome, auth, offline and the legal pages (`appPageNeedsAccount`).
  The sign-in page then says "Welcome to the app".
- **Why:** an install was anonymous before, so there was no way to know who used the app.
  Now every app user is a known account.
- `app_opened` is recorded once per browser session (a `sessionStorage` flag) when the app runs standalone.
- Reports: `admin.app_users` (install time, first and last open, visits in 30 days,
  usual device and OS) and `admin.app_daily` (installs, app visits, app users per day).

## 6. Offline behaviour

| Situation                       | Result                                           |
| ------------------------------- | ------------------------------------------------ |
| Page opened before, now offline | Cached copy (query string ignored when matching) |
| Page never opened, offline      | `/offline` page                                  |
| Saved recipes, shopping list    | Work fully: they live in localStorage            |
| Sign-in, account, admin, API    | Need the network (never cached, by design)       |
| Images seen before              | From cache                                       |

## 7. Known limits

- iOS has no install prompt API; the steps sheet is the only option.
- OAuth redirects inside an installed iOS app can open Safari; test on a real device.
  The email code always works.
- iOS may clear a PWA's storage after weeks of not being used; the account copy of the
  kitchen restores it at the next sign-in.
