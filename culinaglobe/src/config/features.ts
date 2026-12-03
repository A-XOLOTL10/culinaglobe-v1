/**
 * Feature flags (ADR-007). Three states, deliberately:
 *   off     — render nothing at all. Never a disabled control.
 *   preview — real UI, real local behaviour, honestly labelled.
 *   on      — fully wired to the server.
 */
export type FeatureState = 'off' | 'preview' | 'on';

export type FeatureKey =
  'savedRecipes' | 'shoppingList' | 'aiStudio' | 'aiChef' | 'cultureGuides' | 'video' | 'accounts';

export const FEATURES: Record<FeatureKey, FeatureState> = {
  savedRecipes: 'preview', // guest store, device-local
  shoppingList: 'preview', // guest store, device-local
  cultureGuides: 'on', // cuisine context ships with V1 seed data
  video: 'preview', // player shows only where a recipe has a video URL
  aiStudio: 'preview', // modal shell, coming-soon state (V3)
  aiChef: 'preview', // modal shell, coming-soon state (V3)
  accounts: 'on', // Supabase Auth: Google, Apple (when enabled), email code
};

export function isEnabled(key: FeatureKey): boolean {
  return FEATURES[key] !== 'off';
}

export function isPreview(key: FeatureKey): boolean {
  return FEATURES[key] === 'preview';
}
