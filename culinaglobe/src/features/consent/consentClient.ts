import { useSyncExternalStore } from 'react';
import {
  CONSENT_COOKIE,
  CONSENT_MAX_AGE,
  consentFromCookieHeader,
  type ConsentChoice,
} from '@/lib/consent/consent';
import { getBrowserSupabase } from '@/features/auth/supabaseBrowser';

const EVENT = 'cg:consent-change';

export function readConsent(): ConsentChoice | null {
  if (typeof document === 'undefined') return null;
  return consentFromCookieHeader(document.cookie);
}

/**
 * Save the choice: a first-party cookie (so the server can read it too), the
 * signed-in user's profile (so reports only count people who agreed), and —
 * when someone says no — ask the server to delete the tracking cookies.
 */
export async function saveConsent(choice: ConsentChoice): Promise<void> {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${CONSENT_COOKIE}=${choice}; Max-Age=${CONSENT_MAX_AGE}; Path=/; SameSite=Lax${secure}`;
  window.dispatchEvent(new Event(EVENT));

  if (choice === 'essential') {
    await fetch('/api/activity', { method: 'DELETE' }).catch(() => undefined);
  }

  const supabase = getBrowserSupabase();
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (userId) {
    await supabase
      .from('profiles')
      .update({ analytics_consent: choice === 'all', consent_updated_at: new Date().toISOString() })
      .eq('id', userId);
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}

/** The current choice; `undefined` during server render (unknown until hydrated). */
export function useConsent(): ConsentChoice | null | undefined {
  return useSyncExternalStore(subscribe, readConsent, () => undefined);
}
