'use client';

import { useEffect, useRef } from 'react';
import * as guest from '@/lib/data/guest/guestStore';
import { GuestShoppingItemSchema, type GuestShoppingItem } from '@/lib/data/guest/schema';
import { chooseList, mergeSaved, savedDiff } from '@/lib/kitchen/sync';
import { isSlug } from '@/lib/security/slug';
import { useAuth } from '@/features/auth/AuthProvider';
import { getBrowserSupabase } from '@/features/auth/supabaseBrowser';

const PUSH_DELAY_MS = 800;

/** Clears this device's copy of the kitchen (used on sign-out). */
export function clearDeviceKitchen(): void {
  guest.write((s) => ({ ...s, savedRecipeSlugs: [], shoppingItems: [] }));
}

/**
 * Keeps saved recipes and the shopping list in the signed-in user's account.
 *
 * The browser copy (localStorage, via guestStore) stays the working copy, so
 * the app is instant and works offline; this component mirrors it to
 * Supabase:
 *   - at sign-in: merge device + account (lib/kitchen/sync), apply locally,
 *     push whatever the account is missing;
 *   - after that: every change is pushed ~1 s later (saves/unsaves as rows,
 *     the list as one document).
 *
 * If the kitchen tables do not exist yet (migration not run), it does
 * nothing and the app keeps working on the device. Renders nothing.
 */
export function KitchenSync() {
  const { status, userId } = useAuth();
  const synced = useRef<{ saved: string[]; listJson: string } | null>(null);

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase || status !== 'signed-in' || !userId) {
      synced.current = null;
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    void (async () => {
      const [savedRes, listRes] = await Promise.all([
        supabase
          .from('user_saved_recipes')
          .select('dish_slug, saved_at')
          .order('saved_at', { ascending: false })
          .limit(500),
        supabase.from('user_shopping_lists').select('items, updated_at').maybeSingle(),
      ]);
      if (cancelled) return;
      if (savedRes.error || listRes.error) {
        console.warn(
          '[kitchen] account sync unavailable',
          savedRes.error?.code ?? listRes.error?.code,
        );
        return;
      }

      const local = guest.read();
      const accountSaved = savedRes.data.map((r) => r.dish_slug as string).filter((s) => isSlug(s));
      // Account data is re-validated item by item, like anything stored.
      const accountItems: GuestShoppingItem[] = [];
      for (const raw of (listRes.data?.items as unknown[] | undefined) ?? []) {
        const item = GuestShoppingItemSchema.safeParse(raw);
        if (item.success) accountItems.push(item.data);
      }

      const saved = mergeSaved(local.savedRecipeSlugs, accountSaved).slice(0, 500);
      const winner = chooseList(
        { items: local.shoppingItems, updatedAt: local.updatedAt },
        listRes.data ? { items: accountItems, updatedAt: listRes.data.updated_at as string } : null,
      );
      const items = winner === 'account' ? accountItems : local.shoppingItems;

      guest.write((s) => ({ ...s, savedRecipeSlugs: saved, shoppingItems: items }));

      const { add } = savedDiff(accountSaved, saved);
      if (add.length > 0) {
        await supabase.from('user_saved_recipes').upsert(
          add.map((dish_slug) => ({ dish_slug })),
          {
            onConflict: 'user_id,dish_slug',
            ignoreDuplicates: true,
          },
        );
      }
      if (winner === 'device') {
        await supabase
          .from('user_shopping_lists')
          .upsert({ user_id: userId, items }, { onConflict: 'user_id' });
      }
      if (!cancelled) synced.current = { saved, listJson: JSON.stringify(items) };
    })();

    const unsubscribe = guest.subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const last = synced.current;
        if (!last) return; // first merge still running
        const now = guest.read();
        const { add, remove } = savedDiff(last.saved, now.savedRecipeSlugs);
        const listJson = JSON.stringify(now.shoppingItems);
        const writes = [];
        if (add.length > 0) {
          writes.push(
            supabase.from('user_saved_recipes').upsert(
              add.map((dish_slug) => ({ dish_slug })),
              {
                onConflict: 'user_id,dish_slug',
                ignoreDuplicates: true,
              },
            ),
          );
        }
        if (remove.length > 0) {
          writes.push(supabase.from('user_saved_recipes').delete().in('dish_slug', remove));
        }
        if (listJson !== last.listJson) {
          writes.push(
            supabase
              .from('user_shopping_lists')
              .upsert({ user_id: userId, items: now.shoppingItems }, { onConflict: 'user_id' }),
          );
        }
        if (writes.length === 0) return;
        const results = await Promise.all(writes);
        const failed = results.find((r) => r.error);
        if (failed?.error) {
          console.warn('[kitchen] could not sync a change', failed.error.code);
          return; // retried with the next change; the device copy is intact
        }
        synced.current = { saved: [...now.savedRecipeSlugs], listJson };
      }, PUSH_DELAY_MS);
    });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      unsubscribe();
    };
  }, [status, userId]);

  return null;
}
