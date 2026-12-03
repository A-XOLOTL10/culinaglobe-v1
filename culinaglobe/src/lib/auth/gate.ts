/**
 * Which features need an account, and when to suggest creating one.
 *
 * Open to everyone: reading recipes, watching videos, searching, scaling
 * portions, the legal pages. Account needed: anything that stores something
 * for the person (saved recipes, shopping list), anything touching health
 * information (the food/allergy profile), and the premium AI features.
 */

export type LockedFeature = 'save' | 'list' | 'profile' | 'ai';

export const LOCKED_FEATURE_COPY: Record<LockedFeature, { title: string; body: string }> = {
  save: {
    title: 'Save recipes to your account',
    body: 'Create a free account to keep the dishes you love — on your phone, tablet and computer.',
  },
  list: {
    title: 'Build your shopping list',
    body: 'Create a free account to turn recipes into one shopping list that follows you to the shop.',
  },
  profile: {
    title: 'Set up your food profile',
    body: 'Allergies and dietary needs need an account, so they are protected and only you can change them. They stay on your device.',
  },
  ai: {
    title: 'Cook with CulinaGlobe AI',
    body: 'AI recipe help, smart substitutes and portion planning are free with an account.',
  },
};

/** Pages where the sign-up suggestion must never interrupt. */
const QUIET = /^\/(sign-in|welcome|auth|account|privacy|terms|health-and-allergens|api-docs)(\/|$)/;

export const NUDGE_AFTER_PAGES = 2;
export const NUDGE_AFTER_MS = 40_000;
export const NUDGE_SNOOZE_MS = 7 * 86_400_000;

export interface NudgeInput {
  signedOut: boolean;
  pathname: string;
  /** The cookie question has been answered (so two prompts never stack). */
  consentAnswered: boolean;
  shownThisVisit: boolean;
  /** When "Not now" was last pressed (ms), if ever. */
  snoozedAt: number | null;
  pagesThisVisit: number;
  msOnSite: number;
  now: number;
}

/** Once per visit, after a little browsing, never right after "Not now". */
export function shouldNudge(i: NudgeInput): boolean {
  if (!i.signedOut || !i.consentAnswered || i.shownThisVisit) return false;
  if (QUIET.test(i.pathname)) return false;
  if (i.snoozedAt !== null && i.now - i.snoozedAt < NUDGE_SNOOZE_MS) return false;
  return i.pagesThisVisit >= NUDGE_AFTER_PAGES || i.msOnSite >= NUDGE_AFTER_MS;
}
