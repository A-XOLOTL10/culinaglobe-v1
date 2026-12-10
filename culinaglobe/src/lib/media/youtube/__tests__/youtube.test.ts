import { describe, expect, it } from 'vitest';
import { parseChapters, parseIsoDuration, parseTimestamp } from '../chapters';
import {
  mentionsDish,
  scoreVideo,
  searchQueryFor,
  type DishForSearch,
  type VideoItem,
} from '../candidates';
import { parseVideoUrl } from '../../video';
import { playerUrl, seekMessages } from '../../player';

const description = `Learn to cook authentic Nigerian party jollof!

Timestamps:
0:00 Intro
0:45 - Ingredients
2:10 Blending the pepper base
(5:30) Frying the tomato paste
9:05 | Adding the rice
14:20 Party jollof smoky bottom

Follow me on Instagram`;

describe('chapters', () => {
  it('reads YouTube-style timestamps from a description', () => {
    expect(parseChapters(description, 1000)).toEqual([
      { start: 0, title: 'Intro' },
      { start: 45, title: 'Ingredients' },
      { start: 130, title: 'Blending the pepper base' },
      { start: 330, title: 'Frying the tomato paste' },
      { start: 545, title: 'Adding the rice' },
      { start: 860, title: 'Party jollof smoky bottom' },
    ]);
  });

  it('follows YouTube’s rules: starts at 0:00, at least 3, each at least 10 s', () => {
    expect(parseChapters('0:30 a\n1:00 b\n2:00 c')).toEqual([]); // no 0:00
    expect(parseChapters('0:00 a\n1:00 b')).toEqual([]); // only two
    expect(parseChapters('0:00 a\n0:05 b\n1:00 c')).toEqual([]); // 5-second chapter
    expect(parseChapters('no timestamps here')).toEqual([]);
  });

  it('handles hours and rejects impossible times', () => {
    expect(parseTimestamp('1:02:03')).toBe(3723);
    expect(parseTimestamp('2:75')).toBeNull();
    expect(parseIsoDuration('PT12M3S')).toBe(723);
    expect(parseIsoDuration('PT1H')).toBe(3600);
    expect(parseIsoDuration('nonsense')).toBeNull();
  });
});

const dish: DishForSearch = { slug: 'jollof-rice', title: 'Jollof Rice', cuisineName: 'Nigerian' };

function video(
  overrides: Partial<{
    id: string;
    title: string;
    duration: string;
    embeddable: boolean;
    live: string;
    views: string;
    likes: string;
    caption: 'true' | 'false';
    blocked: string[];
  }> = {},
): VideoItem {
  return {
    id: overrides.id ?? 'abcdefghijk',
    snippet: {
      title: overrides.title ?? 'How to make Nigerian Jollof Rice | Party jollof recipe',
      description,
      channelId: 'UC123',
      channelTitle: 'Sisi Yemmie',
      publishedAt: '2024-01-01T00:00:00Z',
      liveBroadcastContent: overrides.live ?? 'none',
      defaultAudioLanguage: 'en',
    },
    contentDetails: {
      duration: overrides.duration ?? 'PT16M40S',
      caption: overrides.caption ?? 'true',
      ...(overrides.blocked ? { regionRestriction: { blocked: overrides.blocked } } : {}),
    },
    status: { embeddable: overrides.embeddable ?? true, privacyStatus: 'public' },
    statistics: { viewCount: overrides.views ?? '1200000', likeCount: overrides.likes ?? '30000' },
  };
}

describe('scoreVideo', () => {
  it('keeps a good tutorial and says why', () => {
    const s = scoreVideo(video(), dish);
    expect(s.ok).toBe(true);
    if (!s.ok) return;
    expect(s.score).toBeGreaterThan(7);
    expect(s.reasons).toEqual(
      expect.arrayContaining([
        'titled as a recipe',
        'has captions',
        '6 chapters',
        'tutorial length',
      ]),
    );
    expect(s.candidate.chapters).toHaveLength(6);
  });

  it.each([
    ['not embeddable', video({ embeddable: false }), 'owner does not allow embedding'],
    ['a Short', video({ duration: 'PT45S' }), 'too short to be a tutorial'],
    ['a live stream', video({ live: 'live' }), 'live or upcoming stream'],
    ['another dish', video({ title: 'Easy Fried Rice recipe' }), 'title does not name the dish'],
    ['a mukbang', video({ title: 'Jollof Rice MUKBANG' }), 'not a cooking tutorial'],
  ])('rejects %s', (_, item, reason) => {
    expect(scoreVideo(item, dish)).toEqual({ ok: false, youtubeId: item.id, rejected: reason });
  });

  it('rejects videos blocked in every launch country, keeps partly blocked ones lower', () => {
    expect(
      scoreVideo(video({ blocked: ['NG', 'GH'] }), dish, { launchCountries: ['NG', 'GH'] }).ok,
    ).toBe(false);
    const partly = scoreVideo(video({ blocked: ['NG'] }), dish, { launchCountries: ['NG', 'GH'] });
    const open = scoreVideo(video(), dish, { launchCountries: ['NG', 'GH'] });
    expect(partly.ok && open.ok && partly.score < open.score).toBe(true);
  });

  it('prefers popular, well-liked, captioned videos', () => {
    const big = scoreVideo(video(), dish);
    const small = scoreVideo(video({ views: '900', likes: '3', caption: 'false' }), dish);
    expect(big.ok && small.ok && big.score > small.score).toBe(true);
  });

  it('builds a sensible search phrase', () => {
    expect(searchQueryFor(dish)).toBe('Jollof Rice Nigerian recipe');
    expect(searchQueryFor({ ...dish, title: 'Nigerian Pepper Soup' })).toBe(
      'Nigerian Pepper Soup recipe',
    );
  });

  it.each([
    ['Beef Suya', 'How to make SUYA at home', true],
    ['Beef Suya', 'Authentic Nigerian Suya Recipe | Spicy Grilled Beef Skewers', true],
    ['Beef Suya', 'Nigerian Beef Stew Recipe', false],
    ['Party Jollof Rice', 'Nigerian Jollof Rice recipe', true],
    ['Party Jollof Rice', 'Easy Fried Rice recipe', false],
    ['Fried Rice', 'Nigerian Fried Rice recipe', true],
    ['Fried Rice', 'Fried Plantain recipe', false],
    ['Crème Brûlée', 'Classic creme brulee', true],
  ])('"%s" is named by "%s": %s', (name, title, expected) => {
    expect(mentionsDish(title, { slug: 'x', title: name, cuisineName: 'Nigerian' })).toBe(expected);
  });

  it('accepts the full recipe title as another name', () => {
    const suya = { slug: 'beef-suya-skewers', title: 'Suya', cuisineName: 'Nigerian' };
    expect(
      mentionsDish('Beef skewers with yaji', {
        ...suya,
        otherNames: ['Beef Suya Skewers with Yaji'],
      }),
    ).toBe(false);
    expect(mentionsDish('Suya spice recipe', suya)).toBe(true);
  });
});

describe('player', () => {
  const yt = parseVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  if (!yt.ok) throw new Error('fixture');

  it('asks YouTube for menus and captions in the viewer’s language', () => {
    const url = new URL(playerUrl(yt.value, 0, { lang: 'fr-FR', captions: true }));
    expect(url.searchParams.get('hl')).toBe('fr-FR');
    expect(url.searchParams.get('cc_lang_pref')).toBe('fr');
    expect(url.searchParams.get('cc_load_policy')).toBe('1');
  });

  it('ignores a malformed language rather than passing it on', () => {
    expect(playerUrl(yt.value, 0, { lang: '"><script>' })).not.toContain('hl=');
  });

  it('jumps to a chapter and plays', () => {
    expect(seekMessages('youtube', 130.7).map((m) => JSON.parse(m))).toEqual([
      { event: 'command', func: 'seekTo', args: [130, true] },
      { event: 'command', func: 'playVideo', args: [] },
    ]);
  });
});
