'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserRound } from 'lucide-react';
import { authConfigured } from '../config';
import { useAuth } from '../AuthProvider';

/**
 * Header account control. Reads the shared sign-in state (AuthProvider) in
 * the browser, so every page stays static.
 */
export function AccountButton() {
  const pathname = usePathname();
  const { status, name, avatar } = useAuth();

  if (!authConfigured) return null;

  // Same footprint in every state, so the header never shifts.
  if (status === 'loading') {
    return <span className="bg-surface-2 block h-9 w-9 rounded-full" aria-hidden />;
  }

  if (status === 'signed-out') {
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
      aria-label={`Your account${name ? `: ${name}` : ''}`}
      className="border-line hover:border-line-strong grid h-9 w-9 place-items-center overflow-hidden rounded-full border"
    >
      {avatar ? (
        // Provider avatars come from many hosts; a plain img avoids listing
        // every one in next.config. 36px, so optimisation would gain nothing.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatar}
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
