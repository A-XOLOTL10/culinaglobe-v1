'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import {
  Bookmark,
  BookmarkMinus,
  Check,
  CircleAlert,
  Info,
  ShoppingBag,
  Trash2,
  X,
  type LucideIcon,
} from 'lucide-react';

/**
 * One way to confirm an action, everywhere: `notify({...})`.
 *
 * The notification takes the colour of the kitchen it is about (Nigerian
 * orange, Japanese pink…), so it feels part of the page the person is on.
 * Actions with no kitchen use the site accent. It never moves focus and never
 * closes a modal — the person stays exactly where they were (see
 * NotificationHost for how it shows above an open recipe modal).
 *
 * Use it for things whose result is not otherwise visible (saved, added to
 * the list, signed out) and for anything that can be undone. Do not use it
 * for changes the person can already see happen (ticking an ingredient,
 * changing servings) — that is noise.
 */

const ICONS = {
  saved: Bookmark,
  unsaved: BookmarkMinus,
  list: ShoppingBag,
  removed: Trash2,
  success: Check,
  info: Info,
  error: CircleAlert,
} satisfies Record<string, LucideIcon>;

export type NotifyIcon = keyof typeof ICONS;

export interface NotifyOptions {
  title: string;
  description?: string;
  /** Cuisine theme key (e.g. "nigerian"). Omit for site-wide actions. */
  kitchen?: string;
  icon?: NotifyIcon;
  /** 'error' uses the danger colour regardless of kitchen. */
  tone?: 'default' | 'error';
  /** One action: an in-app link, or a callback such as Undo. */
  action?: { label: string; href: string } | { label: string; onClick: () => void };
  /** Milliseconds; Undo notifications stay longer so there is time to react. */
  duration?: number;
  /** Re-using an id replaces that notification instead of stacking a new one. */
  id?: string;
}

export function notify(opts: NotifyOptions): string | number {
  const hasUndo = opts.action !== undefined && 'onClick' in opts.action;
  return toast.custom((id) => <KitchenToast toastId={id} {...opts} />, {
    duration: opts.duration ?? (hasUndo ? 7000 : 4000),
    ...(opts.id ? { id: opts.id } : {}),
  });
}

function KitchenToast({
  toastId,
  title,
  description,
  kitchen,
  icon = 'success',
  tone = 'default',
  action,
}: NotifyOptions & { toastId: string | number }) {
  const Icon = ICONS[tone === 'error' ? 'error' : icon];
  const dismiss = () => toast.dismiss(toastId);

  return (
    <div
      data-cuisine={kitchen}
      data-tone={tone}
      className="cg-toast border-line bg-surface/95 flex w-[min(400px,calc(100vw-2rem))] items-start gap-3 rounded-(--radius-md) border border-l-4 p-3 pr-2 shadow-2xl backdrop-blur-xl"
    >
      <span className="cg-toast-icon grid h-8 w-8 shrink-0 place-items-center rounded-full">
        <Icon size={16} aria-hidden />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-text text-[14px] leading-snug font-medium">{title}</p>
        {description ? (
          <p className="text-text-muted mt-0.5 text-[12.5px] leading-snug">{description}</p>
        ) : null}
      </div>
      {action ? (
        'href' in action ? (
          <Link
            href={action.href}
            onClick={dismiss}
            className="cg-toast-action shrink-0 self-center rounded-full px-3 py-1.5 text-[12.5px] font-semibold"
          >
            {action.label}
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => {
              action.onClick();
              dismiss();
            }}
            className="cg-toast-action shrink-0 self-center rounded-full px-3 py-1.5 text-[12.5px] font-semibold"
          >
            {action.label}
          </button>
        )
      ) : null}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss notification"
        className="text-text-dim hover:text-text grid h-7 w-7 shrink-0 place-items-center rounded-full"
      >
        <X size={14} aria-hidden />
      </button>
    </div>
  );
}
