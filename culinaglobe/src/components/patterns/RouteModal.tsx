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
 *
 * Scrolling: the <dialog> itself is the scroll container, pinned to exactly the
 * viewport (h-dvh). If it were allowed to grow with its content, the bottom of a
 * long recipe would sit below the screen with nothing able to scroll it, because
 * the page behind is locked (see `html:has(dialog[open])` in globals.css).
 */
export function RouteModal({ children, label }: { children: React.ReactNode; label: string }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  // Moving between recipes inside the modal (e.g. a sibling dish) reuses this
  // component, so start each recipe at its top rather than mid-page.
  useEffect(() => {
    ref.current?.scrollTo({ top: 0 });
  }, [label]);

  const close = useCallback(() => {
    router.back();
  }, [router]);

  // A click whose target is the dialog or the centring wrapper landed outside
  // the panel — i.e. on the dimmed backdrop.
  const closeOnBackdrop = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) close();
  };

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        // Let React drive the close so `router.back()` runs exactly once.
        e.preventDefault();
        close();
      }}
      onClick={closeOnBackdrop}
      className="route-modal fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-transparent p-0 backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <div
        onClick={closeOnBackdrop}
        className="flex min-h-full items-start justify-center p-0 sm:px-6 sm:py-10"
      >
        <div className="route-modal-panel border-line bg-bg relative w-full max-w-4xl rounded-none shadow-(--shadow-modal) sm:rounded-(--radius-lg) sm:border">
          {/* Its own sticky row rather than a floated corner button — otherwise
              it lands on top of the recipe's save button. It sticks to the top
              of the dialog (the scroll container), so it is always reachable. */}
          <div className="bg-bg/90 sticky top-0 z-[3] flex justify-end px-4 pt-4 pb-2 backdrop-blur sm:rounded-t-(--radius-lg) sm:px-6">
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
