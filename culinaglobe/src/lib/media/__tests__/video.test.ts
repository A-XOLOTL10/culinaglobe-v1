import { describe, expect, it } from 'vitest';
import { parseVideoUrl } from '../video';

const ID = 'AbCdEfGhI_-'; // any 11-character YouTube-shaped id

describe('parseVideoUrl', () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?v=${ID}&t=42s`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
  ])('accepts YouTube link %s and embeds it privacy-enhanced', (url) => {
    const result = parseVideoUrl(url);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.provider).toBe('youtube');
    expect(result.value.embedUrl).toBe(`https://www.youtube-nocookie.com/embed/${ID}`);
  });

  it.each(['https://vimeo.com/123456789', 'https://player.vimeo.com/video/123456789'])(
    'accepts Vimeo link %s',
    (url) => {
      const result = parseVideoUrl(url);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.embedUrl).toBe('https://player.vimeo.com/video/123456789');
    },
  );

  it.each([
    'not a url',
    `http://www.youtube.com/watch?v=${ID}`, // not https
    'https://evil.example/embed/abc',
    `https://youtube.com.evil.example/watch?v=${ID}`, // look-alike host
    'https://www.youtube.com/watch?v=short',
    'https://www.youtube.com/watch?v="><script>alert(1)</script>',
    'javascript:alert(1)',
    'https://vimeo.com/not-a-number',
  ])('rejects %s', (url) => {
    const result = parseVideoUrl(url);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('VALIDATION_FAILED');
  });

  it('rebuilds the embed URL from the id — query strings never pass through', () => {
    const result = parseVideoUrl(`https://www.youtube.com/watch?v=${ID}&autoplay=1&evil=x`);
    expect(result.ok && result.value.embedUrl).toBe(`https://www.youtube-nocookie.com/embed/${ID}`);
  });
});
