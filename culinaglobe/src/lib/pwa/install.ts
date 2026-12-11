import { QUIET_PATHS } from '@/lib/auth/gate';

/**
 * Installing CulinaGlobe as an app (PWA): which install path a browser has,
 * and when to offer it.
 *
 *   'prompt'  Chrome / Edge / Samsung Internet / Android: a real one-tap
 *             install dialog (the browser's `beforeinstallprompt` event).
 *   'ios'     iPhone / iPad: no install button exists for websites; the
 *             person taps Share → "Add to Home Screen". We show the steps.
 *   'none'    Firefox desktop, in-app browsers (Instagram, TikTok…), or
 *             already installed: say nothing.
 */
export type InstallPath = 'prompt' | 'ios' | 'none';

export function installPathFor(input: {
  userAgent: string;
  maxTouchPoints: number;
  standalone: boolean;
  hasPromptEvent: boolean;
  inAppBrowser: boolean;
}): InstallPath {
  if (input.standalone || input.inAppBrowser) return 'none';
  if (input.hasPromptEvent) return 'prompt';
  const ua = input.userAgent;
  // iPadOS reports itself as a Mac; touch support gives it away.
  const isIos = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && input.maxTouchPoints > 1);
  return isIos ? 'ios' : 'none';
}

/** Wait this long on the site before offering the app (signed-in / guests). */
export const OFFER_AFTER_MS_SIGNED_IN = 5_000;
export const OFFER_AFTER_MS_GUEST = 25_000;
/** "Not now" on the install offer hides it for 3 days. */
export const OFFER_SNOOZE_MS = 3 * 86_400_000;

export interface OfferInput {
  path: InstallPath;
  pathname: string;
  signedIn: boolean;
  /** The sign-up dialog is open — never stack two pop-ups. */
  otherDialogOpen: boolean;
  shownThisVisit: boolean;
  snoozedAt: number | null;
  msOnSite: number;
  now: number;
}

/** Once per visit, never over another pop-up or on sign-in/legal pages. */
export function shouldOfferInstall(i: OfferInput): boolean {
  if (i.path === 'none' || i.otherDialogOpen || i.shownThisVisit) return false;
  if (QUIET_PATHS.test(i.pathname)) return false;
  if (i.snoozedAt !== null && i.now - i.snoozedAt < OFFER_SNOOZE_MS) return false;
  return i.msOnSite >= (i.signedIn ? OFFER_AFTER_MS_SIGNED_IN : OFFER_AFTER_MS_GUEST);
}
