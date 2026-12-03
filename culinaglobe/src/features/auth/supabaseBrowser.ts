import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { authConfigured, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config';

let client: SupabaseClient | null = null;

/**
 * The Supabase client for browser code. One per tab. It keeps the session in
 * cookies (shared with the server) and refreshes the access token on its own
 * before it expires, so people stay signed in across visits.
 *
 * Returns null when Supabase is not configured, so callers degrade instead of crashing.
 */
export function getBrowserSupabase(): SupabaseClient | null {
  if (!authConfigured || typeof window === 'undefined') return null;
  client ??= createBrowserClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  return client;
}
