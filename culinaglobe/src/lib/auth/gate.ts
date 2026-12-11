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

/** Pages where the sign-up suggestion (and the install offer) must never interrupt. */
export const QUIET_PATHS =
  /^\/(sign-in|welcome|auth|account|admin|offline|privacy|terms|health-and-allergens|api-docs)(\/|$)/;

/** The sign-up suggestion appears after this much time since the visitor started scrolling. */
export const NUDGE_AFTER_SCROLL_MS = 10_000;
/** "Not now" hides it until the next day. */
export const NUDGE_SNOOZE_MS = 86_400_000;

export interface NudgeInput {
  signedOut: boolean;
  pathname: string;
  shownThisVisit: boolean;
  /** When "Not now" was last pressed (ms), if ever. */
  snoozedAt: number | null;
  /** When the visitor first scrolled on this visit (ms), or null if they have not. */
  firstScrollAt: number | null;
  now: number;
}

/**
 * Once per visit, 10 seconds after the visitor starts scrolling (they are
 * reading, not bouncing), never on sign-in/legal/account pages, and not again
 * the same day after "Not now".
 */
export function shouldNudge(i: NudgeInput): boolean {
  if (!i.signedOut || i.shownThisVisit) return false;
  if (QUIET_PATHS.test(i.pathname)) return false;
  if (i.snoozedAt !== null && i.now - i.snoozedAt < NUDGE_SNOOZE_MS) return false;
  return i.firstScrollAt !== null && i.now - i.firstScrollAt >= NUDGE_AFTER_SCROLL_MS;
}

/**
 * Pages the INSTALLED app shows without an account. Everything else in the
 * app needs sign-in first, so every app user is a known account.
 */
const APP_OPEN_PATHS = /^\/(sign-in|welcome|auth|offline|privacy|terms|health-and-allergens)(\/|$)/;

export function appPageNeedsAccount(pathname: string): boolean {
  return !APP_OPEN_PATHS.test(pathname);
}
