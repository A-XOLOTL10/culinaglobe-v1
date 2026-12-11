'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { createStore, get, set, type UseStore } from 'idb-keyval';
import { Download, Share, SquarePlus, WifiOff, Zap, Smartphone, X } from 'lucide-react';
import { shouldOfferInstall } from '@/lib/pwa/install';
import { useAuth } from '@/features/auth/AuthProvider';
import { notify } from '@/features/notify/notify';
import {
  closeInstallSheet,
  openInstallSheet,
  promptInstall,
  useInstallPath,
  useInstallSheetOpen,
} from './installStore';

const BENEFITS = [
  { icon: Smartphone, text: 'Opens full-screen from your home screen, like any app' },
  { icon: WifiOff, text: 'Your saved recipes and shopping list work offline' },
  { icon: Zap, text: 'Faster than the website — and free, no app store needed' },
];

const SNOOZE_KEY = 'install-snoozed-at';
const SHOWN_KEY = 'cg-install-offered';
let prefs: UseStore | null = null;
const prefsStore = () => (prefs ??= createStore('culinaglobe-prefs', 'prefs'));

/** "Get the app" in the header: visible whenever this browser can install. */
export function GetAppButton() {
  const path = useInstallPath();
  if (path === 'none') return null;
  return (
    <button
      type="button"
      onClick={openInstallSheet}
      className="border-accent/50 text-accent hover:bg-accent hover:text-text-on-accent inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors"
    >
      <Download size={15} aria-hidden />
      <span className="hidden sm:inline">Get the app</span>
      <span className="sm:hidden">App</span>
    </button>
  );
}

/**
 * The install card: slides up from the bottom on phones, sits bottom-right on
 * computers. Opens from "Get the app", the footer link, or by itself once
 * per visit (see lib/pwa/install.ts for when). Never covers the sign-up
 * pop-up, and does not block the page.
 */
export function InstallSheet() {
  const path = useInstallPath();
  const open = useInstallSheetOpen();
  const pathname = usePathname();
  const { status, signUpOpen } = useAuth();
  const [busy, setBusy] = useState(false);
  const startedAt = useRef(0);
  const snoozedAt = useRef<number | null | undefined>(undefined);
  const autoOpened = useRef(false);

  useEffect(() => {
    void get<number>(SNOOZE_KEY, prefsStore())
      .then((v) => {
        snoozedAt.current = typeof v === 'number' ? v : null;
      })
      .catch(() => {
        snoozedAt.current = null;
      });
  }, []);

  // Offer it by itself, once per visit, at the right moment.
  useEffect(() => {
    if (path === 'none' || status === 'loading') return;
    startedAt.current ||= Date.now();
    const check = () => {
      if (snoozedAt.current === undefined) return;
      const due = shouldOfferInstall({
        path,
        pathname,
        signedIn: status === 'signed-in',
        otherDialogOpen: signUpOpen,
        shownThisVisit: sessionStorage.getItem(SHOWN_KEY) === '1',
        snoozedAt: snoozedAt.current,
        msOnSite: Date.now() - startedAt.current,
        now: Date.now(),
      });
      if (due) {
        sessionStorage.setItem(SHOWN_KEY, '1');
        autoOpened.current = true;
        openInstallSheet();
      }
    };
    check();
    const timer = setInterval(check, 2_500);
    return () => clearInterval(timer);
  }, [path, pathname, status, signUpOpen]);

  if (!open || path === 'none' || signUpOpen) return null;

  const close = (snooze: boolean) => {
    if (snooze && autoOpened.current) {
      const now = Date.now();
      snoozedAt.current = now;
      void set(SNOOZE_KEY, now, prefsStore()).catch(() => undefined);
    }
    autoOpened.current = false;
    closeInstallSheet();
  };

  const install = async () => {
    setBusy(true);
    const accepted = await promptInstall().catch(() => false);
    setBusy(false);
    if (accepted) {
      closeInstallSheet();
      notify({
        title: 'Installing CulinaGlobe',
        description: 'Open it from your home screen and sign in.',
      });
    }
  };

  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-labelledby="install-title"
      className="cg-install-sheet border-line bg-surface fixed inset-x-0 bottom-0 z-(--z-drawer) mx-auto w-full max-w-md rounded-t-(--radius-lg) border p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:right-6 sm:bottom-6 sm:left-auto sm:rounded-(--radius-lg)"
    >
      <button
        type="button"
        onClick={() => close(true)}
        aria-label="Close"
        className="text-text-dim hover:text-text absolute top-3 right-3 grid h-9 w-9 place-items-center rounded-full"
      >
        <X size={18} aria-hidden />
      </button>

      <div className="flex items-center gap-3 pr-8">
        <Image
          src="/icons/icon-192.png"
          alt=""
          width={52}
          height={52}
          className="h-13 w-13 shrink-0 rounded-(--radius-sm) shadow-[0_0_28px_-6px_var(--color-accent)]"
        />
        <div>
          <h2 id="install-title" className="text-[17px] leading-tight font-semibold">
            Get the CulinaGlobe app
          </h2>
          <p className="text-text-muted text-[13px]">Free · installs in seconds</p>
        </div>
      </div>

      {path === 'prompt' ? (
        <>
          <ul className="mt-4 space-y-2">
            {BENEFITS.map(({ icon: Icon, text }) => (
              <li key={text} className="text-text-muted flex items-center gap-2.5 text-[13.5px]">
                <Icon size={15} className="text-accent shrink-0" aria-hidden />
                {text}
              </li>
            ))}
          </ul>
          <div className="mt-5 grid grid-cols-[1fr_auto] gap-2">
            <button
              type="button"
              onClick={install}
              disabled={busy}
              className="bg-accent text-text-on-accent hover:bg-accent-hot inline-flex h-11 items-center justify-center gap-2 rounded-(--radius-sm) text-[14.5px] font-medium disabled:opacity-60"
            >
              <Download size={16} aria-hidden /> Install app
            </button>
            <button
              type="button"
              onClick={() => close(true)}
              className="text-text-muted hover:text-text h-11 px-4 text-[13.5px]"
            >
              Not now
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-text-muted mt-4 text-[13.5px]">
            Add it to your home screen in Safari:
          </p>
          <ol className="mt-3 space-y-3 text-[14px]">
            <li className="flex items-center gap-3">
              <span className="bg-surface-2 grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold">
                1
              </span>
              <span>
                Tap{' '}
                <Share size={16} className="text-accent inline align-[-3px]" aria-label="Share" />{' '}
                <strong>Share</strong> (on newer iPhones: <strong>•••</strong> then Share)
              </span>
            </li>
            <li className="flex items-center gap-3">
              <span className="bg-surface-2 grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold">
                2
              </span>
              <span>
                Choose{' '}
                <SquarePlus size={16} className="text-accent inline align-[-3px]" aria-hidden />{' '}
                <strong>Add to Home Screen</strong>
              </span>
            </li>
            <li className="flex items-center gap-3">
              <span className="bg-surface-2 grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold">
                3
              </span>
              <span>
                Tap <strong>Add</strong>, then open CulinaGlobe from your home screen
              </span>
            </li>
          </ol>
          <button
            type="button"
            onClick={() => close(true)}
            className="border-line hover:bg-surface-2 mt-5 h-11 w-full rounded-(--radius-sm) border text-[14.5px] font-medium"
          >
            Got it
          </button>
        </>
      )}
    </section>
  );
}
