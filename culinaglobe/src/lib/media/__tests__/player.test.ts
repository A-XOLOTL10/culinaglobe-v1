import { describe, expect, it } from 'vitest';
import { parseVideoUrl } from '../video';
import { playerUrl, readPlayerMessage } from '../player';

const yt = parseVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
const vm = parseVideoUrl('https://vimeo.com/76979871');

describe('playerUrl', () => {
  it('turns on the messaging API and resumes at a time', () => {
    if (!yt.ok || !vm.ok) throw new Error('fixtures');
    expect(playerUrl(yt.value, 192)).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?enablejsapi=1&rel=0&playsinline=1&start=192',
    );
    expect(playerUrl(yt.value)).not.toContain('start=');
    expect(playerUrl(vm.value, 95.7)).toBe(
      'https://player.vimeo.com/video/76979871?api=1&playsinline=1#t=95s',
    );
  });
});

describe('readPlayerMessage', () => {
  const YT = 'https://www.youtube-nocookie.com';

  it('reads YouTube progress', () => {
    const msg = JSON.stringify({
      event: 'infoDelivery',
      info: { currentTime: 61.2, duration: 600, playerState: 1 },
    });
    expect(readPlayerMessage('youtube', YT, msg)).toEqual({
      seconds: 61.2,
      duration: 600,
      playing: true,
    });
    expect(readPlayerMessage('youtube', YT, { event: 'onStateChange', info: 2 })).toEqual({
      playing: false,
    });
  });

  it('reads Vimeo progress', () => {
    const msg = { event: 'timeupdate', data: { seconds: 10, duration: 120, percent: 0.08 } };
    expect(readPlayerMessage('vimeo', 'https://player.vimeo.com', msg)).toEqual({
      seconds: 10,
      duration: 120,
    });
  });

  it('ignores messages from any other origin — any page can postMessage us', () => {
    const msg = JSON.stringify({ event: 'infoDelivery', info: { currentTime: 1 } });
    expect(readPlayerMessage('youtube', 'https://evil.com', msg)).toBeNull();
    expect(readPlayerMessage('vimeo', YT, { event: 'play' })).toBeNull();
  });

  it('ignores junk', () => {
    expect(readPlayerMessage('youtube', YT, 'not json')).toBeNull();
    expect(
      readPlayerMessage('youtube', YT, { event: 'infoDelivery', info: { currentTime: -5 } }),
    ).toBeNull();
    expect(readPlayerMessage('youtube', YT, null)).toBeNull();
  });
});
