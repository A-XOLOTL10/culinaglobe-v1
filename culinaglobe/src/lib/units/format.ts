import type { UnitCode } from '@/lib/data/types';
import { DIMENSION_OF } from './table';

const VULGAR: ReadonlyArray<readonly [number, string]> = [
  [1 / 8, '⅛'],
  [1 / 4, '¼'],
  [1 / 3, '⅓'],
  [3 / 8, '⅜'],
  [1 / 2, '½'],
  [5 / 8, '⅝'],
  [2 / 3, '⅔'],
  [3 / 4, '¾'],
  [7 / 8, '⅞'],
];

export const UNIT_LABEL: Record<UnitCode, string> = {
  g: 'g',
  kg: 'kg',
  ml: 'ml',
  l: 'l',
  oz: 'oz',
  lb: 'lb',
  fl_oz: 'fl oz',
  cup: 'cups',
  tbsp: 'tbsp',
  tsp: 'tsp',
  piece: 'pieces',
  clove: 'cloves',
  slice: 'slices',
  sheet: 'sheets',
  stalk: 'stalks',
  leaf: 'leaves',
  can: 'cans',
  packet: 'packets',
  bunch: 'bunches',
  pinch: 'pinch',
};

const SINGULAR: Partial<Record<UnitCode, string>> = {
  cup: 'cup',
  piece: 'piece',
  clove: 'clove',
  slice: 'slice',
  sheet: 'sheet',
  stalk: 'stalk',
  leaf: 'leaf',
  can: 'can',
  packet: 'packet',
  bunch: 'bunch',
};

/** Renders a fraction as a vulgar glyph where one exists, e.g. 0.75 -> "¾". */
export function toFraction(value: number): string {
  const whole = Math.floor(value);
  const frac = value - whole;
  if (frac < 0.04) return String(whole);

  let best = VULGAR[0]!;
  let bestDelta = Math.abs(frac - best[0]);
  for (const candidate of VULGAR) {
    const delta = Math.abs(frac - candidate[0]);
    if (delta < bestDelta) {
      best = candidate;
      bestDelta = delta;
    }
  }
  if (bestDelta > 0.06) return trimNumber(value);
  return whole === 0 ? best[1] : `${whole}${best[1]}`;
}

function trimNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return String(rounded);
}

/** Rounds to something a cook can actually measure. */
function roundForDisplay(value: number, unit: UnitCode): number {
  const dim = DIMENSION_OF[unit];
  if (dim === 'count') return Math.round(value * 4) / 4;
  if (value >= 100) return Math.round(value / 5) * 5;
  if (value >= 10) return Math.round(value);
  return Math.round(value * 2) / 2;
}

/** Promotes to a friendlier unit by magnitude: 1500 g -> 1.5 kg, 9 tsp -> 3 tbsp. */
function promote(value: number, unit: UnitCode): { value: number; unit: UnitCode } {
  if (unit === 'g' && value >= 1000) return { value: value / 1000, unit: 'kg' };
  if (unit === 'ml' && value >= 1000) return { value: value / 1000, unit: 'l' };
  if (unit === 'tsp' && value >= 3 && value % 3 === 0) return { value: value / 3, unit: 'tbsp' };
  if (unit === 'tbsp' && value >= 16) return { value: value / 16, unit: 'cup' };
  return { value, unit };
}

export interface FormattedQuantity {
  amount: string;
  unit: string;
}

export function formatQuantity(value: number, unit: UnitCode): FormattedQuantity {
  const promoted = promote(value, unit);
  const dim = DIMENSION_OF[promoted.unit];
  const rounded = roundForDisplay(promoted.value, promoted.unit);

  const amount =
    dim === 'count' || promoted.unit === 'cup' || promoted.unit === 'kg' || promoted.unit === 'l'
      ? toFraction(rounded)
      : trimNumber(rounded);

  const isOne = Math.abs(rounded - 1) < 0.001;
  const label = isOne
    ? (SINGULAR[promoted.unit] ?? UNIT_LABEL[promoted.unit])
    : UNIT_LABEL[promoted.unit];

  return { amount, unit: label };
}

/** Ranges use an en dash, never a hyphen. */
export function formatRange(min: number, max: number, unit: UnitCode): FormattedQuantity {
  const lo = formatQuantity(min, unit);
  const hi = formatQuantity(max, unit);
  return { amount: `${lo.amount}–${hi.amount}`, unit: hi.unit };
}
