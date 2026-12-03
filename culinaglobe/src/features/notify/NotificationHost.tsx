'use client';

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Toaster } from 'sonner';

/**
 * Where notifications live — and why it moves.
 *
 * Recipe modals use the native <dialog> with showModal(). That puts the
 * dialog in the browser's "top layer", above EVERYTHING else no matter the
 * z-index, and makes the rest of the page inert (unclickable). A normal
 * toast container would therefore sit hidden behind an open modal, and its
 * Undo button could not be pressed.
 *
 * So the one <Toaster> renders into a small holder element, and that holder
 * is physically moved into whichever modal dialog is open — and back to
 * <body> when it closes. The Toaster itself never remounts, so notifications
 * on screen survive a modal opening or closing.
 */

/** True in the browser, false during server rendering — without an extra render. */
const noop = () => () => undefined;
function useIsClient(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

export function NotificationHost() {
  const isClient = useIsClient();
  // One holder element for the life of the component, created on first client render.
  const holder = useMemo(() => {
    if (!isClient) return null;
    const el = document.createElement('div');
    el.dataset.notifications = '';
    return el;
  }, [isClient]);

  useEffect(() => {
    const el = holder;
    if (!el) return;
    document.body.appendChild(el);

    const place = () => {
      const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
      const target = dialogs[dialogs.length - 1] ?? document.body;
      if (el.parentElement !== target) target.appendChild(el);
    };
    place();

    // Re-place whenever a dialog opens/closes or is added/removed. Batched to
    // one check per frame, however many DOM changes happen in it.
    let frame = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open'],
    });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      el.remove();
    };
  }, [holder]);

  if (!holder) return null;
  return createPortal(
    <Toaster
      position="bottom-center"
      offset={20}
      mobileOffset={12}
      gap={10}
      visibleToasts={3}
      containerAriaLabel="Notifications"
      toastOptions={{ unstyled: true }}
    />,
    holder,
  );
}
