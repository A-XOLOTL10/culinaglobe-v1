import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { APPLE_SIGN_IN_ENABLED, authConfigured } from '@/features/auth/config';
import { getServerSupabase, getSignedInUserId } from '@/features/auth/supabaseServer';
import { SignInPanel } from '@/features/auth/components/SignInPanel';
import { safeNextPath } from '@/lib/auth/redirect';
import { detectDevice, signInOptionsFor } from '@/lib/device/detect';

export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  oauth: 'Sign-in was cancelled or did not finish. Please try again.',
  link: 'That sign-in link has expired or was already used. Ask for a new code below.',
};

export default async function SignInPage(props: PageProps<'/sign-in'>) {
  const search = await props.searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const next = safeNextPath(one(search.next));

  // Already signed in? Go straight on.
  const supabase = await getServerSupabase();
  if (await getSignedInUserId(supabase)) redirect(next);

  // Decide the buttons on the server, from the real User-Agent, so the right
  // ones are in the first paint — no flicker, no layout shift.
  const device = detectDevice((await headers()).get('user-agent'));
  const options = signInOptionsFor(device, APPLE_SIGN_IN_ENABLED);

  const errorKey = one(search.error);
  const minAge = Number(one(search.min));
  const error =
    errorKey === 'age'
      ? `CulinaGlobe accounts in your country need you to be at least ${
          Number.isInteger(minAge) && minAge > 0 ? minAge : 'older'
        }. We did not keep any of your details. You can still browse and cook without an account.`
      : errorKey
        ? (ERRORS[errorKey] ?? null)
        : null;

  return (
    <div className="mx-auto max-w-md px-4 py-8 sm:py-12">
      {authConfigured ? (
        <SignInPanel
          providers={options.providers}
          blockedInApp={options.blockedInApp}
          isAndroid={device.isAndroid}
          isAppleDevice={device.isAppleDevice}
          next={next}
          error={error}
        />
      ) : (
        <p className="text-text-muted">Sign-in is not available yet.</p>
      )}
    </div>
  );
}
