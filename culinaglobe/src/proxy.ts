import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { authConfigured, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/features/auth/config';
import { needsSignIn } from '@/lib/auth/redirect';

/**
 * Runs before every page request (Next 16 "proxy", formerly middleware).
 *
 *   1. Keeps the sign-in session fresh: if the access token has expired,
 *      Supabase swaps the refresh token for a new one and the new cookies go
 *      out on this response. Without this, server-rendered pages would see a
 *      signed-in user as signed out after an hour.
 *   2. Sends signed-out visitors from /account and /welcome to /sign-in.
 *
 * Fast path: a visitor with no Supabase cookie on a public page costs nothing
 * — no network call, no token work. Static recipe pages stay static.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!authConfigured) return response;

  const path = request.nextUrl.pathname;
  const hasSession = request.cookies.getAll().some((c) => c.name.startsWith('sb-'));
  if (!hasSession && !needsSignIn(path)) return response;

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, cacheHeaders) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
        // Responses that refresh a session must never be cached by a CDN.
        for (const [key, value] of Object.entries(cacheHeaders ?? {})) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Verifies the token (and refreshes it if needed). Do not put code between
  // createServerClient and this call.
  const { data } = await supabase.auth.getClaims();
  const signedIn = typeof data?.claims?.sub === 'string';

  if (!signedIn && needsSignIn(path)) {
    const url = request.nextUrl.clone();
    url.pathname = '/sign-in';
    url.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: [
    // Everything except build assets, images, icons and the API docs JSON.
    '/((?!_next/static|_next/image|api/openapi\\.json|brand/|icons/|images/|sw\\.js|manifest\\.webmanifest|favicon\\.ico|icon\\.png|apple-icon\\.png|.*\\.(?:png|jpg|jpeg|gif|webp|avif|svg|ico|txt|xml|webmanifest)$).*)',
  ],
};
