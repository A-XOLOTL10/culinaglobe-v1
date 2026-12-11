'use client';

import { useEffect, useId, useRef, useState, useSyncExternalStore, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Copy, Mail, ShieldCheck } from 'lucide-react';
import type { SignInProvider } from '@/lib/device/detect';
import { Button } from '@/components/ui/Button';
import { sendEmailCode, verifyEmailCode } from '../actions';
import { getCaptchaToken } from '../captcha';
import { isStandalone } from '@/features/pwa/installStore';
import { getBrowserSupabase } from '../supabaseBrowser';
import { notify } from '@/features/notify/notify';
import { ProviderLogo } from './ProviderLogo';

const RESEND_SECONDS = 60;

export interface SignInPanelProps {
  providers: SignInProvider[];
  blockedInApp: string | null;
  isAndroid: boolean;
  isAppleDevice: boolean;
  next: string;
  error: string | null;
}

/**
 * One screen for signing up AND signing in — like YouTube, there is no
 * separate "create account". Fastest path first: a provider button
 * (one tap), then a 6-digit email code (no password to forget or leak).
 */
export function SignInPanel(props: SignInPanelProps) {
  const router = useRouter();
  const [step, setStep] = useState<'start' | 'code'>('start');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(props.error);
  const [busyProvider, setBusyProvider] = useState<SignInProvider | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [pending, startTransition] = useTransition();
  const codeRef = useRef<HTMLInputElement>(null);
  const ids = { email: useId(), code: useId(), msg: useId() };
  // Opened from the home-screen app: the app needs an account (AuthProvider).
  const inApp = useSyncExternalStore(
    () => () => undefined,
    isStandalone,
    () => false,
  );

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    if (step === 'code') codeRef.current?.focus();
  }, [step]);

  async function withProvider(provider: SignInProvider) {
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    setBusyProvider(provider);
    setMessage(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(props.next)}`,
        // Let people pick which Google account, rather than silently using the last one.
        ...(provider === 'google' ? { queryParams: { prompt: 'select_account' } } : {}),
      },
    });
    // On success the browser is already leaving for Google/Apple.
    if (error) {
      setBusyProvider(null);
      setMessage('Could not reach the sign-in service. Please try again.');
    }
  }

  function requestCode(e?: React.FormEvent) {
    e?.preventDefault();
    setMessage(null);
    startTransition(async () => {
      let captchaToken: string | undefined;
      try {
        captchaToken = await getCaptchaToken('email_code');
      } catch {
        setMessage('We could not confirm you are not a robot. Refresh the page and try again.');
        return;
      }
      const result = await sendEmailCode({ email, next: props.next, captchaToken });
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setStep('code');
      setCode('');
      setCooldown(RESEND_SECONDS);
      notify({ id: 'email-code', icon: 'info', title: 'Email sent', description: email });
    });
  }

  function submitCode(value: string) {
    setMessage(null);
    startTransition(async () => {
      const result = await verifyEmailCode({ email, code: value, next: props.next });
      if (!result.ok) {
        setMessage(result.message);
        setCode('');
        codeRef.current?.focus();
        return;
      }
      notify({ title: 'Signed in', description: email });
      router.replace(result.redirectTo);
      router.refresh();
    });
  }

  function onCodeChange(raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, 10);
    setCode(digits);
    // Submit by itself once the full code is in (typed, pasted or autofilled).
    if (digits.length === 6 && !pending) submitCode(digits);
  }

  return (
    <div className="border-line bg-surface rounded-(--radius-lg) border p-6 sm:p-8">
      <p className="eyebrow text-accent">CulinaGlobe account</p>
      <h1 className="display-italic mt-2 text-[2rem] leading-tight">
        {step !== 'start' ? 'Check your email' : inApp ? 'Welcome to the app' : 'Sign in or join'}
      </h1>
      <p className="text-text-muted mt-2 text-[15px] leading-relaxed">
        {step === 'start'
          ? inApp
            ? 'Sign in or create a free account to use the CulinaGlobe app. Your saved recipes, shopping list and kitchen go with you. One step, no password.'
            : 'One step, no password. New here? This creates your account.'
          : `We sent a sign-in email to ${email}. Type the code from it below, or just tap the link in it on this device.`}
      </p>

      {message ? (
        <p
          id={ids.msg}
          role="alert"
          className="border-danger/40 bg-danger-soft text-text mt-5 rounded-(--radius-sm) border p-3 text-[13.5px]"
        >
          {message}
        </p>
      ) : null}

      {step === 'start' ? (
        <>
          {props.blockedInApp ? (
            <InAppNotice
              app={props.blockedInApp}
              isAndroid={props.isAndroid}
              isAppleDevice={props.isAppleDevice}
            />
          ) : null}

          {props.providers.length > 0 ? (
            <div className="mt-6 grid gap-3">
              {props.providers.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => withProvider(p)}
                  disabled={busyProvider !== null}
                  aria-busy={busyProvider === p}
                  className={
                    p === 'apple'
                      ? 'flex h-12 items-center justify-center gap-3 rounded-(--radius-sm) border border-white/20 bg-black text-[15px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60'
                      : 'flex h-12 items-center justify-center gap-3 rounded-(--radius-sm) bg-white text-[15px] font-medium text-[#1f1f1f] transition-opacity hover:opacity-90 disabled:opacity-60'
                  }
                >
                  <ProviderLogo provider={p} />
                  {busyProvider === p
                    ? 'Opening…'
                    : `Continue with ${p === 'apple' ? 'Apple' : 'Google'}`}
                </button>
              ))}
            </div>
          ) : null}

          {props.providers.length > 0 ? (
            <div className="text-text-dim my-6 flex items-center gap-3 text-[12px] uppercase">
              <span className="bg-line h-px flex-1" />
              or use your email
              <span className="bg-line h-px flex-1" />
            </div>
          ) : (
            <div className="mt-6" />
          )}

          <form onSubmit={requestCode} noValidate className="grid gap-3">
            <label htmlFor={ids.email} className="text-sm font-medium">
              Email address
            </label>
            <input
              id={ids.email}
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-describedby={message ? ids.msg : undefined}
              placeholder="you@example.com"
              className="border-line bg-surface-2 focus:border-line-strong h-12 rounded-(--radius-sm) border px-4 text-[15px] focus:outline-none"
            />
            <Button
              type="submit"
              size="lg"
              block
              disabled={pending || !email}
              iconStart={<Mail size={16} aria-hidden />}
            >
              {pending ? 'Sending…' : 'Email me a code'}
            </Button>
          </form>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitCode(code);
          }}
          className="mt-6 grid gap-3"
        >
          <label htmlFor={ids.code} className="text-sm font-medium">
            Code from the email
          </label>
          <input
            ref={codeRef}
            id={ids.code}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6,10}"
            maxLength={10}
            value={code}
            onChange={(e) => onCodeChange(e.target.value)}
            aria-describedby={message ? ids.msg : undefined}
            className="border-line bg-surface-2 focus:border-line-strong h-14 rounded-(--radius-sm) border px-4 text-center font-mono text-2xl tracking-[0.5em] focus:outline-none"
          />
          <Button type="submit" size="lg" block disabled={pending || code.length < 6}>
            {pending ? 'Checking…' : 'Continue'}
          </Button>
          <div className="text-text-muted mt-1 flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <button
              type="button"
              onClick={() => {
                setStep('start');
                setMessage(null);
              }}
              className="hover:text-text inline-flex items-center gap-1.5"
            >
              <ArrowLeft size={14} aria-hidden /> Different email
            </button>
            <button
              type="button"
              disabled={cooldown > 0 || pending}
              onClick={() => requestCode()}
              className="hover:text-text disabled:opacity-50"
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Send a new code'}
            </button>
          </div>
          <p className="text-text-dim text-[12.5px]">
            No email after a minute? Check spam or promotions, then send a new code.
          </p>
        </form>
      )}

      <p className="text-text-dim mt-6 flex items-start gap-2 text-[12.5px] leading-relaxed">
        <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden />
        <span>
          By continuing you agree to our{' '}
          <Link href="/terms" className="hover:text-text underline">
            Terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="hover:text-text underline">
            Privacy Notice
          </Link>
          . We never see your Google or Apple password.
        </span>
      </p>
    </div>
  );
}

/** Shown inside Instagram/Facebook/TikTok browsers, where Google blocks sign-in. */
function InAppNotice({
  app,
  isAndroid,
  isAppleDevice,
}: {
  app: string;
  isAndroid: boolean;
  isAppleDevice: boolean;
}) {
  const [copied, setCopied] = useState(false);

  function openInChrome() {
    const { host, pathname, search } = window.location;
    window.location.href = `intent://${host}${pathname}${search}#Intent;scheme=https;package=com.android.chrome;end`;
  }

  return (
    <div className="border-line bg-surface-2 mt-5 rounded-(--radius-sm) border p-4 text-[13.5px]">
      <p className="text-text font-medium">You are in {app}’s built-in browser.</p>
      <p className="text-text-muted mt-1 leading-relaxed">
        Google does not allow signing in here. Use your email below, or open this page in{' '}
        {isAppleDevice ? 'Safari (tap ••• then “Open in browser”)' : 'your normal browser'}.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {isAndroid ? (
          <button
            type="button"
            onClick={openInChrome}
            className="bg-accent text-text-on-accent rounded-full px-3 py-1.5 text-[12.5px] font-medium"
          >
            Open in Chrome
          </button>
        ) : null}
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard?.writeText(window.location.href);
            setCopied(true);
            notify({
              icon: 'info',
              title: 'Link copied',
              description: 'Paste it into Chrome or Safari to sign in with Google.',
            });
          }}
          className="border-line text-text-muted hover:text-text inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px]"
        >
          <Copy size={12} aria-hidden /> {copied ? 'Link copied' : 'Copy link'}
        </button>
      </div>
    </div>
  );
}
