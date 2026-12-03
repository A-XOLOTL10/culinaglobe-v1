'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Captions, Film, ListVideo } from 'lucide-react';
import { FEATURES } from '@/config/features';
import { parseVideoUrl } from '@/lib/media/video';
import {
  PLAYER_ORIGIN,
  playerUrl,
  readPlayerMessage,
  seekMessages,
  subscribeMessages,
} from '@/lib/media/player';
import { formatClock } from '@/lib/resume/resume';
import { cn } from '@/lib/utils';
import type { DishVideo } from '../data/dishVideo';

export interface VideoProgress {
  seconds: number;
  duration: number;
  playing: boolean;
}

const noop = () => () => undefined;
/** The visitor's language ("fr", "pt-BR"…); "en" while rendering on the server. */
function useViewerLanguage(): string {
  return useSyncExternalStore(
    noop,
    () => navigator.language || 'en',
    () => 'en',
  );
}

/**
 * A recipe's video, or an honest "coming soon" when no chef has filmed it yet —
 * the written method always stands on its own.
 *
 * Playback is YouTube's (or Vimeo's) own embedded player, so viewers get all
 * of its features: captions and auto-translated subtitles (CC and ⚙ menu),
 * audio-language choice where the creator uploaded several, speed, quality,
 * chapters on the progress bar, fullscreen and picture-in-picture. We never
 * download or re-host videos — YouTube's terms require playing them in its player.
 *
 * On top of that we add:
 *   - the player's menus and preferred captions in the viewer's language,
 *     with captions switched on when the video is in a different language;
 *   - the chapters as a clickable list that jumps the video;
 *   - resume where the viewer stopped (`startAt`) and progress (`onProgress`),
 *     via the players' postMessage protocol — no SDK scripts are loaded;
 *   - credit to the creator's channel.
 *
 * The iframe src is rebuilt from a validated id by parseVideoUrl, never taken
 * from content as-is; the Content-Security-Policy only allows these two players.
 */
export function RecipeVideo({
  videoUrl,
  dishVideo,
  title,
  startAt = 0,
  onProgress,
}: {
  /** A video URL written into the recipe itself. */
  videoUrl?: string;
  /** An approved YouTube tutorial from dish_videos — preferred when present. */
  dishVideo?: DishVideo | null;
  title: string;
  startAt?: number;
  onProgress?: (p: VideoProgress) => void;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const lang = useViewerLanguage();
  const [now, setNow] = useState(startAt);

  // Memoised: a new object every render would re-subscribe to the player.
  const video = useMemo(() => {
    const url = dishVideo ? `https://www.youtube.com/watch?v=${dishVideo.youtubeId}` : videoUrl;
    const parsed = url ? parseVideoUrl(url) : null;
    return parsed?.ok ? parsed.value : null;
  }, [dishVideo, videoUrl]);

  const chapters = dishVideo?.chapters ?? [];
  // Captions on from the start when the video is not in the viewer's language.
  const captions =
    dishVideo?.audioLanguage != null &&
    dishVideo.audioLanguage.split('-')[0] !== lang.split('-')[0];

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
      if (msg.seconds !== undefined) {
        // Re-render at most once a second, for the active-chapter highlight.
        if (Math.floor(msg.seconds) !== Math.floor(state.seconds)) setNow(msg.seconds);
        state.seconds = msg.seconds;
      }
      if (msg.duration !== undefined) state.duration = msg.duration;
      if (msg.playing !== undefined) state.playing = msg.playing;
      if (msg.seconds !== undefined || msg.playing !== undefined) {
        onProgressRef.current?.({ ...state });
      }
    };
    window.addEventListener('message', onMessage);
    frame.addEventListener('load', subscribe);
    return () => {
      window.removeEventListener('message', onMessage);
      frame.removeEventListener('load', subscribe);
    };
  }, [video, startAt]);

  function jumpTo(seconds: number) {
    if (!video) return;
    for (const m of seekMessages(video.provider, seconds)) {
      frameRef.current?.contentWindow?.postMessage(m, PLAYER_ORIGIN[video.provider]);
    }
    setNow(seconds);
  }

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

  const activeChapter = chapters.reduce((active, c, i) => (c.start <= now + 0.5 ? i : active), -1);

  return (
    <figure className="space-y-3">
      <div className="border-line relative aspect-video overflow-hidden rounded-(--radius-lg) border bg-black">
        <iframe
          ref={frameRef}
          // A new start time or language means a new player, so key it.
          key={`${startAt}:${lang}`}
          src={playerUrl(video, startAt, { lang, captions })}
          title={`Video: how to cook ${title}`}
          loading="lazy"
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      </div>

      {chapters.length > 0 ? (
        <div>
          <p className="eyebrow text-text-dim mb-2 flex items-center gap-1.5">
            <ListVideo size={13} aria-hidden /> In this video
          </p>
          <ol className="flex gap-2 overflow-x-auto pb-1">
            {chapters.map((c, i) => (
              <li key={`${c.start}-${c.title}`} className="shrink-0">
                <button
                  type="button"
                  onClick={() => jumpTo(c.start)}
                  aria-current={i === activeChapter ? 'step' : undefined}
                  className={cn(
                    'flex max-w-[220px] items-center gap-2 rounded-full border px-3 py-1.5 text-left text-[12.5px] transition-colors',
                    i === activeChapter
                      ? 'border-transparent bg-[var(--cuisine,var(--color-accent))] text-[#0b0b0b]'
                      : 'border-line bg-surface-2 text-text-muted hover:text-text',
                  )}
                >
                  <span className="font-mono text-[11px] opacity-80">{formatClock(c.start)}</span>
                  <span className="truncate">{c.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <figcaption className="meta text-text-dim flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
        {dishVideo ? (
          <span>
            Video by{' '}
            <a
              href={`https://www.youtube.com/channel/${encodeURIComponent(dishVideo.channelId)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-text underline"
            >
              {dishVideo.channelTitle}
            </a>{' '}
            on YouTube
          </span>
        ) : (
          <span>Video hosted on {video.provider === 'youtube' ? 'YouTube' : 'Vimeo'}</span>
        )}
        {dishVideo?.hasCaptions ? (
          <span className="inline-flex items-center gap-1">
            <Captions size={12} aria-hidden /> Captions — change language in ⚙
          </span>
        ) : null}
        <a href={video.watchUrl} target="_blank" rel="noopener noreferrer" className="underline">
          Open on {video.provider === 'youtube' ? 'YouTube' : 'Vimeo'}
        </a>
      </figcaption>
    </figure>
  );
}
