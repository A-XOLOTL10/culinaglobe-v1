/*
 * CulinaGlobe service worker — makes the installed app open fast and keep
 * working offline for pages you have already opened.
 *
 * Rules (deliberately few):
 *   - Only GET requests to this site. Supabase, YouTube, Google, analytics
 *     and every /api, /auth, /account, /welcome and /sign-in request go
 *     straight to the network and are NEVER stored (they are personal).
 *   - Pages: network first, so content is always fresh online; a saved copy
 *     (or the offline page) when there is no connection. At most 60 pages.
 *   - Build files (/_next/static — their names change with every release),
 *     icons and dish images: stored and served from the device.
 *   - Optimised images (/_next/image): served from the device, refreshed in
 *     the background. At most 150.
 *
 * Bump VERSION to drop every old cache on the next visit.
 */
const VERSION = 'v1';
const PAGES = `cg-pages-${VERSION}`;
const ASSETS = `cg-assets-${VERSION}`;
const IMAGES = `cg-images-${VERSION}`;
const OFFLINE_URL = '/offline';

const NEVER_CACHE = /^\/(api|auth|account|welcome|sign-in|api-docs|admin)(\/|$)/;
const PAGE_LIMIT = 60;
const IMAGE_LIMIT = 150;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PAGES)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: 'reload' })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('cg-') && ![PAGES, ASSETS, IMAGES].includes(k))
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGES);
  try {
    const response = await fetch(request);
    // Only keep ordinary, successful, non-personal pages.
    const cacheControl = response.headers.get('cache-control') || '';
    if (
      response.ok &&
      response.type === 'basic' &&
      !response.headers.get('set-cookie') &&
      !/no-store|private/.test(cacheControl)
    ) {
      cache.put(request, response.clone()).then(() => trim(PAGES, PAGE_LIMIT));
    }
    return response;
  } catch {
    return (
      (await cache.match(request, { ignoreSearch: true })) ||
      (await cache.match(OFFLINE_URL)) ||
      new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } })
    );
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(IMAGES);
  const hit = await cache.match(request);
  const refresh = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone()).then(() => trim(IMAGES, IMAGE_LIMIT));
      return response;
    })
    .catch(() => undefined);
  return hit || (await refresh) || new Response('', { status: 504 });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Supabase, YouTube, Google…
  if (NEVER_CACHE.test(url.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request));
  } else if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/brand/') ||
    url.pathname.startsWith('/images/')
  ) {
    event.respondWith(cacheFirst(request, ASSETS));
  } else if (url.pathname.startsWith('/_next/image')) {
    event.respondWith(staleWhileRevalidate(request));
  }
  // Everything else (RSC data, manifest, etc.): the browser's normal behaviour.
});
