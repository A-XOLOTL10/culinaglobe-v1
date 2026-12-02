import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { emptyFoodProfile } from '@/lib/profile/foodProfile';
import {
  clearFoodProfile,
  exportFoodProfile,
  importFoodProfile,
  loadFoodProfile,
  saveFoodProfile,
} from '../deviceProfileStore';

const profile = { ...emptyFoodProfile(), allergens: ['peanut' as const], personalise: true };

describe('deviceProfileStore', () => {
  beforeEach(async () => {
    await clearFoodProfile();
  });

  it('returns null when nothing is stored', async () => {
    expect(await loadFoodProfile()).toBeNull();
  });

  it('saves and loads the profile', async () => {
    await saveFoodProfile(profile);
    expect((await loadFoodProfile())?.allergens).toEqual(['peanut']);
  });

  it('refuses to save an invalid profile', async () => {
    await expect(
      saveFoodProfile({ ...profile, allergens: ['kryptonite' as never] }),
    ).rejects.toThrow();
    expect(await loadFoodProfile()).toBeNull();
  });

  it('can be removed from the device', async () => {
    await saveFoodProfile(profile);
    await clearFoodProfile();
    expect(await loadFoodProfile()).toBeNull();
  });

  it('exports and re-imports a backup file', () => {
    expect(importFoodProfile(exportFoodProfile(profile))?.allergens).toEqual(['peanut']);
  });

  it('rejects broken or tampered backup files whole', () => {
    expect(importFoodProfile('{not json')).toBeNull();
    expect(importFoodProfile('{"profile": {"allergens": ["peanut"]}}')).toBeNull();
    expect(importFoodProfile('[]')).toBeNull();
  });
});
