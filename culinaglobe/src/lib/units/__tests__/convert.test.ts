import { describe, expect, it } from 'vitest';
import { convert, toCanonical } from '../convert';

describe('toCanonical', () => {
  it('converts mass units to grams', () => {
    expect(toCanonical({ value: 2, unit: 'kg' })).toEqual({
      ok: true,
      value: { value: 2000, unit: 'g' },
    });
  });

  it('converts volume units to millilitres', () => {
    expect(toCanonical({ value: 1, unit: 'cup' })).toEqual({
      ok: true,
      value: { value: 240, unit: 'ml' },
    });
  });

  it('refuses count units', () => {
    const r = toCanonical({ value: 3, unit: 'clove' });
    expect(r.ok).toBe(false);
  });
});

describe('convert — same dimension', () => {
  it('kg to g', () => {
    const r = convert({ value: 1.5, unit: 'kg' }, 'g');
    expect(r.ok && r.value.value).toBe(1500);
  });

  it('tsp to tbsp', () => {
    const r = convert({ value: 9, unit: 'tsp' }, 'tbsp');
    expect(r.ok && r.value.value).toBe(3);
  });

  it('is identity for the same unit', () => {
    const r = convert({ value: 7, unit: 'g' }, 'g');
    expect(r.ok && r.value.value).toBe(7);
  });
});

describe('convert — the most important test in this file', () => {
  it('FAILS to convert 1 cup of flour to grams without a density, rather than guessing', () => {
    const r = convert({ value: 1, unit: 'cup' }, 'g', { ingredientSlug: 'plain-flour' });
    expect(r.ok).toBe(false);
    // It must not silently return 240 by assuming water.
    expect(!r.ok && r.error.kind).toBe('MISSING_DENSITY');
  });

  it('converts 1 cup of water to 240 g when the density is known', () => {
    const r = convert({ value: 1, unit: 'cup' }, 'g', { densityGPerMl: 1 });
    expect(r.ok && Math.round(r.value.value)).toBe(240);
  });

  it('converts 1 cup of flour correctly when the density is known', () => {
    const r = convert({ value: 1, unit: 'cup' }, 'g', { densityGPerMl: 0.53 });
    expect(r.ok && Math.round(r.value.value)).toBe(127);
  });
});

describe('convert — count', () => {
  it('converts cloves to grams with a per-piece weight', () => {
    const r = convert({ value: 3, unit: 'clove' }, 'g', { gramsPerPiece: 5 });
    expect(r.ok && r.value.value).toBe(15);
  });

  it('fails without a per-piece weight', () => {
    const r = convert({ value: 3, unit: 'clove' }, 'g', { ingredientSlug: 'garlic' });
    expect(!r.ok && r.error.kind).toBe('MISSING_PIECE_WEIGHT');
  });
});

describe('convert — imprecise', () => {
  it('never converts a pinch', () => {
    const r = convert({ value: 1, unit: 'pinch' }, 'g', { densityGPerMl: 1, gramsPerPiece: 1 });
    expect(!r.ok && r.error.kind).toBe('NOT_CONVERTIBLE');
  });
});
