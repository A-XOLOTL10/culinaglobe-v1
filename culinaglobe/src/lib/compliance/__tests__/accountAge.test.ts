import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_AGE_BY_COUNTRY,
  DEFAULT_ACCOUNT_AGE,
  PLATFORM_MIN_AGE,
  ageInYears,
  checkAccountEligibility,
  minimumAccountAge,
} from '../accountAge';

const today = new Date(Date.UTC(2026, 10, 25)); // 25 Nov 2026

describe('minimumAccountAge', () => {
  it('uses the country rule', () => {
    expect(minimumAccountAge(['NG'])).toBe(18);
    expect(minimumAccountAge(['GB'])).toBe(13);
    expect(minimumAccountAge(['de'])).toBe(16); // case-insensitive
  });

  it('never goes below the platform floor of 12', () => {
    expect(ACCOUNT_AGE_BY_COUNTRY.TH!.age).toBeLessThan(PLATFORM_MIN_AGE);
    expect(minimumAccountAge(['TH'])).toBe(PLATFORM_MIN_AGE);
    expect(minimumAccountAge(['BR'])).toBe(12);
  });

  it('falls back to the safest age for unknown or missing countries', () => {
    expect(minimumAccountAge([])).toBe(DEFAULT_ACCOUNT_AGE);
    expect(minimumAccountAge([undefined, null])).toBe(DEFAULT_ACCOUNT_AGE);
    expect(minimumAccountAge(['GH'])).toBe(DEFAULT_ACCOUNT_AGE);
  });

  it('applies the strictest country, so choosing another country cannot lower it', () => {
    // Detected in Nigeria, chose Canada → Nigeria's 18 still applies.
    expect(minimumAccountAge(['NG', 'CA'])).toBe(18);
    expect(minimumAccountAge(['GB', 'US'])).toBe(13);
  });

  it('every table entry is a sane age with a named law', () => {
    for (const [code, rule] of Object.entries(ACCOUNT_AGE_BY_COUNTRY)) {
      expect(code).toMatch(/^[A-Z]{2}$/);
      expect(rule.age).toBeGreaterThanOrEqual(10);
      expect(rule.age).toBeLessThanOrEqual(18);
      expect(rule.law.length).toBeGreaterThan(0);
    }
  });
});

describe('ageInYears', () => {
  it('counts a birthday only once it has happened', () => {
    expect(ageInYears(new Date(Date.UTC(2013, 10, 25)), today)).toBe(13);
    expect(ageInYears(new Date(Date.UTC(2013, 10, 26)), today)).toBe(12);
  });
});

describe('checkAccountEligibility', () => {
  it('allows someone old enough', () => {
    expect(
      checkAccountEligibility({ dateOfBirth: '2010-01-01', countries: ['GB'], today }),
    ).toEqual({ ok: true, minimumAge: 13 });
  });

  it('turns away someone too young for their country', () => {
    expect(
      checkAccountEligibility({ dateOfBirth: '2010-01-01', countries: ['NG'], today }),
    ).toMatchObject({ ok: false, reason: 'under_age', minimumAge: 18 });
  });

  it('turns 18 exactly on the birthday, not the day before', () => {
    expect(
      checkAccountEligibility({ dateOfBirth: '2008-11-25', countries: ['NG'], today }).ok,
    ).toBe(true);
    expect(
      checkAccountEligibility({ dateOfBirth: '2008-11-26', countries: ['NG'], today }).ok,
    ).toBe(false);
  });

  it.each(['2010-02-31', '25/11/2000', '', '2030-01-01', '1800-01-01'])(
    'rejects an invalid date: %s',
    (dateOfBirth) => {
      expect(checkAccountEligibility({ dateOfBirth, countries: ['GB'], today })).toMatchObject({
        ok: false,
        reason: 'invalid_date',
      });
    },
  );
});
