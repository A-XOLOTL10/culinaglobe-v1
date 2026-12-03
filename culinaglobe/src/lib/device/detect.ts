import { UAParser } from 'ua-parser-js';

/**
 * What device and browser a visitor is on, from the User-Agent header.
 *
 * Used for two things:
 *   1. Which sign-in buttons to show. Google refuses to sign people in inside
 *      the built-in browsers of apps like Instagram, Facebook and TikTok
 *      (error "disallowed_useragent"), so there we hide the Google button and
 *      offer the email code instead. "Sign in with Apple" is shown on Apple
 *      devices, where people expect it.
 *   2. The device columns of a visit session (phone / tablet / desktop).
 *
 * ua-parser-js is pinned to v1 on purpose: v1 is MIT-licensed, v2 is AGPL.
 */

export type DeviceType = 'mobile' | 'tablet' | 'desktop' | 'tv' | 'other' | 'unknown';

export interface DeviceInfo {
  deviceType: DeviceType;
  os: string | null;
  browser: string | null;
  isAppleDevice: boolean;
  isAndroid: boolean;
  /** Name of the app whose built-in browser this is, e.g. "Instagram". */
  inAppBrowser: string | null;
}

/** Built-in app browsers. Order matters only for the name we show. */
const IN_APP_BROWSERS: ReadonlyArray<[name: string, pattern: RegExp]> = [
  ['Instagram', /Instagram/i],
  ['Facebook', /FBAN|FBAV|FB_IAB|FBIOS|FB4A/i],
  ['Messenger', /\bMessenger\b|FBMSG/i],
  ['TikTok', /musical_ly|TikTok|BytedanceWebview|ByteLocale/i],
  ['Snapchat', /Snapchat/i],
  ['LinkedIn', /LinkedInApp/i],
  ['X (Twitter)', /\bTwitter\b/i],
  ['Pinterest', /Pinterest/i],
  ['Threads', /Barcelona/i],
  ['WeChat', /MicroMessenger/i],
  ['LINE', /\bLine\//i],
  ['Telegram', /Telegram/i],
];

/** Android's generic in-app WebView marks itself with "; wv)". */
const ANDROID_WEBVIEW = /;\s*wv\)/i;

const MAX_UA_LENGTH = 512;

export function detectDevice(userAgent: string | null | undefined): DeviceInfo {
  const ua = (userAgent ?? '').slice(0, MAX_UA_LENGTH);
  if (!ua) {
    return {
      deviceType: 'unknown',
      os: null,
      browser: null,
      isAppleDevice: false,
      isAndroid: false,
      inAppBrowser: null,
    };
  }

  const parsed = new UAParser(ua).getResult();
  const osName = parsed.os.name ?? null;
  const isAndroid = osName === 'Android';
  // iPadOS 13+ reports itself as a Mac; treat both as Apple devices.
  const isAppleDevice = osName === 'iOS' || osName === 'Mac OS' || /iPhone|iPad|iPod/.test(ua);

  let inAppBrowser: string | null = null;
  for (const [name, pattern] of IN_APP_BROWSERS) {
    if (pattern.test(ua)) {
      inAppBrowser = name;
      break;
    }
  }
  if (!inAppBrowser && isAndroid && ANDROID_WEBVIEW.test(ua)) inAppBrowser = 'an app';

  return {
    deviceType: deviceTypeOf(parsed.device.type),
    os: osName,
    browser: parsed.browser.name ?? null,
    isAppleDevice,
    isAndroid,
    inAppBrowser,
  };
}

function deviceTypeOf(type: string | undefined): DeviceType {
  switch (type) {
    case 'mobile':
      return 'mobile';
    case 'tablet':
      return 'tablet';
    case 'smarttv':
      return 'tv';
    case 'console':
    case 'wearable':
    case 'embedded':
    case 'xr':
      return 'other';
    case undefined:
      // ua-parser leaves desktop browsers without a device type.
      return 'desktop';
    default:
      return 'other';
  }
}

export type SignInProvider = 'apple' | 'google';

export interface SignInOptions {
  /** Provider buttons to show, most fitting first. Email is always offered. */
  providers: SignInProvider[];
  /** Set when Google was hidden because this is an app's built-in browser. */
  blockedInApp: string | null;
}

/**
 * Which sign-in buttons this device should see.
 *
 *   - Google: everywhere except app built-in browsers (Google blocks them).
 *   - Apple: on iPhone, iPad and Mac, and only once it is switched on
 *     (`appleEnabled`) — the button must never lead to a dead end.
 *   - On Apple devices Apple goes first; everywhere else Google does.
 */
export function signInOptionsFor(device: DeviceInfo, appleEnabled: boolean): SignInOptions {
  const providers: SignInProvider[] = [];
  const google = device.inAppBrowser === null;
  const apple = appleEnabled && device.isAppleDevice;

  if (device.isAppleDevice) {
    if (apple) providers.push('apple');
    if (google) providers.push('google');
  } else {
    if (google) providers.push('google');
    if (apple) providers.push('apple');
  }
  return { providers, blockedInApp: device.inAppBrowser };
}
