/**
 * Chapters ("timestamps") for a YouTube video.
 *
 * YouTube builds a video's chapters from timestamps the creator writes in the
 * description ("0:00 Intro", "2:15 Frying the tomato base"). The Data API does
 * not return chapters directly, so we read them from the description with the
 * same rules YouTube uses — then show them under the player as clickable
 * steps that jump the video.
 *
 * YouTube's rules: the first timestamp is 0:00, there are at least three, and
 * each chapter is at least 10 seconds long. If the description breaks a rule,
 * YouTube shows no chapters, and neither do we.
 */

export interface Chapter {
  /** Seconds from the start. */
  start: number;
  title: string;
}

export const MAX_CHAPTERS = 60;
const MIN_CHAPTERS = 3;
const MIN_CHAPTER_SECONDS = 10;

// "0:00", "02:15", "1:02:03" — optionally wrapped in brackets, at the start of
// a line, followed by an optional separator and the title.
const LINE = /^\s*[[(]?((?:\d{1,2}:)?\d{1,2}:\d{2})[\])]?\s*(?:[-–—:|.)]\s*)?(.+?)\s*$/;

export function parseTimestamp(text: string): number | null {
  const parts = text.split(':').map(Number);
  if (parts.some((p) => !Number.isInteger(p) || p < 0)) return null;
  if (parts.length === 2) {
    const [m, s] = parts as [number, number];
    return s < 60 ? m * 60 + s : null;
  }
  if (parts.length === 3) {
    const [h, m, s] = parts as [number, number, number];
    return m < 60 && s < 60 ? h * 3600 + m * 60 + s : null;
  }
  return null;
}

export function parseChapters(description: string, durationSeconds?: number): Chapter[] {
  const chapters: Chapter[] = [];
  for (const line of description.split(/\r?\n/)) {
    const match = LINE.exec(line);
    if (!match) continue;
    const start = parseTimestamp(match[1]!);
    const title = match[2]!.replace(/\s+/g, ' ').trim().slice(0, 100);
    if (start === null || !title) continue;
    chapters.push({ start, title });
  }

  if (chapters.length < MIN_CHAPTERS || chapters[0]!.start !== 0) return [];
  for (let i = 1; i < chapters.length; i++) {
    if (chapters[i]!.start - chapters[i - 1]!.start < MIN_CHAPTER_SECONDS) return [];
  }
  const last = chapters.at(-1)!;
  if (durationSeconds !== undefined && durationSeconds - last.start < MIN_CHAPTER_SECONDS) {
    return [];
  }
  return chapters.slice(0, MAX_CHAPTERS);
}

/** "PT1H2M3S" (ISO 8601, as the Data API sends it) → seconds. */
export function parseIsoDuration(iso: string): number | null {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!m || iso === 'P' || iso === 'PT') return null;
  const [, d = '0', h = '0', min = '0', s = '0'] = m;
  return Number(d) * 86400 + Number(h) * 3600 + Number(min) * 60 + Number(s);
}
