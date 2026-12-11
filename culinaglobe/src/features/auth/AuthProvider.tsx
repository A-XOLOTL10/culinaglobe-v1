'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { createStore, get, set, type UseStore } from 'idb-keyval';
import { appPageNeedsAccount, shouldNudge, type LockedFeature } from '@/lib/auth/gate';
import { isStandalone } from '@/features/pwa/installStore';
import { authConfigured } from './config';
import { getBrowserSupabase } from './supabaseBrowser';
import { SignUpDialog } from './components/SignUpDialog';

export type AuthStatus = 'loading' | 'signed-in' | 'signed-out';

interface AuthValue {
  status: AuthStatus;
  userId: string | null;
  name: string | null;
  avatar: string | null;
  /**
   * Call before a feature that needs an account. Returns true to go ahead;
   * when signed out it opens the "create a free account" dialog and returns
   * false. Always true when accounts are not configured, so nothing is ever
   * locked with no way in.
   */
  requireAccount: (feature: LockedFeature) => boolean;
  openSignUp: (feature?: LockedFeature) => void;
  /** The sign-up dialog is open (other pop-ups wait). */
  signUpOpen: boolean;
}

const AuthContext = createContext<AuthValue | null>(null);

const NO_AGE_CHECK_NEEDED = /^\/(welcome|sign-in|auth|privacy|terms|health-and-allergens)(\/|$)/;
const SNOOZE_KEY = 'signup-snoozed-at';
let prefs: UseStore | null = null;
const prefsStore = () => (prefs ??= createStore('culinaglobe-prefs', 'prefs'));
const SHOWN_KEY = 'cg-signup-shown';
const FIRST_SCROLL_KEY = 'cg-first-scroll-at';

/**
 * Who is signed in, for the whole site — read in the browser so pages stay
 * static. Also the home of the account gate and the sign-up suggestion.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<{
    status: AuthStatus;
    userId: string | null;
    name: string | null;
    avatar: string | null;
  }>({ status: authConfigured ? 'loading' : 'signed-out', userId: null, name: null, avatar: null });
  const [dialog, setDialog] = useState<{ open: boolean; feature: LockedFeature | null }>({
    open: false,
    feature: null,
  });

  // Session + profile, kept current as people sign in and out (in any tab).
  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) return;

    async function load(userId: string | undefined) {
      if (!userId || !supabase) {
        setState({ status: 'signed-out', userId: null, name: null, avatar: null });
        return;
      }
      const { data } = await supabase
        .from('profiles')
        .select('display_name, avatar_url, age_confirmed_at')
        .eq('id', userId)
        .maybeSingle();
      setState({
        status: 'signed-in',
        userId,
        name: data?.display_name ?? null,
        avatar: data?.avatar_url ?? null,
      });
      // Safety net for the age check (e.g. after Google One Tap, or a closed tab).
      if (data && !data.age_confirmed_at && !NO_AGE_CHECK_NEEDED.test(window.location.pathname)) {
        router.replace(`/welcome?next=${encodeURIComponent(window.location.pathname)}`);
      }
    }

    void supabase.auth.getSession().then(({ data }) => load(data.session?.user.id));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        void load(session?.user.id);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [router]);

  const openSignUp = useCallback((feature?: LockedFeature) => {
    setDialog({ open: true, feature: feature ?? null });
  }, []);

  const requireAccount = useCallback(
    (feature: LockedFeature) => {
      if (!authConfigured || state.status === 'signed-in') return true;
      openSignUp(feature);
      return false;
    },
    [state.status, openSignUp],
  );

  // When "Not now" was last pressed — kept in IndexedDB for a week (only
  // guestStore may use localStorage, ADR-012).
  const snoozedAt = useRef<number | null | undefined>(undefined);
  useEffect(() => {
    void get<number>(SNOOZE_KEY, prefsStore())
      .then((v) => {
        snoozedAt.current = typeof v === 'number' ? v : null;
      })
      .catch(() => {
        snoozedAt.current = null;
      });
  }, []);

  // The sign-up suggestion: once per visit, 10 seconds after the visitor
  // starts scrolling (the first scroll is remembered across pages of the visit).
  useEffect(() => {
    if (!authConfigured || state.status !== 'signed-out') return;
    const firstScrollAt = () => {
      const v = Number(sessionStorage.getItem(FIRST_SCROLL_KEY));
      return Number.isFinite(v) && v > 0 ? v : null;
    };
    const onScroll = () => {
      if (firstScrollAt() === null) sessionStorage.setItem(FIRST_SCROLL_KEY, String(Date.now()));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', onScroll, { passive: true });
    window.addEventListener('touchmove', onScroll, { passive: true });

    const check = () => {
      if (snoozedAt.current === undefined) return; // still reading the snooze
      const due = shouldNudge({
        signedOut: true,
        pathname,
        shownThisVisit: sessionStorage.getItem(SHOWN_KEY) === '1',
        snoozedAt: snoozedAt.current,
        firstScrollAt: firstScrollAt(),
        now: Date.now(),
      });
      if (due) {
        sessionStorage.setItem(SHOWN_KEY, '1');
        openSignUp();
      }
    };
    check();
    const timer = setInterval(check, 1_000);
    return () => {
      clearInterval(timer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', onScroll);
      window.removeEventListener('touchmove', onScroll);
    };
  }, [pathname, state.status, openSignUp]);

  const closeDialog = useCallback((snooze: boolean) => {
    // "Not now" on the unprompted suggestion snoozes it for a day; closing
    // the dialog a locked feature opened does not.
    if (snooze) {
      const now = Date.now();
      snoozedAt.current = now;
      void set(SNOOZE_KEY, now, prefsStore()).catch(() => undefined);
    }
    setDialog({ open: false, feature: null });
  }, []);

  const value = useMemo<AuthValue>(
    () => ({ ...state, requireAccount, openSignUp, signUpOpen: dialog.open }),
    [state, requireAccount, openSignUp, dialog.open],
  );

  // The installed app (opened from the home screen) needs an account: every
  // page except sign-in, legal and offline sends signed-out people to sign in,
  // so every app user is a known account. The website itself stays open.
  const standalone = useSyncExternalStore(subscribeDisplayMode, isStandalone, () => false);
  const appLocked =
    authConfigured && standalone && state.status !== 'signed-in' && appPageNeedsAccount(pathname);
  useEffect(() => {
    if (appLocked && state.status === 'signed-out') {
      router.replace(`/sign-in?next=${encodeURIComponent(pathname)}`);
    }
  }, [appLocked, state.status, pathname, router]);

  return (
    <AuthContext.Provider value={value}>
      {children}
      {appLocked ? <AppSignInCover /> : null}
      {dialog.open ? (
        <SignUpDialog
          feature={dialog.feature}
          next={pathname}
          onClose={() => closeDialog(dialog.feature === null)}
        />
      ) : null}
    </AuthContext.Provider>
  );
}

function subscribeDisplayMode(onChange: () => void) {
  const query = window.matchMedia('(display-mode: standalone)');
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/**
 * Covers the page in the installed app while we check who is signed in, and
 * until the move to the sign-in page — so app pages never flash for someone
 * who is not signed in.
 */
function AppSignInCover() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-bg fixed inset-0 z-(--z-modal) grid place-items-center px-6 text-center"
    >
      <div>
        <Image
          src="/icons/icon-192.png"
          alt=""
          width={72}
          height={72}
          loading="eager"
          className="mx-auto h-18 w-18 rounded-(--radius-md) shadow-[0_0_40px_-8px_var(--color-accent)]"
        />
        <p className="display-italic mt-5 text-[1.6rem] leading-tight">CulinaGlobe</p>
        <p className="text-text-muted mt-2 text-[14px]">Opening sign-in…</p>
      </div>
    </div>
  );
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>.');
  return ctx;
}
