import { describe, expect, it } from 'vitest';
import {
  OFFER_AFTER_MS_GUEST,
  OFFER_SNOOZE_MS,
  installPathFor,
  shouldOfferInstall,
  type OfferInput,
} from '../install';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPAD_AS_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

const base = { maxTouchPoints: 5, standalone: false, hasPromptEvent: false, inAppBrowser: false };

describe('install path', () => {
  it('one-tap install where the browser offers it', () => {
    expect(installPathFor({ ...base, userAgent: ANDROID, hasPromptEvent: true })).toBe('prompt');
  });
  it('"Add to Home Screen" steps on iPhone and iPad', () => {
    expect(installPathFor({ ...base, userAgent: IPHONE })).toBe('ios');
    expect(installPathFor({ ...base, userAgent: IPAD_AS_MAC })).toBe('ios');
    expect(installPathFor({ ...base, userAgent: IPAD_AS_MAC, maxTouchPoints: 0 })).toBe('none'); // a real Mac
  });
  it('nothing when installed, in an app browser, or not possible', () => {
    expect(installPathFor({ ...base, userAgent: IPHONE, standalone: true })).toBe('none');
    expect(installPathFor({ ...base, userAgent: IPHONE, inAppBrowser: true })).toBe('none');
    expect(installPathFor({ ...base, userAgent: ANDROID })).toBe('none'); // no prompt event (yet)
  });
});

describe('when to offer the app', () => {
  const now = 1_800_000_000_000;
  const offer: OfferInput = {
    path: 'prompt',
    pathname: '/recipes',
    signedIn: false,
    otherDialogOpen: false,
    shownThisVisit: false,
    snoozedAt: null,
    msOnSite: OFFER_AFTER_MS_GUEST,
    now,
  };

  it('after a short visit, sooner for signed-in people', () => {
    expect(shouldOfferInstall(offer)).toBe(true);
    expect(shouldOfferInstall({ ...offer, msOnSite: 10_000 })).toBe(false);
    expect(shouldOfferInstall({ ...offer, msOnSite: 6_000, signedIn: true })).toBe(true);
  });
  it('never over the sign-up pop-up, twice a visit, or on quiet pages', () => {
    expect(shouldOfferInstall({ ...offer, otherDialogOpen: true })).toBe(false);
    expect(shouldOfferInstall({ ...offer, shownThisVisit: true })).toBe(false);
    expect(shouldOfferInstall({ ...offer, pathname: '/sign-in' })).toBe(false);
    expect(shouldOfferInstall({ ...offer, path: 'none' })).toBe(false);
  });
  it('"Not now" hides it for 3 days', () => {
    expect(shouldOfferInstall({ ...offer, snoozedAt: now - 1000 })).toBe(false);
    expect(shouldOfferInstall({ ...offer, snoozedAt: now - OFFER_SNOOZE_MS - 1 })).toBe(true);
  });
});
