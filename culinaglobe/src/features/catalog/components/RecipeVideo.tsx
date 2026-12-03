'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Film } from 'lucide-react';
import { FEATURES } from '@/config/features';
import { parseVideoUrl } from '@/lib/media/video';
import { PLAYER_ORIGIN, playerUrl, readPlayerMessage, subscribeMessages } from '@/lib/media/player';

export interface VideoProgress {
  seconds: number;
  duration: number;
  playing: boolean;
}

/**
 * A recipe's video, or an honest "coming soon" when no chef has filmed it yet —
 * the written method always stands on its own.
 *
 * The iframe src is rebuilt from a validated id by parseVideoUrl, never taken
 * from content as-is, and the Content-Security-Policy only allows frames from
 * the two providers that function can produce.
 *
 * `startAt` resumes where the viewer stopped; `onProgress` reports position
 * (via the players' postMessage protocol — no SDK scripts are loaded).
 */
export function RecipeVideo({
  videoUrl,
  title,
  startAt = 0,
  onProgress,
}: {
  videoUrl?: string;
  title: string;
  startAt?: number;
  onProgress?: (p: VideoProgress) => void;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  // Memoised: a new object every render would re-subscribe to the player.
  const video = useMemo(() => {
    const parsed = videoUrl ? parseVideoUrl(videoUrl) : null;
    return parsed?.ok ? parsed.value : null;
  }, [videoUrl]);
  const onProgressRef = useRef(onProgress);
  useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!video || !frame) return;
    const state: VideoProgress = { seconds: startAt, duration: 0, playing: false };

    const subscribe = () => {
      for (const m of subscribeMessages(video.provider)) {
        frame.contentWindow?.postMessage(m, PLAYER_ORIGIN[video.provider]);
      }
    };
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.contentWindow) return;
      const msg = readPlayerMessage(video.provider, e.origin, e.data);
      if (!msg) return;
      if (msg.ready && video.provider === 'vimeo') subscribe();
      if (msg.seconds !== undefined) state.seconds = msg.seconds;
      if (msg.duration !== undefined) state.duration = msg.duration;
      if (msg.playing !== undefined) state.playing = msg.playing;
      if (msg.seconds !== undefined || msg.playing !== undefined)
        onProgressRef.current?.({ ...state });
    };
    window.addEventListener('message', onMessage);
    frame.addEventListener('load', subscribe);
    return () => {
      window.removeEventListener('message', onMessage);
      frame.removeEventListener('load', subscribe);
    };
  }, [video, startAt]);

  if (FEATURES.video === 'off') return null;

  if (!video) {
    return (
      <div className="border-line bg-surface-2 flex items-center gap-3 rounded-(--radius-md) border border-dashed p-4">
        <Film size={18} className="text-text-dim shrink-0" aria-hidden />
        <p className="text-text-muted text-[13.5px]">
          <strong className="text-text font-medium">Video coming soon.</strong> No chef has filmed
          this dish yet — the written steps below are complete on their own.
        </p>
      </div>
    );
  }

  return (
    <figure className="space-y-2">
      <div className="border-line relative aspect-video overflow-hidden rounded-(--radius-lg) border bg-black">
        <iframe
          ref={frameRef}
          // A new start time means a new player, so key it.
          key={startAt}
          src={playerUrl(video, startAt)}
          title={`Video: how to cook ${title}`}
          loading="lazy"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      </div>
      <figcaption className="meta text-text-dim text-[11px]">
        Video hosted on {video.provider === 'youtube' ? 'YouTube' : 'Vimeo'}.{' '}
        <a href={video.watchUrl} target="_blank" rel="noopener noreferrer" className="underline">
          Open it there
        </a>{' '}
        if it does not load.
      </figcaption>
    </figure>
  );
}
