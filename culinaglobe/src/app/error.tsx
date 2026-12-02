'use client';

import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';

/**
 * The last line of defence. It never shows the raw error to the user — an
 * unexpected failure is a programmer error, and its message is for the logs
 * (ADR-014).
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[culinaglobe] unhandled', error);
  }, [error]);

  return (
    <div className="mx-auto grid min-h-[60vh] max-w-xl place-items-center px-4 py-16 text-center">
      <div>
        <span className="bg-danger-soft text-danger mx-auto grid h-16 w-16 place-items-center rounded-(--radius-md)">
          <AlertTriangle size={28} aria-hidden />
        </span>
        <h1 className="display-italic mt-6 text-[clamp(1.9rem,5vw,2.6rem)] leading-tight">
          Something went wrong on our side
        </h1>
        <p className="text-text-muted mt-3 text-[15px] leading-relaxed">
          Not your fault, and nothing you saved has been lost — the saved list and shopping list
          live in this browser.
        </p>
        {error.digest ? (
          <p className="meta text-text-dim mt-4 text-[11px]">Reference: {error.digest}</p>
        ) : null}
        <button
          type="button"
          onClick={reset}
          className="bg-accent text-text-on-accent hover:bg-accent-hot mt-7 inline-flex h-12 items-center rounded-(--radius-sm) px-6 text-[15px] font-medium transition-colors"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
