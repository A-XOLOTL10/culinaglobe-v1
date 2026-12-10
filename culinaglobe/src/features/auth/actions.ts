'use server';

import { headers } from 'next/headers';
import { z } from 'zod';
import { SITE } from '@/config/site';
import { safeNextPath } from '@/lib/auth/redirect';
import { checkAccountEligibility } from '@/lib/compliance/accountAge';
import { toCountryCode } from '@/lib/geo/countries';
import { clientIp, createRateLimiter } from '@/lib/security/rateLimit';
import {
  destinationAfterSignIn,
  getAdminSupabase,
  getServerSupabase,
  getSignedInUserId,
} from './supabaseServer';

/**
 * Server Actions for signing in and managing an account.
 *
 * Next.js checks that every Server Action call comes from this site (Origin
 * vs Host), so these cannot be triggered from another website. Every input
 * is validated here again — the browser's checks are only for convenience.
 */

export type ActionResult<T = object> =
  ({ ok: true } & T) | { ok: false; message: string; field?: string };

const EmailSchema = z.email().max(254);
const CodeSchema = z.string().regex(/^\d{6,10}$/, 'The code is the 6-digit number in the email.');
const CaptchaSchema = z
  .string()
  .max(4096)
  .regex(/^[\w.-]+$/)
  .optional();

// Per server instance (see lib/security/rateLimit.ts): 10 code requests per
// IP and 5 per email address every 15 minutes, plus 30 code checks per IP.
const codesPerIp = createRateLimiter({ limit: 10, windowMs: 15 * 60_000 });
const codesPerEmail = createRateLimiter({ limit: 5, windowMs: 15 * 60_000 });
const checksPerIp = createRateLimiter({ limit: 30, windowMs: 15 * 60_000 });

async function siteOrigin(): Promise<string> {
  const h = await headers();
  const origin = h.get('origin');
  return origin && /^https?:\/\/[^/\s]+$/.test(origin) ? origin : SITE.url;
}

function friendlyAuthError(message: string, status?: number): string {
  if (status === 429 || /rate limit|too many/i.test(message)) {
    return 'Too many codes asked for. Please wait a minute, then try again.';
  }
  if (/expired|invalid|token/i.test(message)) {
    return 'That code is wrong or has expired. Check the newest email, or send a new code.';
  }
  if (/signups? not allowed|signup is disabled/i.test(message)) {
    return 'New accounts are paused right now. Please try again later.';
  }
  return 'Something went wrong. Please try again.';
}

// ── Email code ──────────────────────────────────────────────────────────────

/**
 * Send a one-time code to the email address. The same call signs up a new
 * person and signs in an existing one — there is no separate "register".
 */
export async function sendEmailCode(input: {
  email: string;
  next?: string;
  captchaToken?: string;
}): Promise<ActionResult> {
  const email = EmailSchema.safeParse(input.email?.trim().toLowerCase());
  if (!email.success) {
    return { ok: false, field: 'email', message: 'Please enter a valid email address.' };
  }
  const captcha = CaptchaSchema.safeParse(input.captchaToken);
  if (!captcha.success) return { ok: false, message: 'Please refresh the page and try again.' };

  // Slow down scripts before they reach Supabase (which has its own limits).
  const ip = clientIp(await headers());
  if (!codesPerIp.hit(ip) || !codesPerEmail.hit(email.data)) {
    return { ok: false, message: friendlyAuthError('rate limit', 429) };
  }

  const supabase = await getServerSupabase();
  if (!supabase) return { ok: false, message: 'Sign-in is not available yet.' };

  const next = safeNextPath(input.next);
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: {
      shouldCreateUser: true,
      // Checked by Supabase when its CAPTCHA protection is on (see captcha.ts).
      ...(captcha.data ? { captchaToken: captcha.data } : {}),
      // Used only if someone taps the link in the email instead of typing the code.
      emailRedirectTo: `${await siteOrigin()}/auth/confirm?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) {
    console.error('[auth] signInWithOtp failed', error.status, error.message);
    return { ok: false, message: friendlyAuthError(error.message, error.status) };
  }
  return { ok: true };
}

/** Check the code. On success the session cookies are set on this response. */
export async function verifyEmailCode(input: {
  email: string;
  code: string;
  next?: string;
}): Promise<ActionResult<{ redirectTo: string }>> {
  const email = EmailSchema.safeParse(input.email?.trim().toLowerCase());
  const code = CodeSchema.safeParse(input.code?.replace(/\s/g, ''));
  if (!email.success)
    return { ok: false, field: 'email', message: 'Please enter your email again.' };
  if (!code.success) return { ok: false, field: 'code', message: code.error.issues[0]!.message };

  // Stops a script guessing codes quickly (Supabase also expires codes).
  if (!checksPerIp.hit(clientIp(await headers()))) {
    return { ok: false, field: 'code', message: 'Too many tries. Please wait a few minutes.' };
  }

  const supabase = await getServerSupabase();
  if (!supabase) return { ok: false, message: 'Sign-in is not available yet.' };

  const { data, error } = await supabase.auth.verifyOtp({
    email: email.data,
    token: code.data,
    type: 'email',
  });
  if (error || !data.user) {
    return {
      ok: false,
      field: 'code',
      message: friendlyAuthError(error?.message ?? 'invalid', error?.status),
    };
  }
  const next = safeNextPath(input.next);
  return { ok: true, redirectTo: await destinationAfterSignIn(supabase, data.user.id, next) };
}

// ── Age gate ────────────────────────────────────────────────────────────────

/**
 * The one-time age check after a first sign-in. The minimum age is the
 * strictest of the country the person picks and the country their
 * connection comes from. The date of birth is checked and then discarded —
 * only "passed" (and when) is stored.
 */
export async function confirmAge(input: {
  dateOfBirth: string;
  country: string;
  next?: string;
}): Promise<ActionResult<{ redirectTo: string }>> {
  const supabase = await getServerSupabase();
  const userId = await getSignedInUserId(supabase);
  if (!supabase || !userId) return { ok: false, message: 'Please sign in again.' };

  const country = toCountryCode(input.country);
  if (!country) return { ok: false, field: 'country', message: 'Please choose your country.' };

  const detected = toCountryCode((await headers()).get('x-vercel-ip-country'));
  const result = checkAccountEligibility({
    dateOfBirth: input.dateOfBirth ?? '',
    countries: [country, detected],
  });

  if (!result.ok && result.reason === 'invalid_date') {
    return { ok: false, field: 'dateOfBirth', message: 'Please enter a real date of birth.' };
  }

  const admin = getAdminSupabase();
  if (!admin) return { ok: false, message: 'Accounts are not fully set up yet. Please try later.' };

  if (!result.ok) {
    // Under age: end every session first (deleting a user does not cancel
    // tokens already issued), then remove the account completely.
    await supabase.auth.signOut({ scope: 'global' });
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) console.error('[auth] could not delete under-age account', error.message);
    return { ok: true, redirectTo: `/sign-in?error=age&min=${result.minimumAge}` };
  }

  const { error } = await admin
    .from('profiles')
    .update({
      age_confirmed_at: new Date().toISOString(),
      minimum_age: result.minimumAge,
      country_code: country,
    })
    .eq('id', userId);
  if (error) {
    console.error('[auth] could not save age check', error.message);
    return { ok: false, message: 'We could not save that. Please try again.' };
  }
  return { ok: true, redirectTo: safeNextPath(input.next) };
}

// ── Account ─────────────────────────────────────────────────────────────────

const NameSchema = z
  .string()
  .trim()
  .min(1, 'Please enter a name.')
  .max(80, 'Keep it under 80 characters.');

export async function updateDisplayName(input: { name: string }): Promise<ActionResult> {
  const name = NameSchema.safeParse(input.name);
  if (!name.success) return { ok: false, field: 'name', message: name.error.issues[0]!.message };
  const supabase = await getServerSupabase();
  const userId = await getSignedInUserId(supabase);
  if (!supabase || !userId) return { ok: false, message: 'Please sign in again.' };
  // Runs as the user: Row Level Security allows only their own row.
  const { error } = await supabase
    .from('profiles')
    .update({ display_name: name.data })
    .eq('id', userId);
  return error ? { ok: false, message: 'Could not save your name.' } : { ok: true };
}

/**
 * Delete the account and everything stored with it on the server (profile,
 * visit sessions and activity — the database removes them with the user).
 * Data on the device (saved recipes, food profile) is cleared by the page.
 */
export async function deleteAccount(input: { confirm: string }): Promise<ActionResult> {
  if (input.confirm !== 'DELETE') {
    return { ok: false, field: 'confirm', message: 'Type DELETE in capitals to confirm.' };
  }
  const supabase = await getServerSupabase();
  const userId = await getSignedInUserId(supabase);
  const admin = getAdminSupabase();
  if (!supabase || !userId || !admin) return { ok: false, message: 'Please sign in again.' };

  // Sign out everywhere FIRST: deleting a user does not cancel tokens that
  // were already issued, so other devices would otherwise stay signed in
  // until their token expired.
  await supabase.auth.signOut({ scope: 'global' });
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error('[auth] account deletion failed', error.message);
    return {
      ok: false,
      message: 'You were signed out, but the account could not be deleted. Sign in and try again.',
    };
  }
  return { ok: true };
}
