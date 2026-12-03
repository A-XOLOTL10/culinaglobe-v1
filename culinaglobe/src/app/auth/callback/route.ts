import { NextResponse, type NextRequest } from 'next/server';
import { safeNextPath } from '@/lib/auth/redirect';
import { destinationAfterSignIn, getServerSupabase } from '@/features/auth/supabaseServer';

/**
 * Google and Apple send people back here after they approve sign-in.
 * Supabase uses PKCE: the one-time `code` in the URL is only exchangeable by
 * the browser that started the sign-in (it holds the matching verifier in a
 * cookie), so a stolen callback URL is useless.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNextPath(url.searchParams.get('next'));
  const code = url.searchParams.get('code');
  const failed = new URL(`/sign-in?error=oauth&next=${encodeURIComponent(next)}`, url.origin);

  if (!code) {
    // The person pressed "Cancel" at Google/Apple, or the provider sent an error.
    if (url.searchParams.get('error')) {
      console.warn('[auth] provider returned', url.searchParams.get('error'));
    }
    return NextResponse.redirect(failed);
  }

  const supabase = await getServerSupabase();
  if (!supabase) return NextResponse.redirect(failed);

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    console.error('[auth] code exchange failed', error?.message);
    return NextResponse.redirect(failed);
  }

  const destination = await destinationAfterSignIn(supabase, data.user.id, next);
  return NextResponse.redirect(new URL(destination, url.origin));
}
