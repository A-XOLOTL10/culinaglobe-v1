'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { UserRound } from 'lucide-react';
import { authConfigured } from '../config';
import { getBrowserSupabase } from '../supabaseBrowser';

interface Who {
  name: string | null;
  avatar: string | null;
}

const NO_AGE_CHECK_NEEDED = /^\/(welcome|sign-in|auth|privacy|terms|health-and-allergens)(\/|$)/;

/**
 * Header account control. Client-side on purpose: reading the session on the
 * server would make every page dynamic and lose static rendering (slower LCP).
 *
 * Also the safety net for the age check: someone who signed in (e.g. with
 * Google One Tap) but closed the tab before answering is sent back to it.
 */
export function AccountButton() {
  const pathname = usePathname();
  const router = useRouter();
  const [who, setWho] = useState<Who | null | undefined>(undefined);

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) return;

    async function load(userId: string | undefined) {
      if (!userId || !supabase) {
        setWho(null);
        return;
      }
      const { data } = await supabase
        .from('profiles')
        .select('display_name, avatar_url, age_confirmed_at')
        .eq('id', userId)
        .maybeSingle();
      setWho({ name: data?.display_name ?? null, avatar: data?.avatar_url ?? null });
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

  if (!authConfigured) return null;

  // Same footprint in every state, so the header never shifts.
  if (who === undefined) {
    return <span className="bg-surface-2 block h-9 w-9 rounded-full" aria-hidden />;
  }

  if (who === null) {
    return (
      <Link
        href={`/sign-in?next=${encodeURIComponent(pathname)}`}
        className="border-line text-text hover:bg-surface-2 inline-flex h-9 items-center rounded-full border px-3.5 text-[13px] font-medium transition-colors"
      >
        Sign in
      </Link>
    );
  }

  return (
    <Link
      href="/account"
      aria-label={`Your account${who.name ? `: ${who.name}` : ''}`}
      className="border-line hover:border-line-strong grid h-9 w-9 place-items-center overflow-hidden rounded-full border"
    >
      {who.avatar ? (
        // Provider avatars come from many hosts; a plain img avoids listing
        // every one in next.config. 36px, so optimisation would gain nothing.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={who.avatar}
          alt=""
          width={36}
          height={36}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      ) : (
        <UserRound size={17} className="text-text-muted" aria-hidden />
      )}
    </Link>
  );
}
