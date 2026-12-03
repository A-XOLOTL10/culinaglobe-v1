import { describe, expect, it } from 'vitest';
import { detectDevice, signInOptionsFor } from '../detect';

const UA = {
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  macSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  androidChrome:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  windowsChrome:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  ipad: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  instagramIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 335.0.0.24.84 (iPhone15,3; iOS 17_5; en_GB)',
  facebookAndroid:
    'Mozilla/5.0 (Linux; Android 13; SM-S918B Build/TP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/447.0.0.0.0;]',
  tiktok:
    'Mozilla/5.0 (Linux; Android 12; TECNO KG5) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/110.0 Mobile Safari/537.36 musical_ly_2023 BytedanceWebview/d8a21c6',
  androidWebView:
    'Mozilla/5.0 (Linux; Android 11; Infinix X6812; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/100.0 Mobile Safari/537.36',
};

describe('detectDevice', () => {
  it('reads phones, tablets and desktops', () => {
    expect(detectDevice(UA.iphoneSafari)).toMatchObject({
      deviceType: 'mobile',
      os: 'iOS',
      isAppleDevice: true,
      inAppBrowser: null,
    });
    expect(detectDevice(UA.androidChrome)).toMatchObject({
      deviceType: 'mobile',
      isAndroid: true,
      browser: 'Chrome',
    });
    expect(detectDevice(UA.windowsChrome)).toMatchObject({
      deviceType: 'desktop',
      os: 'Windows',
      isAppleDevice: false,
    });
    expect(detectDevice(UA.ipad).deviceType).toBe('tablet');
    expect(detectDevice(UA.macSafari).isAppleDevice).toBe(true);
  });

  it('spots app built-in browsers, where Google blocks sign-in', () => {
    expect(detectDevice(UA.instagramIos).inAppBrowser).toBe('Instagram');
    expect(detectDevice(UA.facebookAndroid).inAppBrowser).toBe('Facebook');
    expect(detectDevice(UA.tiktok).inAppBrowser).toBe('TikTok');
    expect(detectDevice(UA.androidWebView).inAppBrowser).toBe('an app');
    expect(detectDevice(UA.androidChrome).inAppBrowser).toBeNull();
  });

  it('copes with missing or absurd input', () => {
    expect(detectDevice(null).deviceType).toBe('unknown');
    expect(detectDevice('').deviceType).toBe('unknown');
    expect(() => detectDevice('x'.repeat(100_000))).not.toThrow();
  });
});

describe('signInOptionsFor', () => {
  it('Apple first on Apple devices, when Apple is switched on', () => {
    expect(signInOptionsFor(detectDevice(UA.iphoneSafari), true).providers).toEqual([
      'apple',
      'google',
    ]);
  });

  it('never shows Apple before it is configured', () => {
    expect(signInOptionsFor(detectDevice(UA.iphoneSafari), false).providers).toEqual(['google']);
  });

  it('Google only on Android and Windows', () => {
    expect(signInOptionsFor(detectDevice(UA.androidChrome), true).providers).toEqual(['google']);
    expect(signInOptionsFor(detectDevice(UA.windowsChrome), true).providers).toEqual(['google']);
  });

  it('hides Google inside app browsers and says why', () => {
    const fb = signInOptionsFor(detectDevice(UA.facebookAndroid), true);
    expect(fb.providers).toEqual([]);
    expect(fb.blockedInApp).toBe('Facebook');
    // Apple sign-in still works inside apps on iPhone.
    expect(signInOptionsFor(detectDevice(UA.instagramIos), true).providers).toEqual(['apple']);
  });
});
