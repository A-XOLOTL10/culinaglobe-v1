import {
  MAX_BEAT_SECONDS,
  MAX_EVENTS_PER_BEAT,
  cleanPath,
  type ActivityEvent,
  type ActivityEventType,
} from '@/lib/activity/events';
import { readConsent } from '@/features/consent/consentClient';

/**
 * The browser side of activity tracking: a small queue of events plus a
 * counter of ACTIVE seconds, sent to /api/activity in one heartbeat.
 *
 * Anything can call `track()`; it is a no-op until the visitor has accepted
 * analytics cookies, so call sites never need to check consent themselves.
 */

let queue: ActivityEvent[] = [];
let pendingSeconds = 0;
let entryPath: string | null = null;

export function track(
  type: ActivityEventType,
  data: { dishSlug?: string; detail?: ActivityEvent['detail'] } = {},
): void {
  if (typeof window === 'undefined' || readConsent() !== 'all') return;
  queue.push({
    type,
    path: cleanPath(window.location.pathname),
    ...(data.dishSlug ? { dishSlug: data.dishSlug } : {}),
    ...(data.detail ? { detail: data.detail } : {}),
    at: new Date().toISOString(),
  });
  // Never let a runaway caller grow memory; the oldest events go first.
  if (queue.length > MAX_EVENTS_PER_BEAT * 4) queue = queue.slice(-MAX_EVENTS_PER_BEAT * 4);
  if (queue.length >= MAX_EVENTS_PER_BEAT) flush();
}

export function addActiveSeconds(seconds: number): void {
  pendingSeconds = Math.min(MAX_BEAT_SECONDS, pendingSeconds + seconds);
}

export function setEntryPath(path: string): void {
  entryPath ??= cleanPath(path);
}

/**
 * Send what is pending. `unloading` uses sendBeacon, which the browser
 * delivers even as the tab closes; otherwise a normal keepalive fetch.
 */
export function flush(unloading = false): void {
  if (readConsent() !== 'all') {
    queue = [];
    pendingSeconds = 0;
    return;
  }
  if (queue.length === 0 && pendingSeconds < 1) return;

  const events = queue.slice(0, MAX_EVENTS_PER_BEAT);
  queue = queue.slice(MAX_EVENTS_PER_BEAT);
  const body = JSON.stringify({
    activeSeconds: Math.round(pendingSeconds),
    events,
    ...(entryPath ? { entryPath } : {}),
  });
  pendingSeconds = 0;

  if (unloading && navigator.sendBeacon) {
    navigator.sendBeacon('/api/activity', new Blob([body], { type: 'application/json' }));
    return;
  }
  void fetch('/api/activity', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {
    // Offline or blocked: drop it. Analytics must never break the page.
  });
}

/** For tests. */
export function _resetTracker(): void {
  queue = [];
  pendingSeconds = 0;
  entryPath = null;
}

export function _peekTracker() {
  return { queue: [...queue], pendingSeconds };
}
