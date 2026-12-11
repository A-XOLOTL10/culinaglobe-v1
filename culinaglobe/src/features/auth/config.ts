/**
 * Public auth settings. Every value here is safe in the browser: the
 * publishable key and the Google client id are designed to be public.
 * (NEXT_PUBLIC_ values must be read literally like this so Next can inline them.)
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '';
/** Turn on only after Apple is set up in Supabase → Authentication → Providers. */
export const APPLE_SIGN_IN_ENABLED = process.env.NEXT_PUBLIC_APPLE_SIGN_IN === 'on';

/**
 * Cloudflare Turnstile (bot check) site key — public by design. Set it only
 * together with Supabase → Authentication → Attack Protection → CAPTCHA
 * (Turnstile + the secret key); see docs/SECURITY.md. Empty = no bot check.
 */
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '';

/** False until Supabase keys are in the environment; the site then runs as before. */
export const authConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
