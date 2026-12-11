import type { Metadata } from 'next';
import Link from 'next/link';
import { WifiOff } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Offline',
  robots: { index: false, follow: false },
};

/**
 * Shown by the service worker when you are offline and the page you asked
 * for was not saved on this device. Recipes you opened recently still work.
 */
export default function OfflinePage() {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <span className="bg-surface-2 text-text-muted mx-auto grid h-14 w-14 place-items-center rounded-full">
        <WifiOff size={24} aria-hidden />
      </span>
      <h1 className="display-italic mt-5 text-[2rem] leading-tight">You’re offline</h1>
      <p className="text-text-muted mt-3 text-[15px] leading-relaxed">
        This page isn’t saved on your device yet. Recipes you opened recently, your saved recipes
        and your shopping list still work without a connection.
      </p>
      <div className="mt-6 flex justify-center gap-2">
        <Link
          href="/saved"
          className="bg-accent text-text-on-accent rounded-full px-4 py-2 text-sm font-medium"
        >
          Saved recipes
        </Link>
        <Link href="/shopping-list" className="border-line rounded-full border px-4 py-2 text-sm">
          Shopping list
        </Link>
      </div>
    </div>
  );
}
