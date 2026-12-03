'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { track } from '@/features/activity/tracker';
import { setVideoPlaying } from '@/features/activity/ActivityTracker';
import { loadResume, saveResumePoint } from './resumeStore';

interface RecipeInfo {
  slug: string;
  title: string;
  imageUrl?: string;
  cuisineKey: string;
  stepCount: number;
}

const SAVE_EVERY_MS = 15_000;
const TICK_MS = 5_000;

/** The element that actually scrolls: the modal <dialog> if open, else the page. */
function scrollerOf(root: HTMLElement | null): HTMLElement | null {
  return (root?.closest('dialog') as HTMLElement | null) ?? null;
}

function scrollRatio(scroller: HTMLElement | null): number {
  if (scroller) {
    const max = scroller.scrollHeight - scroller.clientHeight;
    return max > 0 ? Math.min(1, scroller.scrollTop / max) : 0;
  }
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, window.scrollY / max) : 0;
}

/**
 * Remembers where someone is in a recipe — how far they scrolled, which
 * step is on screen, how far into the video — on this device, and puts
 * them back there when they arrive with `?resume=1` (from the "Continue
 * where you left off" prompt).
 */
export function useRecipeResume(
  recipe: RecipeInfo,
  rootRef: RefObject<HTMLElement | null>,
  opts: { tab: string; openMethod: () => void },
) {
  const [videoStart, setVideoStart] = useState(0);
  const scroll = useRef(0);
  const step = useRef<number | undefined>(undefined);
  const video = useRef<{ seconds?: number; duration?: number }>({});
  const seconds = useRef(0);
  const milestones = useRef(new Set<string>());
  const { openMethod } = opts;

  const save = useCallback(() => {
    const spent = seconds.current;
    seconds.current = 0;
    const meaningful = scroll.current > 0.05 || (video.current.seconds ?? 0) > 5 || spent >= 10;
    if (!meaningful) return;
    void saveResumePoint({
      slug: recipe.slug,
      title: recipe.title,
      ...(recipe.imageUrl ? { imageUrl: recipe.imageUrl } : {}),
      cuisineKey: recipe.cuisineKey,
      scroll: scroll.current,
      ...(step.current !== undefined ? { step: step.current, stepCount: recipe.stepCount } : {}),
      ...(video.current.seconds !== undefined ? { videoSeconds: video.current.seconds } : {}),
      ...(video.current.duration ? { videoDuration: video.current.duration } : {}),
      updatedAt: Date.now(),
      addSeconds: spent,
    });
  }, [recipe]);

  // Arrival: count the visit, and resume if asked to.
  useEffect(() => {
    track('dish_view', { dishSlug: recipe.slug });
    const url = new URL(window.location.href);
    const resuming = url.searchParams.get('resume') === '1';
    if (resuming) {
      url.searchParams.delete('resume');
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    }

    let cancelled = false;
    void loadResume().then((state) => {
      if (cancelled) return;
      const point = state.points.find((p) => p.slug === recipe.slug);
      void saveResumePoint({
        slug: recipe.slug,
        title: recipe.title,
        ...(recipe.imageUrl ? { imageUrl: recipe.imageUrl } : {}),
        cuisineKey: recipe.cuisineKey,
        scroll: point?.scroll ?? 0,
        ...(point?.step !== undefined ? { step: point.step, stepCount: recipe.stepCount } : {}),
        ...(point?.videoSeconds !== undefined ? { videoSeconds: point.videoSeconds } : {}),
        ...(point?.videoDuration !== undefined ? { videoDuration: point.videoDuration } : {}),
        updatedAt: point?.updatedAt ?? Date.now(),
        newVisit: true,
      });
      if (!resuming || !point) return;

      if (point.videoSeconds !== undefined || point.step !== undefined) openMethod();
      if (point.videoSeconds !== undefined) setVideoStart(Math.floor(point.videoSeconds));
      // Let the method tab render before scrolling to it.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const root = rootRef.current;
          const target =
            point.step !== undefined
              ? root?.querySelector<HTMLElement>(`[data-step="${point.step}"]`)
              : null;
          if (target) {
            target.scrollIntoView({ block: 'start', behavior: 'smooth' });
            return;
          }
          const scroller = scrollerOf(root);
          const el = scroller ?? document.documentElement;
          const max = el.scrollHeight - (scroller ? scroller.clientHeight : window.innerHeight);
          (scroller ?? window).scrollTo({ top: max * point.scroll, behavior: 'smooth' });
        }),
      );
    });
    return () => {
      cancelled = true;
    };
    // Once per dish.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipe.slug]);

  // Follow scroll position and reading time; save periodically and on leave.
  useEffect(() => {
    const scroller = scrollerOf(rootRef.current);
    const target: HTMLElement | Window = scroller ?? window;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        scroll.current = scrollRatio(scroller);
      });
    };
    target.addEventListener('scroll', onScroll, { passive: true });
    const tick = setInterval(() => {
      if (document.visibilityState === 'visible') seconds.current += TICK_MS / 1000;
    }, TICK_MS);
    const saver = setInterval(save, SAVE_EVERY_MS);
    const onHide = () => {
      if (document.visibilityState === 'hidden') save();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', save);
    return () => {
      target.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
      clearInterval(tick);
      clearInterval(saver);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', save);
      save();
      setVideoPlaying(false);
    };
  }, [rootRef, save]);

  // Which method step is on screen (only while the method tab is shown).
  useEffect(() => {
    const root = rootRef.current;
    if (!root || opts.tab !== 'method') return;
    const steps = root.querySelectorAll<HTMLElement>('[data-step]');
    if (steps.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .map((e) => Number((e.target as HTMLElement).dataset.step))
          .filter(Number.isFinite);
        if (visible.length) step.current = Math.min(...visible);
      },
      { rootMargin: '-20% 0px -50% 0px' },
    );
    steps.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [rootRef, opts.tab]);

  /** Called by the video player with its position. */
  const onVideoProgress = useCallback(
    (p: { seconds: number; duration: number; playing: boolean }) => {
      video.current = { seconds: p.seconds, duration: p.duration };
      setVideoPlaying(p.playing);
      const once = (key: string, fn: () => void) => {
        if (!milestones.current.has(key)) {
          milestones.current.add(key);
          fn();
        }
      };
      if (p.playing) once('play', () => track('video_play', { dishSlug: recipe.slug }));
      if (p.duration > 0) {
        const pct = (p.seconds / p.duration) * 100;
        for (const q of [25, 50, 75]) {
          if (pct >= q) {
            once(`q${q}`, () =>
              track('video_progress', { dishSlug: recipe.slug, detail: { percent: q } }),
            );
          }
        }
        if (pct >= 95) once('done', () => track('video_complete', { dishSlug: recipe.slug }));
      }
    },
    [recipe.slug],
  );

  return { videoStart, onVideoProgress };
}
