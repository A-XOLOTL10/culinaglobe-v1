import type { VideoEmbed, VideoProvider } from './video';

/**
 * Talking to embedded YouTube / Vimeo players with window.postMessage —
 * their documented iframe protocols — instead of loading their JavaScript
 * SDKs. No extra scripts, nothing to allow in the Content-Security-Policy,
 * and the player still tells us how far someone has watched.
 */

export const PLAYER_ORIGIN: Record<VideoProvider, string> = {
  youtube: 'https://www.youtube-nocookie.com',
  vimeo: 'https://player.vimeo.com',
};

export interface PlayerOptions {
  /**
   * The viewer's language, e.g. "fr" or "pt-BR". YouTube then shows its
   * player menus in that language and prefers captions in it (falling back
   * to auto-translation, which the viewer can also pick in the ⚙ menu).
   */
  lang?: string;
  /** Show captions from the start (otherwise the viewer turns them on with CC). */
  captions?: boolean;
}

const LANG = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;

/** Embed URL with the messaging API switched on and an optional start time. */
export function playerUrl(embed: VideoEmbed, startSeconds = 0, opts: PlayerOptions = {}): string {
  const start = Math.max(0, Math.floor(startSeconds));
  const lang = opts.lang && LANG.test(opts.lang) ? opts.lang : undefined;
  if (embed.provider === 'youtube') {
    const params = new URLSearchParams({ enablejsapi: '1', rel: '0', playsinline: '1' });
    if (start > 0) params.set('start', String(start));
    if (lang) {
      params.set('hl', lang);
      params.set('cc_lang_pref', lang.split('-')[0]!);
    }
    if (opts.captions) params.set('cc_load_policy', '1');
    return `${embed.embedUrl}?${params}`;
  }
  // Vimeo takes the start time as a fragment.
  const extra = opts.captions && lang ? `&texttrack=${lang.split('-')[0]}` : '';
  return `${embed.embedUrl}?api=1&playsinline=1${extra}${start > 0 ? `#t=${start}s` : ''}`;
}

/** Messages that jump the player to `seconds` and start playing. */
export function seekMessages(provider: VideoProvider, seconds: number): string[] {
  const s = Math.max(0, Math.floor(seconds));
  if (provider === 'youtube') {
    return [
      JSON.stringify({ event: 'command', func: 'seekTo', args: [s, true] }),
      JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
    ];
  }
  return [
    JSON.stringify({ method: 'setCurrentTime', value: s }),
    JSON.stringify({ method: 'play' }),
  ];
}

/** The message that asks the player to start reporting. */
export function subscribeMessages(provider: VideoProvider): string[] {
  if (provider === 'youtube') {
    return [JSON.stringify({ event: 'listening', id: 'cg-player', channel: 'widget' })];
  }
  return ['timeupdate', 'play', 'pause', 'ended'].map((value) =>
    JSON.stringify({ method: 'addEventListener', value }),
  );
}

export interface PlayerProgress {
  seconds?: number;
  duration?: number;
  playing?: boolean;
  ready?: boolean;
}

function asObject(data: unknown): Record<string, unknown> | null {
  if (typeof data === 'string') {
    try {
      const parsed: unknown = JSON.parse(data);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  return data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined);

/**
 * Read a message from a player. Returns null for anything that is not from
 * the expected player origin or not a progress update — any page can
 * postMessage to us, so origin is checked first.
 */
export function readPlayerMessage(
  provider: VideoProvider,
  origin: string,
  data: unknown,
): PlayerProgress | null {
  if (origin !== PLAYER_ORIGIN[provider]) return null;
  const msg = asObject(data);
  if (!msg) return null;

  if (provider === 'youtube') {
    // YouTube player states: 1 playing, 2 paused, 0 ended, 3 buffering.
    if (msg.event === 'onReady' || msg.event === 'initialDelivery') {
      const info = asObject(msg.info);
      return {
        ready: true,
        ...(info && num(info.duration) !== undefined ? { duration: num(info.duration)! } : {}),
      };
    }
    if (msg.event === 'onStateChange') return { playing: msg.info === 1 };
    if (msg.event === 'infoDelivery') {
      const info = asObject(msg.info);
      if (!info) return null;
      const out: PlayerProgress = {};
      if (num(info.currentTime) !== undefined) out.seconds = num(info.currentTime)!;
      if (num(info.duration) !== undefined) out.duration = num(info.duration)!;
      if (typeof info.playerState === 'number') out.playing = info.playerState === 1;
      return Object.keys(out).length ? out : null;
    }
    return null;
  }

  // Vimeo
  if (msg.event === 'ready') return { ready: true };
  if (msg.event === 'play') return { playing: true };
  if (msg.event === 'pause' || msg.event === 'ended') return { playing: false };
  if (msg.event === 'timeupdate') {
    const d = asObject(msg.data);
    if (!d) return null;
    const out: PlayerProgress = {};
    if (num(d.seconds) !== undefined) out.seconds = num(d.seconds)!;
    if (num(d.duration) !== undefined) out.duration = num(d.duration)!;
    return Object.keys(out).length ? out : null;
  }
  return null;
}
