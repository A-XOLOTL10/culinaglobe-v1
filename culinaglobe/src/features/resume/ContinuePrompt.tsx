'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Play, X } from 'lucide-react';
import { DishImage } from '@/components/patterns/DishImage';
import { formatClock, pickSuggestion, type Suggestion } from '@/lib/resume/resume';
import { track } from '@/features/activity/tracker';
import { useConsent } from '@/features/consent/consentClient';
import { dismissResume, loadResume } from './resumeStore';

const SHOWN_KEY = 'cg-resume-shown';
const QUIET_PATHS = /^\/(sign-in|welcome|account|auth|api-docs)(\/|$)/;

/**
 * A small picture-in-picture card: "Continue where you left off". Shown at
 * most once per visit, never on top of the cookie question, never for the
 * dish already on screen, and gone for good with one tap on ✕.
 */
export function ContinuePrompt() {
  const pathname = usePathname();
  const consent = useConsent();
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);

  useEffect(() => {
    // Wait until the cookie question is answered so the two never stack.
    if (consent === undefined || consent === null) return;
    if (QUIET_PATHS.test(pathname)) return;
    if (sessionStorage.getItem(SHOWN_KEY)) return;

    let cancelled = false;
    const currentSlug = pathname.startsWith('/recipes/') ? pathname.split('/')[2] : undefined;
    void loadResume().then((state) => {
      if (cancelled) return;
      const pick = pickSuggestion(state, {
        now: Date.now(),
        ...(currentSlug ? { currentSlug } : {}),
      });
      if (!pick) return;
      sessionStorage.setItem(SHOWN_KEY, '1');
      setSuggestion(pick);
      track('resume_shown', { dishSlug: pick.point.slug, detail: { kind: pick.kind } });
    });
    return () => {
      cancelled = true;
    };
  }, [pathname, consent]);

  if (!suggestion) return null;
  const { point, kind } = suggestion;

  const progress =
    kind === 'video' && point.videoDuration
      ? point.videoSeconds! / point.videoDuration
      : kind === 'step' && point.stepCount
        ? point.step! / point.stepCount
        : point.scroll;

  const where =
    kind === 'video'
      ? `${formatClock(point.videoSeconds!)} into the video`
      : kind === 'step'
        ? `Step ${point.step} of ${point.stepCount}`
        : `${Math.round(point.scroll * 100)}% read`;

  function close() {
    track('resume_dismissed', { dishSlug: point.slug });
    void dismissResume(point.slug);
    setSuggestion(null);
  }

  return (
    <aside
      aria-label="Continue where you left off"
      className="border-line bg-surface/95 fixed bottom-4 left-4 z-(--z-toast) w-[min(340px,calc(100vw-2rem))] overflow-hidden rounded-(--radius-lg) border shadow-2xl backdrop-blur-xl"
    >
      <div className="flex gap-3 p-3">
        <div className="relative w-24 shrink-0 overflow-hidden rounded-(--radius-sm)">
          <DishImage
            {...(point.imageUrl ? { src: point.imageUrl } : {})}
            alt=""
            title={point.title}
            cuisineKey={point.cuisineKey}
            aspect="4/3"
          />
          {kind === 'video' ? (
            <span className="absolute inset-0 grid place-items-center bg-black/30">
              <Play size={20} className="fill-white text-white" aria-hidden />
            </span>
          ) : null}
        </div>
        <div className="min-w-0 flex-1">
          <p className="eyebrow text-accent text-[10px]">
            {kind === 'video' ? 'Continue watching' : 'Continue cooking'}
          </p>
          <p className="truncate text-[14px] font-medium">{point.title}</p>
          <p className="text-text-dim text-[12px]">{where}</p>
          <Link
            href={`/recipes/${point.slug}?resume=1`}
            onClick={() => {
              track('resume_accepted', { dishSlug: point.slug, detail: { kind } });
              setSuggestion(null);
            }}
            className="bg-accent text-text-on-accent hover:bg-accent-hot mt-2 inline-flex h-8 items-center rounded-full px-3 text-[12.5px] font-medium"
          >
            Continue
          </Link>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Dismiss"
          className="text-text-dim hover:text-text -mt-1 -mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-full"
        >
          <X size={16} aria-hidden />
        </button>
      </div>
      <div className="bg-line h-1" aria-hidden>
        <div
          className="bg-accent h-full"
          style={{ width: `${Math.round(Math.min(1, progress) * 100)}%` }}
        />
      </div>
    </aside>
  );
}
