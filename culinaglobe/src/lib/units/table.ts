import type { UnitCode } from '@/lib/data/types';

export type Dimension = 'mass' | 'volume' | 'count' | 'imprecise';

export const DIMENSION_OF: Record<UnitCode, Dimension> = {
  g: 'mass',
  kg: 'mass',
  oz: 'mass',
  lb: 'mass',
  ml: 'volume',
  l: 'volume',
  fl_oz: 'volume',
  cup: 'volume',
  tbsp: 'volume',
  tsp: 'volume',
  piece: 'count',
  clove: 'count',
  slice: 'count',
  sheet: 'count',
  stalk: 'count',
  leaf: 'count',
  can: 'count',
  packet: 'count',
  bunch: 'count',
  pinch: 'imprecise',
};

/**
 * Factors to the canonical unit of each dimension. `null` means the unit is not
 * convertible by a fixed factor (count and imprecise units).
 *
 * PROJECT DECISION, not a universal truth: cup = 240 ml, tbsp = 15 ml, tsp = 5 ml
 * (US legal cup). US customary is 236.588 ml and an Australian tablespoon is 20 ml.
 * This must match the wording in the units help text — an inconsistent cup silently
 * corrupts every aggregated shopping list.
 */
export const TO_CANONICAL: Record<UnitCode, number | null> = {
  g: 1,
  kg: 1000,
  oz: 28.3495,
  lb: 453.592,
  ml: 1,
  l: 1000,
  fl_oz: 29.5735,
  cup: 240,
  tbsp: 15,
  tsp: 5,
  piece: null,
  clove: null,
  slice: null,
  sheet: null,
  stalk: null,
  leaf: null,
  can: null,
  packet: null,
  bunch: null,
  pinch: null,
};

export const CANONICAL_OF: Record<Dimension, UnitCode | null> = {
  mass: 'g',
  volume: 'ml',
  count: null,
  imprecise: null,
};

export const METRIC_UNITS: readonly UnitCode[] = ['g', 'kg', 'ml', 'l'];
export const IMPERIAL_UNITS: readonly UnitCode[] = ['oz', 'lb', 'fl_oz', 'cup', 'tbsp', 'tsp'];

export function isConvertible(unit: UnitCode): boolean {
  return TO_CANONICAL[unit] !== null;
}
