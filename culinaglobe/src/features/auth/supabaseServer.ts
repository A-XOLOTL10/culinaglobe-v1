import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { authConfigured, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config';

/**
 * Supabase for Server Components, Server Actions and Route Handlers, acting
 * AS the signed-in user (Row Level Security applies). Reads and writes the
 * session cookies.
 */
export async function getServerSupabase(): Promise<SupabaseClient | null> {
  if (!authConfigured) return null;
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Server Components cannot set cookies. That is fine: the proxy
          // (src/proxy.ts) refreshes the session on the next request.
        }
      },
    },
  });
}

/**
 * The signed-in user's id, verified. getClaims() checks the token's signature
 * (locally, with Supabase's published keys) — never trust getSession() on the
 * server, which only decodes the cookie.
 */
export async function getSignedInUserId(supabase: SupabaseClient | null): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getClaims();
  if (error) return null;
  const sub = data?.claims?.sub;
  return typeof sub === 'string' ? sub : null;
}

/**
 * Supabase with the SECRET key: bypasses Row Level Security. Server only —
 * the `server-only` import above makes the build fail if this file is ever
 * pulled into browser code. Use it for exactly three things: recording
 * activity, passing the age gate, and deleting an account.
 */
export function getAdminSupabase(): SupabaseClient | null {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!SUPABASE_URL || !secret) return null;
  return createClient(SUPABASE_URL, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/**
 * Where to send someone straight after they sign in: the age check if they
 * have not passed it yet, otherwise where they were going.
 */
export async function destinationAfterSignIn(
  supabase: SupabaseClient,
  userId: string,
  next: string,
): Promise<string> {
  const { data, error } = await supabase
    .from('profiles')
    .select('age_confirmed_at')
    .eq('id', userId)
    .maybeSingle();
  // If the profiles table is not there yet (migration not run), do not lock
  // people out — let them in and log it.
  if (error) {
    console.error('[auth] profile lookup failed', error.message);
    return next;
  }
  if (!data?.age_confirmed_at) return `/welcome?next=${encodeURIComponent(next)}`;
  return next;
}
