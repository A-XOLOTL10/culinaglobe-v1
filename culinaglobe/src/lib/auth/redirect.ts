/**
 * Where to send someone after they sign in.
 *
 * `?next=` comes from the URL, so it is attacker-controlled. Only same-site
 * paths are allowed: `//evil.com`, `/\evil.com`, `https://…` and anything
 * with control characters fall back to the home page. Without this, a link
 * like /sign-in?next=https://evil.com would bounce a freshly signed-in user
 * to a look-alike site (an "open redirect").
 */
export function safeNextPath(next: string | null | undefined, fallback = '/'): string {
  if (!next || next.length > 300) return fallback;
  if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return fallback;
  // Never send someone back into the auth flow itself.
  if (/^\/(sign-in|auth)(\/|$|\?)/.test(next)) return fallback;
  return next;
}

/** Pages that need a signed-in user. The proxy sends others to /sign-in. */
export const SIGNED_IN_ONLY = ['/account', '/welcome', '/admin'] as const;

export function needsSignIn(pathname: string): boolean {
  return SIGNED_IN_ONLY.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
