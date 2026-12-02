import { Film } from 'lucide-react';
import { FEATURES } from '@/config/features';
import { parseVideoUrl } from '@/lib/media/video';

/**
 * A recipe's video, or an honest "coming soon" when no chef has filmed it yet —
 * the written method always stands on its own.
 *
 * The iframe src is rebuilt from a validated id by parseVideoUrl, never taken
 * from content as-is, and the Content-Security-Policy only allows frames from
 * the two providers that function can produce.
 */
export function RecipeVideo({ videoUrl, title }: { videoUrl?: string; title: string }) {
  if (FEATURES.video === 'off') return null;

  const parsed = videoUrl ? parseVideoUrl(videoUrl) : null;

  if (!parsed?.ok) {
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

  const video = parsed.value;
  return (
    <figure className="space-y-2">
      <div className="border-line relative aspect-video overflow-hidden rounded-(--radius-lg) border bg-black">
        <iframe
          src={video.embedUrl}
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
