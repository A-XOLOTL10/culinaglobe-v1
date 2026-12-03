import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { safeNextPath } from '@/lib/auth/redirect';
import { destinationAfterSignIn, getServerSupabase } from '@/features/auth/supabaseServer';

const ALLOWED_TYPES: readonly EmailOtpType[] = ['email', 'signup', 'magiclink', 'email_change'];

/**
 * The link in the sign-in email, for people who tap it instead of typing the
 * code. Two shapes arrive here:
 *
 *   ?token_hash=…&type=email  — from a customised email template (works on
 *                               any device).
 *   ?code=…                   — from Supabase's DEFAULT template, which goes
 *                               through Supabase first. PKCE: only works in
 *                               the browser that asked for the email.
 *
 * Free-plan projects on Supabase's built-in email cannot customise templates
 * (since June 2026), so the default `code` shape must work. See docs/STATUS.md.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNextPath(url.searchParams.get('next'));
  const failed = new URL(`/sign-in?error=link&next=${encodeURIComponent(next)}`, url.origin);

  const supabase = await getServerSupabase();
  if (!supabase) return NextResponse.redirect(failed);

  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') as EmailOtpType | null;
  const code = url.searchParams.get('code');

  let userId: string | null = null;
  if (tokenHash && type && ALLOWED_TYPES.includes(type)) {
    const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) userId = data.user?.id ?? null;
  } else if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) userId = data.user?.id ?? null;
  }

  if (!userId) return NextResponse.redirect(failed);
  const destination = await destinationAfterSignIn(supabase, userId, next);
  return NextResponse.redirect(new URL(destination, url.origin));
}
