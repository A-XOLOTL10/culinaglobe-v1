'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { parentPath, showsBackButton } from '@/lib/navigation/parentPath';

/** True once this tab has moved between pages of the site without a reload. */
let navigatedInApp = false;

/**
 * An on-page Back button for every page except home, for people who do not
 * use (or do not have) a browser back button or swipe gesture.
 *
 * It behaves like the browser's back when the previous page was on this
 * site, so scroll position and filters come back too. Opened from a shared
 * link or a search engine, "back" would leave CulinaGlobe — so instead it
 * goes up one level (a recipe → all recipes, anything else → home).
 */
export function BackButton() {
  const pathname = usePathname();
  const router = useRouter();
  const first = useRef(pathname);

  useEffect(() => {
    if (pathname !== first.current) navigatedInApp = true;
  }, [pathname]);

  if (!showsBackButton(pathname)) return null;

  function goBack() {
    const fromThisSite =
      navigatedInApp ||
      (document.referrer !== '' && new URL(document.referrer).origin === window.location.origin);
    if (fromThisSite && window.history.length > 1) router.back();
    else router.push(parentPath(pathname));
  }

  return (
    <div className="mx-auto max-w-[1400px] px-4 pt-4 sm:px-6">
      <button
        type="button"
        onClick={goBack}
        className="text-text-muted hover:text-text hover:bg-surface-2 -ml-2 inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13.5px] transition-colors"
      >
        <ArrowLeft size={16} aria-hidden />
        Back
      </button>
    </div>
  );
}
