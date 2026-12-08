'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Download, Share } from 'lucide-react';
import { notify } from '@/features/notify/notify';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const noop = () => () => undefined;
const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent);

/**
 * "Install the app", in the footer. Chrome/Edge/Android get a one-tap install
 * button; iPhone/iPad (where Safari has no install button for websites) get
 * the two-step instruction. Hidden once installed.
 */
export function InstallAppButton() {
  const env = useSyncExternalStore(
    noop,
    () => (isStandalone() ? 'installed' : isIos() ? 'ios' : 'other'),
    () => 'unknown',
  );
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault(); // keep it for our button instead of the browser's mini-bar
      setPromptEvent(e as InstallPromptEvent);
    };
    const onInstalled = () => {
      setPromptEvent(null);
      notify({ title: 'CulinaGlobe installed', description: 'Find it on your home screen.' });
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (env === 'installed' || env === 'unknown') return null;

  if (env === 'ios') {
    return (
      <p className="text-text-dim flex items-center gap-1.5 text-[12.5px]">
        <Share size={13} aria-hidden /> Install the app: tap Share, then “Add to Home Screen”.
      </p>
    );
  }

  if (!promptEvent) return null;
  return (
    <button
      type="button"
      onClick={async () => {
        await promptEvent.prompt();
        await promptEvent.userChoice;
        setPromptEvent(null);
      }}
      className="text-text-muted hover:text-accent inline-flex items-center gap-1.5 text-[12.5px] transition-colors"
    >
      <Download size={13} aria-hidden /> Install the CulinaGlobe app
    </button>
  );
}
