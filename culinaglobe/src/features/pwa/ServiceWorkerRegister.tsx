'use client';

import { useEffect } from 'react';

/**
 * Registers /sw.js (the offline + speed helper). Production only: in
 * development a service worker would serve stale files while you edit.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    const register = () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .catch((e: unknown) => console.warn('[pwa] service worker not registered', e));
    };
    // After the page has loaded, so it never competes with the first paint.
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }, []);

  return null;
}
