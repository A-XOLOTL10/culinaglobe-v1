/**
 * Who may create an account, by country.
 *
 * The rule, kept deliberately simple so it is easy to defend:
 *
 *   A person may create an account only if they are at least the age at which
 *   the law in their country lets a young person agree to an online service
 *   using their personal data WITHOUT a parent's consent.
 *
 * Below that age, the law requires verified parental consent. We do not build
 * a parental-consent system (that is where most child-privacy fines come
 * from), so younger visitors simply browse without an account. Browsing needs
 * no personal data, and the health profile lives on their own device, so they
 * still get the whole cooking experience.
 *
 * Product decision: 12 is CulinaGlobe's own floor everywhere, even where a
 * law allows younger (e.g. Thailand, 10).
 *
 * SOURCE: privacydesign.ch/kb/ages ("as of 2026-09-10"), a third-party summary
 * that itself says to verify against primary law. Entries marked `verify` are
 * flagged there as recently changed or contested. **A lawyer must review this
 * table before launch in each country.** Unknown countries get the safest
 * value (18).
 */

export const PLATFORM_MIN_AGE = 12;

/** Used when the country is unknown or not in the table: the strictest common age. */
export const DEFAULT_ACCOUNT_AGE = 18;

export interface CountryAgeRule {
  /** Minimum age to create an account in this country (before the platform floor). */
  age: number;
  law: string;
  /** True where the source marks the age as volatile, capacity-based or contested. */
  verify?: boolean;
  note?: string;
}

/** Keyed by ISO 3166-1 alpha-2 code (uppercase). The UK is GB. */
export const ACCOUNT_AGE_BY_COUNTRY: Readonly<Record<string, CountryAgeRule>> = {
  // ── Africa ──
  NG: { age: 18, law: 'NDPA 2023 + NDPR', verify: true },
  ZA: { age: 18, law: 'POPIA' },
  // Ghana, Kenya and other countries not in the source fall back to 18.

  // ── EU / EEA (GDPR Art. 8 + national law) ──
  AT: { age: 14, law: 'GDPR Art. 8 + DSG §4(4)' },
  BE: { age: 13, law: 'GDPR Art. 8 + Data Protection Act 2018 Art. 7' },
  BG: { age: 14, law: 'GDPR Art. 8 + Personal Data Protection Act' },
  HR: { age: 16, law: 'GDPR Art. 8 (default)' },
  CY: { age: 14, law: 'GDPR Art. 8 + Law 125(I)/2018' },
  CZ: { age: 15, law: 'GDPR Art. 8 + Act 110/2019 §7' },
  DK: { age: 13, law: 'GDPR Art. 8 + Data Protection Act §6(3)' },
  EE: { age: 13, law: 'GDPR Art. 8 + Personal Data Protection Act' },
  FI: { age: 13, law: 'GDPR Art. 8 + Data Protection Act 1050/2018 §5' },
  FR: { age: 15, law: 'GDPR Art. 8 + Loi Informatique et Libertés Art. 45', verify: true },
  DE: { age: 16, law: 'GDPR Art. 8 (default) + BDSG' },
  GR: { age: 15, law: 'GDPR Art. 8 + Law 4624/2019 Art. 21' },
  HU: { age: 16, law: 'GDPR Art. 8 (default)' },
  IE: { age: 16, law: 'GDPR Art. 8 + Data Protection Act 2018 §31' },
  IT: { age: 14, law: 'GDPR Art. 8 + D.Lgs. 196/2003 Art. 2-quinquies' },
  LV: { age: 13, law: 'GDPR Art. 8 + Personal Data Processing Law' },
  LT: { age: 14, law: 'GDPR Art. 8 + Law on Legal Protection of Personal Data' },
  LU: { age: 16, law: 'GDPR Art. 8 (default)' },
  MT: { age: 16, law: 'GDPR Art. 8 + Data Protection Act Cap. 586' },
  NL: { age: 16, law: 'GDPR Art. 8 + UAVG Art. 5' },
  PL: { age: 16, law: 'GDPR Art. 8 + Personal Data Protection Act 2018' },
  PT: { age: 13, law: 'GDPR Art. 8 + Law 58/2019 Art. 16' },
  RO: { age: 16, law: 'GDPR Art. 8 (default)' },
  SK: { age: 16, law: 'GDPR Art. 8 (default)' },
  SI: { age: 15, law: 'GDPR Art. 8 + ZVOP-2' },
  ES: { age: 14, law: 'GDPR Art. 8 + LOPDGDD Art. 7', verify: true },
  SE: { age: 13, law: 'GDPR Art. 8 + Data Protection Act 2018:218' },
  IS: { age: 13, law: 'GDPR Art. 8 (EEA) + Act 90/2018 Art. 10' },
  LI: { age: 16, law: 'GDPR Art. 8 (EEA, default)' },
  NO: { age: 13, law: 'GDPR Art. 8 (EEA) + Personal Data Act §5', verify: true },

  // ── Rest of Europe ──
  GB: { age: 13, law: 'UK GDPR Art. 8 + DPA 2018 s.9' },
  CH: {
    age: 16,
    law: 'revFADP + Civil Code Art. 19',
    verify: true,
    note: 'No fixed age; 16 chosen conservatively',
  },
  TR: {
    age: 18,
    law: 'KVKK + Civil Code',
    verify: true,
    note: 'No fixed age; 18 chosen conservatively',
  },

  // ── Americas ──
  US: {
    age: 13,
    law: 'COPPA',
    verify: true,
    note: 'Some US states add teen rules; review before launch',
  },
  CA: {
    age: 14,
    law: 'PIPEDA; Quebec Law 25 sets 14',
    verify: true,
    note: 'Quebec age applied nationwide',
  },
  BR: { age: 12, law: 'LGPD Art. 14' },
  AR: { age: 13, law: 'Law 25.326 + Civil Code', verify: true },
  MX: {
    age: 18,
    law: 'LFPDPPP (2025)',
    verify: true,
    note: 'No fixed age; 18 chosen conservatively',
  },

  // ── Asia-Pacific ──
  IN: { age: 18, law: 'DPDPA 2023 + DPDP Rules 2025', verify: true },
  ID: { age: 18, law: 'PDP Law 27/2022', verify: true },
  CN: { age: 14, law: 'PIPL Art. 31' },
  JP: { age: 15, law: 'APPI (PPC guidance)' },
  KR: { age: 14, law: 'PIPA' },
  SG: { age: 13, law: 'PDPA (PDPC guidance)' },
  TH: { age: 10, law: 'PDPA 2019 + Civil Code', verify: true, note: 'Platform floor (12) applies' },
  AU: {
    age: 16,
    law: 'Privacy Act 1988',
    verify: true,
    note: 'No fixed age (OAIC ~15); 16 chosen conservatively',
  },
  NZ: {
    age: 16,
    law: 'Privacy Act 2020',
    verify: true,
    note: 'No fixed age; 16 chosen conservatively',
  },

  // ── Middle East ──
  SA: { age: 18, law: 'PDPL' },
  AE: { age: 18, law: 'PDPL (Decree-Law 45/2021)', verify: true },
};

function ruleAge(country: string | undefined | null): number {
  if (!country) return DEFAULT_ACCOUNT_AGE;
  return ACCOUNT_AGE_BY_COUNTRY[country.toUpperCase()]?.age ?? DEFAULT_ACCOUNT_AGE;
}

/**
 * The minimum age for an account given every country we know about for this
 * person — typically the one detected from their connection AND the one they
 * chose. The strictest wins, so choosing "Canada" cannot be used to get round
 * Nigeria's rule. With no country at all, the safe default applies.
 */
export function minimumAccountAge(countries: ReadonlyArray<string | undefined | null>): number {
  const known = countries.filter((c): c is string => Boolean(c));
  const strictest = known.length === 0 ? DEFAULT_ACCOUNT_AGE : Math.max(...known.map(ruleAge));
  return Math.max(PLATFORM_MIN_AGE, strictest);
}

/** Whole years between a date of birth and `today` (both as YYYY-MM-DD or Date). */
export function ageInYears(dateOfBirth: Date, today: Date): number {
  let age = today.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < dateOfBirth.getUTCMonth() ||
    (today.getUTCMonth() === dateOfBirth.getUTCMonth() &&
      today.getUTCDate() < dateOfBirth.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export type AccountEligibility =
  | { ok: true; minimumAge: number }
  | { ok: false; reason: 'under_age'; minimumAge: number }
  | { ok: false; reason: 'invalid_date'; minimumAge: number };

/**
 * The single check the sign-up screen and the server both run. The server is
 * the one that counts — the screen only saves the user a wasted step.
 * Only the result (allowed / not) needs storing, never the date of birth of
 * someone who was turned away.
 */
export function checkAccountEligibility(input: {
  dateOfBirth: string;
  countries: ReadonlyArray<string | undefined | null>;
  today?: Date;
}): AccountEligibility {
  const minimumAge = minimumAccountAge(input.countries);
  const today = input.today ?? new Date();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.dateOfBirth);
  if (!match) return { ok: false, reason: 'invalid_date', minimumAge };

  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  const dob = new Date(Date.UTC(y, m - 1, d));
  // Reject 2023-02-31 style dates that JavaScript would silently roll over.
  if (dob.getUTCFullYear() !== y || dob.getUTCMonth() !== m - 1 || dob.getUTCDate() !== d) {
    return { ok: false, reason: 'invalid_date', minimumAge };
  }
  const age = ageInYears(dob, today);
  if (age < 0 || age > 120) return { ok: false, reason: 'invalid_date', minimumAge };

  return age >= minimumAge
    ? { ok: true, minimumAge }
    : { ok: false, reason: 'under_age', minimumAge };
}
