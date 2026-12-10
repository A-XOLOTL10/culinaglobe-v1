'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { detectDevice } from '@/lib/device/detect';
import { useConsent } from '@/features/consent/consentClient';
import { GOOGLE_CLIENT_ID, authConfigured } from '../config';
import { getBrowserSupabase } from '../supabaseBrowser';
import { getCaptchaToken } from '../captcha';

interface GoogleId {
  initialize(config: Record<string, unknown>): void;
  prompt(): void;
  cancel(): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
const SKIP = /^\/(welcome|account|auth|api-docs)(\/|$)/;

async function sha256Hex(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function loadScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
    const script = existing ?? document.createElement('script');
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener('error', () => reject(new Error('gsi failed')), { once: true });
    if (!existing) {
      script.src = SCRIPT_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

/**
 * Google One Tap: the small "Continue as <name>" card Google shows in the
 * corner for people already signed in to Google in this browser. One tap
 * creates the account or signs in; returning users can be signed in
 * automatically (Google adds a cool-down after someone signs out, so it
 * never fights them).
 *
 * Loaded only when: a Google client id is configured, nobody is signed in,
 * this is not an app's built-in browser (Google blocks those), and either
 * the visitor accepted cookies or is on the sign-in page. Uses FedCM, the
 * browser-native sign-in prompt, where available.
 *
 * Security: a random nonce is hashed into Google's token and checked by
 * Supabase, so a token captured elsewhere cannot be replayed here.
 */
export function GoogleOneTap() {
  const pathname = usePathname();
  const router = useRouter();
  const consent = useConsent();

  useEffect(() => {
    if (!authConfigured || !GOOGLE_CLIENT_ID || SKIP.test(pathname)) return;
    if (consent !== 'all' && pathname !== '/sign-in') return;
    if (detectDevice(navigator.userAgent).inAppBrowser) return;
    const supabase = getBrowserSupabase();
    if (!supabase) return;

    let cancelled = false;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled || data.session) return;

      const nonce = crypto.randomUUID() + crypto.randomUUID();
      const hashedNonce = await sha256Hex(nonce);
      try {
        await loadScript();
      } catch {
        return; // blocked by an extension or offline — the buttons still work
      }
      if (cancelled || !window.google) return;

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        nonce: hashedNonce,
        use_fedcm_for_prompt: true,
        auto_select: true,
        cancel_on_tap_outside: true,
        itp_support: true,
        context: 'signin',
        callback: async (response: { credential?: string }) => {
          if (!response.credential) return;
          let captchaToken: string | undefined;
          try {
            captchaToken = await getCaptchaToken('google_one_tap');
          } catch {
            console.error('[auth] bot check failed; use the sign-in page instead');
            return;
          }
          const { error } = await supabase.auth.signInWithIdToken({
            provider: 'google',
            token: response.credential,
            nonce,
            ...(captchaToken ? { options: { captchaToken } } : {}),
          });
          if (error) {
            console.error('[auth] One Tap sign-in failed', error.message);
            return;
          }
          // The header's AccountButton sends first-timers to the age check.
          router.refresh();
        },
      });
      window.google.accounts.id.prompt();
    })();

    return () => {
      cancelled = true;
      window.google?.accounts.id.cancel();
    };
  }, [pathname, consent, router]);

  return null;
}
