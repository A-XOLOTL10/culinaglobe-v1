import type { Difficulty, RecipeListQuery } from '@/lib/data/types';
import type { FilterState } from '../components/FilterBar';

export type RawSearchParams = Record<string, string | string[] | undefined>;

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

export function single(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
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
  const category = single(search.category);
  const difficultyParam = single(search.difficulty);
  const maxTimeRaw = Number(single(search.maxTime));

  const difficulty = DIFFICULTIES.find((d) => d === difficultyParam);
  const maxTime = Number.isFinite(maxTimeRaw) && maxTimeRaw > 0 ? maxTimeRaw : undefined;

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
