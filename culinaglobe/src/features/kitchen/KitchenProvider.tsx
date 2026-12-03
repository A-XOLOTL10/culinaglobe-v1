'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import * as guest from '@/lib/data/guest/guestStore';
import { mergeShoppingItems, removeRecipeContributions } from '@/lib/grocery/merge';
import type { GuestShoppingItem, GuestState } from '@/lib/data/guest/guestStore';

interface KitchenContextValue {
  isHydrated: boolean;
  isDegraded: boolean;
  savedSlugs: string[];
  shoppingItems: GuestShoppingItem[];
  isSaved: (slug: string) => boolean;
  toggleSaved: (slug: string) => void;
  addItems: (items: GuestShoppingItem[]) => void;
  removeRecipeItems: (recipeSlug: string) => void;
  toggleItem: (id: string) => void;
  clearList: () => void;
  /** Put the list back exactly as it was — the Undo in notifications. */
  restoreList: (items: GuestShoppingItem[]) => void;
}

const KitchenContext = createContext<KitchenContextValue | null>(null);

/**
 * One of at most three contexts in the app (ADR-011). It owns everything that
 * belongs to "this device's kitchen": saved recipes and the shopping list.
 *
 * Nothing here talks to localStorage directly — that is guestStore's job, and
 * it is the only module allowed to (ADR-012).
 */
export function KitchenProvider({ children }: { children: ReactNode }) {
  // localStorage is an external store, so React reads it as one. The server
  // snapshot is a stable empty state, which makes the first client render match
  // the server HTML exactly and gives us `isHydrated` for free.
  const state: GuestState = useSyncExternalStore(
    guest.subscribe,
    guest.getSnapshot,
    guest.getServerSnapshot,
  );

  const isHydrated = state !== guest.SERVER_SNAPSHOT;
  const savedSlugs = state.savedRecipeSlugs;
  const shoppingItems = state.shoppingItems;

  const isSaved = useCallback((slug: string) => savedSlugs.includes(slug), [savedSlugs]);

  const toggleSaved = useCallback((slug: string) => {
    guest.write((s) => ({
      ...s,
      savedRecipeSlugs: s.savedRecipeSlugs.includes(slug)
        ? s.savedRecipeSlugs.filter((x) => x !== slug)
        : [slug, ...s.savedRecipeSlugs],
    }));
  }, []);

  const addItems = useCallback((items: GuestShoppingItem[]) => {
    guest.write((s) => ({ ...s, shoppingItems: mergeShoppingItems(s.shoppingItems, items) }));
  }, []);

  const removeRecipeItems = useCallback((recipeSlug: string) => {
    guest.write((s) => ({
      ...s,
      shoppingItems: removeRecipeContributions(s.shoppingItems, recipeSlug),
    }));
  }, []);

  const toggleItem = useCallback((id: string) => {
    guest.write((s) => ({
      ...s,
      shoppingItems: s.shoppingItems.map((i) =>
        i.id === id ? { ...i, isChecked: !i.isChecked } : i,
      ),
    }));
  }, []);

  const clearList = useCallback(() => {
    guest.write((s) => ({ ...s, shoppingItems: [] }));
  }, []);

  const restoreList = useCallback((items: GuestShoppingItem[]) => {
    guest.write((s) => ({ ...s, shoppingItems: items }));
  }, []);

  const value = useMemo<KitchenContextValue>(
    () => ({
      isHydrated,
      isDegraded: guest.isDegraded(),
      savedSlugs,
      shoppingItems,
      isSaved,
      toggleSaved,
      addItems,
      removeRecipeItems,
      toggleItem,
      clearList,
      restoreList,
    }),
    [
      isHydrated,
      savedSlugs,
      shoppingItems,
      isSaved,
      toggleSaved,
      addItems,
      removeRecipeItems,
      toggleItem,
      clearList,
      restoreList,
    ],
  );

  return <KitchenContext.Provider value={value}>{children}</KitchenContext.Provider>;
}

export function useKitchen(): KitchenContextValue {
  const ctx = useContext(KitchenContext);
  if (!ctx) throw new Error('useKitchen must be used inside <KitchenProvider>.');
  return ctx;
}
