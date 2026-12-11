'use client';

import { useSyncExternalStore } from 'react';
import { detectDevice } from '@/lib/device/detect';
import { installPathFor, type InstallPath } from '@/lib/pwa/install';
import { track } from '@/features/activity/tracker';

/**
 * One shared place for "can this browser install the app, and how".
 *
 * Chrome fires `beforeinstallprompt` once, early, and only to listeners that
 * exist at that moment — so it is caught here, when this module first loads,
 * and kept for the header button, the footer link and the install sheet.
 */

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let promptEvent: InstallPromptEvent | null = null;
let sheetOpen = false;
let installedNow = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // use our own button and sheet, not the browser's mini-bar
    promptEvent = e as InstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = null;
    installedNow = true;
    sheetOpen = false;
    track('app_installed');
    emit();
  });
}

function currentPath(): InstallPath {
  if (installedNow) return 'none';
  return installPathFor({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    standalone: isStandalone(),
    hasPromptEvent: promptEvent !== null,
    inAppBrowser: detectDevice(navigator.userAgent).inAppBrowser !== null,
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** 'prompt' | 'ios' | 'none' — 'none' on the server and until the browser is known. */
export function useInstallPath(): InstallPath {
  return useSyncExternalStore(subscribe, currentPath, () => 'none');
}

export function useInstallSheetOpen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => sheetOpen,
    () => false,
  );
}

export function openInstallSheet(): void {
  sheetOpen = true;
  emit();
}

export function closeInstallSheet(): void {
  sheetOpen = false;
  emit();
}

/** Shows the browser's own install dialog. True if the person accepted. */
export async function promptInstall(): Promise<boolean> {
  const event = promptEvent;
  if (!event) return false;
  await event.prompt();
  const { outcome } = await event.userChoice;
  promptEvent = null; // each event can be used once
  emit();
  return outcome === 'accepted';
}
