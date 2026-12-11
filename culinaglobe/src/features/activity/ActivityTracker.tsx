'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { BEAT_INTERVAL_MS, IDLE_AFTER_MS } from '@/lib/activity/events';
import { useConsent } from '@/features/consent/consentClient';
import { isStandalone } from '@/features/pwa/installStore';
import { addActiveSeconds, flush, setEntryPath, track } from './tracker';

const TICK_MS = 5_000;

/** Set by video players while a video plays, so watching counts as active. */
let videoPlaying = false;
export function setVideoPlaying(playing: boolean): void {
  videoPlaying = playing;
}

/**
 * Measures time on site the honest way: a second only counts when the tab
 * is visible AND the person did something in the last minute (scrolled,
 * tapped, typed) or a video is playing. A tab left open overnight counts
 * as nothing. Renders nothing.
 */
export function ActivityTracker() {
  const consent = useConsent();
  const pathname = usePathname();

  // One page view per route change.
  useEffect(() => {
    if (consent !== 'all') return;
    setEntryPath(pathname);
    // Once per visit: this visit is in the installed app, not a browser tab.
    if (isStandalone() && sessionStorage.getItem('cg-app-opened') !== '1') {
      sessionStorage.setItem('cg-app-opened', '1');
      track('app_opened');
    }
    track('page_view');
    if (pathname === '/search') {
      const q = new URLSearchParams(window.location.search).get('q')?.trim().slice(0, 100);
      if (q) track('search', { detail: { q } });
    }
  }, [pathname, consent]);

  useEffect(() => {
    if (consent !== 'all') return;

    let lastInput = Date.now();
    const onInput = () => {
      lastInput = Date.now();
    };
    const inputEvents = ['pointerdown', 'keydown', 'scroll', 'wheel', 'touchstart'] as const;
    for (const e of inputEvents) window.addEventListener(e, onInput, { passive: true });

    const tick = setInterval(() => {
      const visible = document.visibilityState === 'visible';
      const engaged = Date.now() - lastInput < IDLE_AFTER_MS || videoPlaying;
      if (visible && engaged) addActiveSeconds(TICK_MS / 1000);
    }, TICK_MS);

    const beat = setInterval(() => flush(), BEAT_INTERVAL_MS);

    // Send what is pending when the tab is hidden or closed — the last
    // reliable moment on phones, which may never fire "unload".
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush(true);
    };
    const onPageHide = () => flush(true);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      for (const e of inputEvents) window.removeEventListener(e, onInput);
      clearInterval(tick);
      clearInterval(beat);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [consent]);

  return null;
}
