import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isAdminEmail, parseAdminEmails } from '@/lib/auth/admin';
import {
  getAdminSupabase,
  getServerSupabase,
  getSignedInUserId,
} from '@/features/auth/supabaseServer';

export interface AdminContext {
  /** Secret-key client: bypasses Row Level Security. Server only. */
  db: SupabaseClient;
  email: string;
}

/**
 * The gate for every staff page and staff action. Returns null unless ALL of:
 *   1. the session cookie holds a valid, signed Supabase token (getClaims);
 *   2. Supabase itself (secret key) confirms the account exists and its
 *      email is confirmed — the token's own claims are not trusted for this;
 *   3. that email is in ADMIN_EMAILS (server-only variable).
 *
 * Call it in the page AND again in every Server Action: an action is a public
 * endpoint, and anyone can call it directly, whatever the page shows.
 */
export async function requireAdmin(): Promise<AdminContext | null> {
  const admins = parseAdminEmails(process.env.ADMIN_EMAILS);
  if (admins.size === 0) return null;

  const userId = await getSignedInUserId(await getServerSupabase());
  if (!userId) return null;
  const db = getAdminSupabase();
  if (!db) return null;

  const { data, error } = await db.auth.admin.getUserById(userId);
  const user = data?.user;
  if (error || !user?.email || !user.email_confirmed_at) return null;
  if (user.banned_until && new Date(user.banned_until) > new Date()) return null;
  if (!isAdminEmail(user.email, admins)) return null;
  return { db, email: user.email };
}
