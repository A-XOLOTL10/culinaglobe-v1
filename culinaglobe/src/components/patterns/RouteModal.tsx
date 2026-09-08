'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';

/**
 * The shell for an intercepted route (ADR: modals must have URLs).
 *
 * Built on the native <dialog> element on purpose: `showModal()` gives us the
 * focus trap, the inert background, the Escape key and the top-layer stacking
 * that a div-based modal has to reimplement badly. Closing means going back,
 * because the URL is what opened it.
 */
export function RouteModal({ children, label }: { children: React.ReactNode; label: string }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    // The page behind must not scroll while a modal owns the screen.
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const close = useCallback(() => {
    router.back();
  }, [router]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={close}
      onCancel={(e) => {
        // Let React drive the close so `router.back()` runs exactly once.
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        // Clicking the backdrop means clicking the dialog itself — anything
        // inside the panel stops the event before it reaches here.
        if (e.target === ref.current) close();
      }}
      className="route-modal m-0 max-h-none max-w-none bg-transparent p-0 backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <div className="flex min-h-dvh w-screen items-start justify-center overflow-y-auto p-0 sm:p-6">
        <div
          onClick={(e) => e.stopPropagation()}
          className="border-line bg-bg relative w-full max-w-4xl rounded-none shadow-[0_40px_120px_-20px_rgb(0_0_0/0.8)] sm:rounded-[--radius-lg] sm:border"
        >
          {/* Its own sticky row rather than a floated corner button — otherwise
              it lands on top of the recipe's save button. */}
          <div className="bg-bg/90 sticky top-0 z-[3] flex justify-end px-4 pt-4 pb-2 backdrop-blur sm:px-6">
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="border-line bg-surface text-text-muted hover:border-line-strong hover:text-text grid h-11 w-11 place-items-center rounded-full border transition-colors"
            >
              <X size={18} aria-hidden />
            </button>
          </div>
          <div className="px-4 pb-8 sm:px-8">{children}</div>
        </div>
      </div>
    </dialog>
  );
}
