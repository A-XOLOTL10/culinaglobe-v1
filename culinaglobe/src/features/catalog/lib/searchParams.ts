import type { Difficulty, RecipeListQuery } from '@/lib/data/types';
import { isSlug } from '@/lib/security/slug';
import type { FilterState } from '../components/FilterBar';

export type RawSearchParams = Record<string, string | string[] | undefined>;

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

/** Longest search text we accept. Anything longer is cut, not rejected. */
export const MAX_QUERY_LENGTH = 100;
/** A day. A larger "max time" is meaningless and only there to probe the server. */
const MAX_TIME_MINUTES = 24 * 60;

export function single(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** The free-text query, trimmed and length-capped before it reaches search. */
export function parseQuery(search: RawSearchParams): string {
  return (single(search.q) ?? '').trim().slice(0, MAX_QUERY_LENGTH);
}

/**
 * URL is the source of truth for list state (ADR-009). Parsing happens once, on
 * the server, and anything unrecognised is dropped rather than passed through —
 * a bad `?difficulty=lol` must not reach the repository layer.
 */
export function parseListSearchParams(search: RawSearchParams): {
  query: RecipeListQuery;
  state: FilterState;
} {
  // A category must be a well-formed slug; anything else is dropped here.
  const categoryRaw = single(search.category);
  const category = isSlug(categoryRaw) ? categoryRaw : undefined;
  const difficultyParam = single(search.difficulty);
  const maxTimeRaw = Number(single(search.maxTime));

  const difficulty = DIFFICULTIES.find((d) => d === difficultyParam);
  const maxTime =
    Number.isFinite(maxTimeRaw) && maxTimeRaw > 0 && maxTimeRaw <= MAX_TIME_MINUTES
      ? Math.round(maxTimeRaw)
      : undefined;

  return {
    query: {
      ...(category ? { categorySlugs: [category] } : {}),
      ...(difficulty ? { difficulty: [difficulty] } : {}),
      ...(maxTime !== undefined ? { maxTotalMinutes: maxTime } : {}),
    },
    state: {
      ...(category ? { category } : {}),
      ...(difficulty ? { difficulty } : {}),
      ...(maxTime !== undefined ? { maxTime } : {}),
    },
  };
}
