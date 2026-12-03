import type { GuestShoppingItem } from '@/lib/data/guest/schema';

/**
 * Merging this device's kitchen with the account's, at sign-in.
 *
 * Saved recipes: the union — nothing anyone saved is lost. Newest first,
 * device saves before account saves when both are new.
 *
 * Shopping list: one list wins whole, rather than adding the two together.
 * Adding would double every quantity that is on both (the same list synced
 * earlier from this device). The newer list wins; an empty side always loses.
 */

export function mergeSaved(device: readonly string[], account: readonly string[]): string[] {
  return [...new Set([...device, ...account])];
}

export type ListWinner = 'device' | 'account' | 'same';

export function chooseList(
  device: { items: readonly GuestShoppingItem[]; updatedAt: string },
  account: { items: readonly GuestShoppingItem[]; updatedAt: string } | null,
): ListWinner {
  if (!account || account.items.length === 0) return device.items.length === 0 ? 'same' : 'device';
  if (device.items.length === 0) return 'account';
  if (JSON.stringify(device.items) === JSON.stringify(account.items)) return 'same';
  return Date.parse(device.updatedAt) > Date.parse(account.updatedAt) ? 'device' : 'account';
}

/** What changed in the saved list since the last sync: rows to add and remove. */
export function savedDiff(
  before: readonly string[],
  after: readonly string[],
): { add: string[]; remove: string[] } {
  const b = new Set(before);
  const a = new Set(after);
  return { add: after.filter((s) => !b.has(s)), remove: before.filter((s) => !a.has(s)) };
}
