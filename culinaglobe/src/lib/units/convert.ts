import type { UnitCode } from '@/lib/data/types';
import { err, ok, type Result } from '@/lib/result';
import { CANONICAL_OF, DIMENSION_OF, TO_CANONICAL, type Dimension } from './table';

export interface Quantity {
  value: number;
  unit: UnitCode;
}

export interface ConversionContext {
  densityGPerMl?: number;
  gramsPerPiece?: number;
  ingredientSlug?: string;
}

export type UnitError =
  | { kind: 'INCOMPATIBLE_DIMENSION'; from: UnitCode; to: UnitCode }
  | { kind: 'MISSING_DENSITY'; ingredientSlug?: string }
  | { kind: 'MISSING_PIECE_WEIGHT'; ingredientSlug?: string }
  | { kind: 'NOT_CONVERTIBLE'; unit: UnitCode };

export function dimensionOf(unit: UnitCode): Dimension {
  return DIMENSION_OF[unit];
}

/** Converts to the canonical unit of the quantity's own dimension (g or ml). */
export function toCanonical(q: Quantity): Result<Quantity, UnitError> {
  const factor = TO_CANONICAL[q.unit];
  if (factor === null) return err({ kind: 'NOT_CONVERTIBLE', unit: q.unit });
  const canonical = CANONICAL_OF[DIMENSION_OF[q.unit]];
  if (canonical === null) return err({ kind: 'NOT_CONVERTIBLE', unit: q.unit });
  return ok({ value: q.value * factor, unit: canonical });
}

/**
 * Convert between units.
 *
 * Cross-dimension conversion requires the ingredient to supply the missing factor.
 * When it is absent the conversion FAILS. It never falls back to water density and
 * never approximates: a shopping list that says "720 g flour" when the answer is
 * about 375 g is worse than one that says "3 cups", because the user cannot tell
 * that it is wrong.
 */
export function convert(
  q: Quantity,
  to: UnitCode,
  ctx: ConversionContext = {},
): Result<Quantity, UnitError> {
  if (q.unit === to) return ok(q);

  const fromDim = DIMENSION_OF[q.unit];
  const toDim = DIMENSION_OF[to];

  if (fromDim === 'imprecise' || toDim === 'imprecise') {
    return err({ kind: 'NOT_CONVERTIBLE', unit: fromDim === 'imprecise' ? q.unit : to });
  }

  // Same dimension: straight factor conversion via canonical.
  if (fromDim === toDim) {
    const fromFactor = TO_CANONICAL[q.unit];
    const toFactor = TO_CANONICAL[to];
    if (fromFactor === null || toFactor === null) {
      return err({ kind: 'NOT_CONVERTIBLE', unit: fromFactor === null ? q.unit : to });
    }
    return ok({ value: (q.value * fromFactor) / toFactor, unit: to });
  }

  // mass <-> volume requires density.
  if ((fromDim === 'mass' && toDim === 'volume') || (fromDim === 'volume' && toDim === 'mass')) {
    if (ctx.densityGPerMl === undefined) {
      return err({ kind: 'MISSING_DENSITY', ingredientSlug: ctx.ingredientSlug });
    }
    const canonical = toCanonical(q);
    if (!canonical.ok) return canonical;
    const grams =
      fromDim === 'volume' ? canonical.value.value * ctx.densityGPerMl : canonical.value.value;
    const asTargetCanonical = toDim === 'mass' ? grams : grams / ctx.densityGPerMl;
    const toFactor = TO_CANONICAL[to];
    if (toFactor === null) return err({ kind: 'NOT_CONVERTIBLE', unit: to });
    return ok({ value: asTargetCanonical / toFactor, unit: to });
  }

  // count -> mass/volume requires a per-piece weight.
  if (fromDim === 'count') {
    if (ctx.gramsPerPiece === undefined) {
      return err({ kind: 'MISSING_PIECE_WEIGHT', ingredientSlug: ctx.ingredientSlug });
    }
    const grams = q.value * ctx.gramsPerPiece;
    if (toDim === 'mass') {
      const toFactor = TO_CANONICAL[to];
      if (toFactor === null) return err({ kind: 'NOT_CONVERTIBLE', unit: to });
      return ok({ value: grams / toFactor, unit: to });
    }
    if (ctx.densityGPerMl === undefined) {
      return err({ kind: 'MISSING_DENSITY', ingredientSlug: ctx.ingredientSlug });
    }
    const ml = grams / ctx.densityGPerMl;
    const toFactor = TO_CANONICAL[to];
    if (toFactor === null) return err({ kind: 'NOT_CONVERTIBLE', unit: to });
    return ok({ value: ml / toFactor, unit: to });
  }

  // mass/volume -> count. Display only; callers must not use this for aggregation.
  if (toDim === 'count') {
    if (ctx.gramsPerPiece === undefined) {
      return err({ kind: 'MISSING_PIECE_WEIGHT', ingredientSlug: ctx.ingredientSlug });
    }
    const canonical = toCanonical(q);
    if (!canonical.ok) return canonical;
    const grams =
      fromDim === 'volume'
        ? ctx.densityGPerMl === undefined
          ? null
          : canonical.value.value * ctx.densityGPerMl
        : canonical.value.value;
    if (grams === null) return err({ kind: 'MISSING_DENSITY', ingredientSlug: ctx.ingredientSlug });
    return ok({ value: grams / ctx.gramsPerPiece, unit: to });
  }

  return err({ kind: 'INCOMPATIBLE_DIMENSION', from: q.unit, to });
}

export function canConvert(from: UnitCode, to: UnitCode, ctx: ConversionContext = {}): boolean {
  return convert({ value: 1, unit: from }, to, ctx).ok;
}
