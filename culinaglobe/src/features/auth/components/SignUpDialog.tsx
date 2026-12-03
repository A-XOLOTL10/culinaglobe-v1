'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Mail, ShoppingBag, Sparkles, X } from 'lucide-react';
import { LOCKED_FEATURE_COPY, type LockedFeature } from '@/lib/auth/gate';
import { detectDevice, signInOptionsFor, type SignInProvider } from '@/lib/device/detect';
import { APPLE_SIGN_IN_ENABLED } from '../config';
import { getBrowserSupabase } from '../supabaseBrowser';
import { ProviderLogo } from './ProviderLogo';

const BENEFITS = [
  { icon: Bookmark, text: 'Save dishes and find them on any device' },
  { icon: ShoppingBag, text: 'One shopping list for everything you cook' },
  { icon: Sparkles, text: 'Allergy-aware suggestions and AI cooking help' },
];

/**
 * "Create a free account". A native modal <dialog> (focus trap, Escape to
 * close, above everything). Google sign-in is one tap from here; email goes
 * to the full sign-in page. Closing it never blocks reading or watching.
 */
export function SignUpDialog({
  feature,
  next,
  onClose,
}: {
  feature: LockedFeature | null;
  next: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // The device decides the buttons, exactly as on the sign-in page. This
  // dialog only ever renders in the browser (it opens on a click or timer).
  const [providers] = useState<SignInProvider[]>(() =>
    typeof navigator === 'undefined'
      ? []
      : signInOptionsFor(detectDevice(navigator.userAgent), APPLE_SIGN_IN_ENABLED).providers,
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function withProvider(provider: SignInProvider) {
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        ...(provider === 'google' ? { queryParams: { prompt: 'select_account' } } : {}),
      },
    });
    if (error) setBusy(false);
  }

  const copy = feature ? LOCKED_FEATURE_COPY[feature] : null;
  const signInHref = `/sign-in?next=${encodeURIComponent(next)}`;

  return (
    <dialog
      ref={ref}
      aria-labelledby="signup-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="border-line bg-surface text-text m-auto w-[min(440px,calc(100vw-2rem))] rounded-(--radius-lg) border p-0 shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
    >
      <div className="relative p-6 sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="text-text-dim hover:text-text absolute top-3 right-3 grid h-9 w-9 place-items-center rounded-full"
        >
          <X size={18} aria-hidden />
        </button>

        <p className="eyebrow text-accent">Free account</p>
        <h2 id="signup-title" className="display-italic mt-2 pr-8 text-[1.7rem] leading-tight">
          {copy?.title ?? 'Make CulinaGlobe yours'}
        </h2>
        <p className="text-text-muted mt-2 text-[14.5px] leading-relaxed">
          {copy?.body ??
            'Create a free account in one step — no password. You can keep browsing and watching without one.'}
        </p>

        {!feature ? (
          <ul className="mt-4 space-y-2">
            {BENEFITS.map(({ icon: Icon, text }) => (
              <li key={text} className="text-text-muted flex items-center gap-2.5 text-[13.5px]">
                <Icon size={15} className="text-accent shrink-0" aria-hidden />
                {text}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-6 grid gap-2.5">
          {providers.map((p) => (
            <button
              key={p}
              type="button"
              disabled={busy}
              onClick={() => withProvider(p)}
              className={
                p === 'apple'
                  ? 'flex h-11 items-center justify-center gap-3 rounded-(--radius-sm) border border-white/20 bg-black text-[14.5px] font-medium text-white hover:opacity-90 disabled:opacity-60'
                  : 'flex h-11 items-center justify-center gap-3 rounded-(--radius-sm) bg-white text-[14.5px] font-medium text-[#1f1f1f] hover:opacity-90 disabled:opacity-60'
              }
            >
              <ProviderLogo provider={p} />
              Continue with {p === 'apple' ? 'Apple' : 'Google'}
            </button>
          ))}
          <Link
            href={signInHref}
            onClick={onClose}
            className="border-line hover:bg-surface-2 flex h-11 items-center justify-center gap-2 rounded-(--radius-sm) border text-[14.5px] font-medium"
          >
            <Mail size={16} aria-hidden /> Continue with email
          </Link>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="text-text-dim hover:text-text mx-auto mt-4 block text-[13px]"
        >
          {feature ? 'Maybe later' : 'Not now — keep browsing'}
        </button>
        <p className="text-text-dim mt-4 text-center text-[11.5px]">
          By continuing you agree to the{' '}
          <Link href="/terms" onClick={onClose} className="underline">
            Terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" onClick={onClose} className="underline">
            Privacy Notice
          </Link>
          .
        </p>
      </div>
    </dialog>
  );
}
