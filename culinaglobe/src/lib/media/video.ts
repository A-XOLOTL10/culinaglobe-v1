import { appError, type AppError } from '@/lib/errors';
import { err, ok, type Result } from '@/lib/result';

/**
 * Recipe videos are stored as a plain URL and turned into an embed here.
 *
 * Only an allow-list of providers is accepted, and the embed URL is REBUILT
 * from a validated id rather than passed through — so content can never smuggle
 * an arbitrary iframe source onto the page. YouTube embeds use the
 * privacy-enhanced youtube-nocookie.com domain, which does not set tracking
 * cookies until the viewer presses play. Vimeo covers private/unlisted videos
 * until CulinaGlobe hosts its own.
 */

export type VideoProvider = 'youtube' | 'vimeo';

export interface VideoEmbed {
  provider: VideoProvider;
  id: string;
  embedUrl: string;
  /** The page a viewer can open if the embed is blocked. */
  watchUrl: string;
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID = /^\d{6,12}$/;

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'www.youtube-nocookie.com',
]);
const VIMEO_HOSTS = new Set(['vimeo.com', 'www.vimeo.com', 'player.vimeo.com']);

function invalid(reason: string): Result<never, AppError> {
  return err(appError('VALIDATION_FAILED', 'That video link is not supported.', { reason }));
}

function youtube(id: string): VideoEmbed {
  return {
    provider: 'youtube',
    id,
    embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
    watchUrl: `https://www.youtube.com/watch?v=${id}`,
  };
}

function vimeo(id: string): VideoEmbed {
  return {
    provider: 'vimeo',
    id,
    embedUrl: `https://player.vimeo.com/video/${id}`,
    watchUrl: `https://vimeo.com/${id}`,
  };
}

export function parseVideoUrl(raw: string): Result<VideoEmbed, AppError> {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return invalid('not a URL');
  }
  if (url.protocol !== 'https:') return invalid('must be https');

  const host = url.hostname.toLowerCase();
  const segments = url.pathname.split('/').filter(Boolean);

  if (YOUTUBE_HOSTS.has(host)) {
    let id: string | undefined;
    if (host === 'youtu.be') id = segments[0];
    else if (segments[0] === 'watch') id = url.searchParams.get('v') ?? undefined;
    else if (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live') {
      id = segments[1];
    }
    return id && YOUTUBE_ID.test(id) ? ok(youtube(id)) : invalid('unrecognised YouTube link');
  }

  if (VIMEO_HOSTS.has(host)) {
    const id = host === 'player.vimeo.com' ? segments[1] : segments[0];
    return id && VIMEO_ID.test(id) ? ok(vimeo(id)) : invalid('unrecognised Vimeo link');
  }

  return invalid('provider not allowed');
}
