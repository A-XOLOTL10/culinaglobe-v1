import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV === 'development';

/**
 * Content-Security-Policy without nonces (see Next's CSP guide). Nonces would
 * force every page to render dynamically and lose static generation, which is
 * the wrong trade for a read-mostly recipe site.
 *
 * frame-src is the important line: the ONLY iframes the browser will load are
 * the two video providers lib/media/video can produce, plus Google's sign-in
 * prompt. connect-src allows this project's Supabase (auth + database) and
 * nothing else external. Outside scripts: Google's sign-in and Cloudflare's
 * Turnstile bot check — nothing else can run.
 */
const supabaseOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').origin;
  } catch {
    return '';
  }
})();
const GOOGLE_GSI = 'https://accounts.google.com/gsi/';
// Cloudflare Turnstile, the bot check on sign-in (only used when its key is set).
const TURNSTILE = 'https://challenges.cloudflare.com';

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${GOOGLE_GSI}client ${TURNSTILE}${isDev ? " 'unsafe-eval'" : ''}`,
  `style-src 'self' 'unsafe-inline' ${GOOGLE_GSI}style`,
  "img-src 'self' blob: data: https:",
  "font-src 'self'",
  `connect-src 'self' ${supabaseOrigin} ${GOOGLE_GSI}${isDev ? ' ws: wss:' : ''}`,
  `frame-src https://www.youtube-nocookie.com https://player.vimeo.com https://accounts.google.com ${TURNSTILE}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  ...(isDev
    ? []
    : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      {
        // The service worker must always be re-checked, or an old version
        // could keep serving old pages after a release (Next.js PWA guide).
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  async redirects() {
    // Legal pages moved from /legal/<slug> to /<slug>. Permanent, so search
    // engines and the Google Cloud consent screen links follow along.
    return [{ source: '/legal/:slug', destination: '/:slug', permanent: true }];
  },
};

export default nextConfig;
