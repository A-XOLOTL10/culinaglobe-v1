import { describe, expect, it } from 'vitest';
import { emptyFoodProfile, excludedCautions, parseFoodProfile } from '../foodProfile';

const now = new Date('2026-11-25T10:00:00.000Z');

describe('parseFoodProfile', () => {
  it('round-trips a valid profile', () => {
    const profile = {
      ...emptyFoodProfile(now),
      allergens: ['peanut', 'sesame'],
      diet: ['vegetarian'],
      needs: ['low_salt'],
      lovedCuisines: ['nigerian'],
      personalise: true,
      allergiesConfirmedAt: now.toISOString(),
    };
    expect(parseFoodProfile(profile)).toEqual(profile);
  });

  it('rejects unknown allergens, diets and needs instead of storing them', () => {
    expect(parseFoodProfile({ ...emptyFoodProfile(now), allergens: ['kryptonite'] })).toBeNull();
    expect(parseFoodProfile({ ...emptyFoodProfile(now), diet: ['carnivore'] })).toBeNull();
    expect(parseFoodProfile({ ...emptyFoodProfile(now), needs: ['toString'] })).toBeNull();
  });

  it('rejects bad slugs and wrong versions, and never throws', () => {
    expect(parseFoodProfile({ ...emptyFoodProfile(now), lovedCuisines: ['<script>'] })).toBeNull();
    expect(parseFoodProfile({ ...emptyFoodProfile(now), version: 2 })).toBeNull();
    expect(parseFoodProfile('not an object')).toBeNull();
    expect(parseFoodProfile(null)).toBeNull();
  });

  it('removes duplicates and unknown keys', () => {
    const parsed = parseFoodProfile({
      ...emptyFoodProfile(now),
      allergens: ['egg', 'egg'],
      somethingExtra: 'ignored',
    });
    expect(parsed?.allergens).toEqual(['egg']);
    expect(parsed).not.toHaveProperty('somethingExtra');
  });
});

describe('excludedCautions', () => {
  it('maps food needs to the cautions they rule out', () => {
    const cautions = excludedCautions({ ...emptyFoodProfile(now), needs: ['pregnancy_safe'] });
    expect([...cautions].sort()).toEqual(['alcohol', 'raw_egg', 'raw_meat', 'raw_poultry']);
  });

  it('rules out hot chilli only when spice is "none"', () => {
    expect(excludedCautions({ ...emptyFoodProfile(now), spice: 'none' }).has('hot_chilli')).toBe(
      true,
    );
    expect(excludedCautions({ ...emptyFoodProfile(now), spice: 'mild' }).has('hot_chilli')).toBe(
      false,
    );
  });
});
