import { createStore, del, get, set } from 'idb-keyval';
import { parseFoodProfile, type FoodProfile } from '@/lib/profile/foodProfile';

/**
 * Keeps the food profile in this browser's IndexedDB (via idb-keyval, ~600 B).
 *
 * Why it survives sign-out and expired sessions: IndexedDB belongs to the
 * website on this device, not to a login. Nothing here is linked to an
 * account, and signing out does not touch it (the sign-out screen offers a
 * separate "also remove my food profile from this device" for shared devices).
 *
 * What CAN still remove it — the user should be told:
 *   - the user clearing site data or using private/incognito browsing;
 *   - Safari deleting website storage after 7 days without a visit (not for
 *     sites added to the Home Screen);
 *   - the browser freeing space when the disk is full, unless persistent
 *     storage was granted (see requestPersistentStorage).
 * The export/import functions are the backup for all of these.
 */

const store = createStore('culinaglobe', 'food-profile');
const KEY = 'profile';

export async function loadFoodProfile(): Promise<FoodProfile | null> {
  try {
    return parseFoodProfile(await get(KEY, store));
  } catch {
    // IndexedDB unavailable (some private modes) — behave as "no profile".
    return null;
  }
}

/** Validates before writing, so a bad object can never be stored. */
export async function saveFoodProfile(profile: FoodProfile): Promise<FoodProfile> {
  const valid = parseFoodProfile({ ...profile, updatedAt: new Date().toISOString() });
  if (!valid) throw new Error('Food profile failed validation');
  await set(KEY, valid, store);
  void requestPersistentStorage();
  return valid;
}

export async function clearFoodProfile(): Promise<void> {
  await del(KEY, store);
}

/**
 * Asks the browser not to evict our storage when space runs low. Chrome and
 * Edge decide silently; Firefox may ask the user, which is why this is only
 * called right after the user saves their profile. Safe to call repeatedly.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch {
    return false;
  }
}

/** A JSON file the user can keep as a backup or move to another device. */
export function exportFoodProfile(profile: FoodProfile): string {
  return JSON.stringify({ app: 'culinaglobe', kind: 'food-profile', profile }, null, 2);
}

/** Reads a backup file. Anything invalid is rejected whole: allergies must never be half-imported. */
export function importFoodProfile(text: string): FoodProfile | null {
  try {
    const data: unknown = JSON.parse(text);
    if (typeof data !== 'object' || data === null || !('profile' in data)) return null;
    return parseFoodProfile((data as { profile: unknown }).profile);
  } catch {
    return null;
  }
}
