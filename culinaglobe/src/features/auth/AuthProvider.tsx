'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { createStore, get, set, type UseStore } from 'idb-keyval';
import { shouldNudge, type LockedFeature } from '@/lib/auth/gate';
import { useConsent } from '@/features/consent/consentClient';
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
}

const AuthContext = createContext<AuthValue | null>(null);

const NO_AGE_CHECK_NEEDED = /^\/(welcome|sign-in|auth|privacy|terms|health-and-allergens)(\/|$)/;
const SNOOZE_KEY = 'signup-snoozed-at';
let prefs: UseStore | null = null;
const prefsStore = () => (prefs ??= createStore('culinaglobe-prefs', 'prefs'));
const SHOWN_KEY = 'cg-signup-shown';
const PAGES_KEY = 'cg-pages-this-visit';

/**
 * Who is signed in, for the whole site — read in the browser so pages stay
 * static. Also the home of the account gate and the sign-up suggestion.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const consent = useConsent();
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
  const startedAt = useRef<number>(0);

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

  // The gentle suggestion: once per visit, after a little browsing.
  useEffect(() => {
    if (!authConfigured || state.status !== 'signed-out') return;
    startedAt.current ||= Date.now();
    const pages = Number(sessionStorage.getItem(PAGES_KEY) ?? '0') + 1;
    sessionStorage.setItem(PAGES_KEY, String(pages));

    const check = () => {
      if (snoozedAt.current === undefined) return; // still reading the snooze
      const due = shouldNudge({
        signedOut: true,
        pathname,
        consentAnswered: consent === 'all' || consent === 'essential',
        shownThisVisit: sessionStorage.getItem(SHOWN_KEY) === '1',
        snoozedAt: snoozedAt.current,
        pagesThisVisit: Number(sessionStorage.getItem(PAGES_KEY) ?? '0'),
        msOnSite: Date.now() - startedAt.current,
        now: Date.now(),
      });
      if (due) {
        sessionStorage.setItem(SHOWN_KEY, '1');
        openSignUp();
      }
    };
    check();
    const timer = setInterval(check, 5_000);
    return () => clearInterval(timer);
  }, [pathname, consent, state.status, openSignUp]);

  const closeDialog = useCallback((snooze: boolean) => {
    // "Not now" on the unprompted suggestion snoozes it for a week; closing
    // the dialog a locked feature opened does not.
    if (snooze) {
      const now = Date.now();
      snoozedAt.current = now;
      void set(SNOOZE_KEY, now, prefsStore()).catch(() => undefined);
    }
    setDialog({ open: false, feature: null });
  }, []);

  const value = useMemo<AuthValue>(
    () => ({ ...state, requireAccount, openSignUp }),
    [state, requireAccount, openSignUp],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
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

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>.');
  return ctx;
}
