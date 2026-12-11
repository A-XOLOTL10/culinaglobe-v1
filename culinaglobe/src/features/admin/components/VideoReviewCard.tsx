'use client';

import { useState, useTransition } from 'react';
import Image from 'next/image';
import { Check, Captions, ListOrdered, Play, RotateCcw, Star, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { notify } from '@/features/notify/notify';
import { reviewVideo } from '../videoActions';

export interface ReviewVideo {
  id: string;
  youtubeId: string;
  title: string;
  channelTitle: string;
  durationSeconds: number;
  viewCount: number | null;
  hasCaptions: boolean;
  chapterCount: number;
  thumbnailUrl: string | null;
  score: number;
  status: 'candidate' | 'approved' | 'rejected';
  isPrimary: boolean;
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

function clock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * One video to review: watch it here (loaded only when asked, so the page
 * stays fast), then approve, reject or make it the dish's main video.
 */
export function VideoReviewCard({ video, kitchen }: { video: ReviewVideo; kitchen: string }) {
  const [playing, setPlaying] = useState(false);
  const [pending, startTransition] = useTransition();
  const safeId = YOUTUBE_ID.test(video.youtubeId) ? video.youtubeId : null;

  function decide(decision: 'approve' | 'reject' | 'undo' | 'primary', label: string) {
    startTransition(async () => {
      const result = await reviewVideo({ id: video.id, decision });
      if (result.ok) notify({ title: label, description: video.title, kitchen, icon: 'success' });
      else notify({ title: 'Not saved', description: result.message, tone: 'error' });
    });
  }

  const badge =
    video.status === 'approved'
      ? video.isPrimary
        ? 'Live · main video'
        : 'Approved'
      : video.status === 'rejected'
        ? 'Rejected'
        : 'Waiting for review';

  return (
    <li
      className="border-line bg-surface overflow-hidden rounded-(--radius-lg) border data-[status=rejected]:opacity-60"
      data-status={video.status}
    >
      <div className="bg-surface-2 relative aspect-video">
        {playing && safeId ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${safeId}?autoplay=1&rel=0&modestbranding=1`}
            title={video.title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 h-full w-full"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            disabled={!safeId}
            className="group absolute inset-0 grid place-items-center"
            aria-label={`Watch “${video.title}” here`}
          >
            {video.thumbnailUrl ? (
              <Image
                src={video.thumbnailUrl}
                alt=""
                fill
                unoptimized
                sizes="(min-width: 1024px) 33vw, 100vw"
                className="object-cover"
              />
            ) : null}
            <span className="bg-accent text-text-on-accent relative grid h-14 w-14 place-items-center rounded-full shadow-lg transition group-hover:scale-105">
              <Play size={22} aria-hidden />
            </span>
          </button>
        )}
      </div>

      <div className="space-y-3 p-4">
        <p className="eyebrow text-accent">{badge}</p>
        <h3 className="line-clamp-2 text-[15px] leading-snug font-medium">{video.title}</h3>
        <p className="text-text-muted text-[13px]">
          {video.channelTitle} · {clock(video.durationSeconds)}
          {video.viewCount !== null ? ` · ${video.viewCount.toLocaleString('en')} views` : ''}
        </p>
        <p className="text-text-dim flex flex-wrap gap-3 text-[12px]">
          <span className="inline-flex items-center gap-1">
            <Captions size={13} aria-hidden /> {video.hasCaptions ? 'Captions' : 'No captions'}
          </span>
          <span className="inline-flex items-center gap-1">
            <ListOrdered size={13} aria-hidden />{' '}
            {video.chapterCount ? `${video.chapterCount} chapters` : 'No chapters'}
          </span>
          <span>Score {video.score.toFixed(1)}</span>
        </p>

        <div className="flex flex-wrap gap-2 pt-1">
          {video.status !== 'approved' ? (
            <Button
              size="sm"
              variant="mint"
              disabled={pending}
              onClick={() => decide('approve', 'Approved')}
              iconStart={<Check size={14} aria-hidden />}
            >
              Approve
            </Button>
          ) : null}
          {!video.isPrimary ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={pending}
              onClick={() => decide('primary', 'Now the main video')}
              iconStart={<Star size={14} aria-hidden />}
            >
              Make main video
            </Button>
          ) : null}
          {video.status !== 'rejected' ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => decide('reject', 'Rejected')}
              iconStart={<X size={14} aria-hidden />}
            >
              Reject
            </Button>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => decide('undo', 'Back in the review list')}
              iconStart={<RotateCcw size={14} aria-hidden />}
            >
              Undo reject
            </Button>
          )}
          {safeId ? (
            <a
              href={`https://www.youtube.com/watch?v=${safeId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-text-muted hover:text-text ml-auto self-center text-[12px] underline"
            >
              Open on YouTube
            </a>
          ) : null}
        </div>
      </div>
    </li>
  );
}
