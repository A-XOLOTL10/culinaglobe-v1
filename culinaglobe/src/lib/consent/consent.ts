/**
 * Cookie consent.
 *
 *   essential — sign-in cookies and this choice itself. Always on; the site
 *               cannot work without them, so no consent is needed for them.
 *   all       — also measures time on site and which dishes are viewed
 *               (activity tracking), to improve CulinaGlobe and, later, ads.
 *
 * No choice yet means essential only: nothing is tracked until someone
 * presses "Accept".
 */
export type ConsentChoice = 'essential' | 'all';

export const CONSENT_COOKIE = 'cg_consent';
/** Random visitor id (analytics only). httpOnly, set by the server. */
export const VISITOR_COOKIE = 'cg_vid';
/** Current visit session (analytics only). httpOnly, set by the server. */
export const SESSION_COOKIE = 'cg_sid';

/** A year — the choice is asked again after that. */
export const CONSENT_MAX_AGE = 365 * 86_400;
/** Chrome caps cookie lifetime at 400 days. */
export const VISITOR_MAX_AGE = 395 * 86_400;
/** A visit ends after 30 minutes without activity. */
export const SESSION_IDLE_SECONDS = 30 * 60;

export function parseConsent(value: string | undefined | null): ConsentChoice | null {
  return value === 'all' || value === 'essential' ? value : null;
}

/** Read the consent choice from a raw `document.cookie` / Cookie header string. */
export function consentFromCookieHeader(header: string | null | undefined): ConsentChoice | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === CONSENT_COOKIE) return parseConsent(decodeURIComponent(rest.join('=')));
  }
  return null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}

/**
 * The session cookie holds `<session uuid>.<owner>`, where owner is the
 * signed-in user id or "anon". A different owner (someone signed in or out)
 * starts a new session, so one visit is never split across two people.
 */
export function readSessionCookie(
  value: string | undefined,
  owner: string,
): { id: string; isNew: boolean } {
  const [id, cookieOwner] = (value ?? '').split('.');
  if (isUuid(id) && cookieOwner === owner) return { id, isNew: false };
  return { id: crypto.randomUUID(), isNew: true };
}

export function sessionCookieValue(id: string, owner: string): string {
  return `${id}.${owner}`;
}
