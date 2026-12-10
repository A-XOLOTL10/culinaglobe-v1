import { NextResponse, type NextRequest } from 'next/server';
import { HeartbeatSchema, MAX_HEARTBEAT_BYTES } from '@/lib/activity/events';
import { apiError, issuesFrom, API_ERROR_STATUS, type ApiErrorCode } from '@/lib/api/envelope';
import {
  CONSENT_COOKIE,
  SESSION_COOKIE,
  SESSION_IDLE_SECONDS,
  VISITOR_COOKIE,
  VISITOR_MAX_AGE,
  isUuid,
  parseConsent,
  readSessionCookie,
  sessionCookieValue,
} from '@/lib/consent/consent';
import { detectDevice } from '@/lib/device/detect';
import { toCountryCode } from '@/lib/geo/countries';
import { clientIp, createRateLimiter } from '@/lib/security/rateLimit';
import {
  getAdminSupabase,
  getServerSupabase,
  getSignedInUserId,
} from '@/features/auth/supabaseServer';

/**
 * POST /api/activity — one heartbeat from the browser (see lib/activity/events.ts
 * and the OpenAPI document at /api/openapi.json).
 *
 * Trust nothing from the client:
 *   - same-site requests only (Origin must match);
 *   - body size capped, then validated field by field with zod;
 *   - the user id comes from the verified session cookie, never the body;
 *   - visitor and session ids live in httpOnly cookies the page cannot read;
 *   - the database clamps time to what really elapsed.
 */

const COOKIE_BASE = { httpOnly: true, sameSite: 'lax' as const, path: '/' };

function fail(code: ApiErrorCode, message: string, extra?: Parameters<typeof apiError>[2]) {
  return NextResponse.json(apiError(code, message, extra), { status: API_ERROR_STATUS[code] });
}

function sameSite(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  // sendBeacon from the same page sends Origin; a missing Origin is a
  // non-browser client, which has no business here either.
  if (!origin) return false;
  try {
    return new URL(origin).host === request.nextUrl.host;
  } catch {
    return false;
  }
}

// A tab sends a beat every few seconds at most; 120 a minute per IP leaves
// room for a busy household or office and stops a script flooding the table.
const beatsPerIp = createRateLimiter({ limit: 120, windowMs: 60_000 });

export async function POST(request: NextRequest) {
  if (!sameSite(request)) return fail('forbidden', 'Cross-site requests are not allowed.');
  if (!beatsPerIp.hit(clientIp(request.headers))) {
    return fail('rate_limited', 'Too many requests.');
  }

  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > MAX_HEARTBEAT_BYTES) return fail('payload_too_large', 'Body too large.');
  const raw = await request.text();
  if (raw.length > MAX_HEARTBEAT_BYTES) return fail('payload_too_large', 'Body too large.');

  // No consent → accept and drop. Answering 204 keeps old tabs quiet.
  if (parseConsent(request.cookies.get(CONSENT_COOKIE)?.value) !== 'all') {
    return new NextResponse(null, { status: 204 });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail('invalid_request', 'Body must be JSON.');
  }
  const parsed = HeartbeatSchema.safeParse(json);
  if (!parsed.success) {
    return fail('invalid_request', 'The heartbeat failed validation.', {
      issues: issuesFrom(parsed.error),
    });
  }
  const beat = parsed.data;

  const admin = getAdminSupabase();
  if (!admin) return new NextResponse(null, { status: 204 }); // tracking not set up yet

  const userId = await getSignedInUserId(await getServerSupabase());
  const existingVisitor = request.cookies.get(VISITOR_COOKIE)?.value;
  const visitorId = isUuid(existingVisitor) ? existingVisitor : crypto.randomUUID();
  const session = readSessionCookie(request.cookies.get(SESSION_COOKIE)?.value, userId ?? 'anon');
  const device = detectDevice(request.headers.get('user-agent'));

  const { error } = await admin.rpc('record_activity', {
    p_session_id: session.id,
    p_visitor_id: visitorId,
    p_user_id: userId,
    p_active_seconds: beat.activeSeconds,
    p_device_type: device.deviceType,
    p_os: device.os,
    p_browser: device.browser,
    p_country_code: toCountryCode(request.headers.get('x-vercel-ip-country')),
    p_entry_path: beat.entryPath ?? null,
    p_events: beat.events,
  });

  if (error) {
    // A session id from another visitor (or a deleted one) — start afresh
    // next time rather than failing forever.
    const response = fail('unavailable', 'Could not record activity.');
    response.cookies.delete(SESSION_COOKIE);
    console.error('[activity] record_activity failed', error.code, error.message);
    return response;
  }

  const response = new NextResponse(null, { status: 204 });
  const secure = request.nextUrl.protocol === 'https:';
  response.cookies.set(VISITOR_COOKIE, visitorId, {
    ...COOKIE_BASE,
    secure,
    maxAge: VISITOR_MAX_AGE,
  });
  // Rolling: each beat pushes the expiry 30 minutes out; silence ends the visit.
  response.cookies.set(SESSION_COOKIE, sessionCookieValue(session.id, userId ?? 'anon'), {
    ...COOKIE_BASE,
    secure,
    maxAge: SESSION_IDLE_SECONDS,
  });
  return response;
}

/** DELETE /api/activity — consent withdrawn: forget this browser. */
export async function DELETE(request: NextRequest) {
  if (!sameSite(request)) return fail('forbidden', 'Cross-site requests are not allowed.');
  const response = new NextResponse(null, { status: 204 });
  response.cookies.delete(VISITOR_COOKIE);
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
