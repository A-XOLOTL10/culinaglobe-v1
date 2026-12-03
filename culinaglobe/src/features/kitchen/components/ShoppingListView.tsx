'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { Info, ShoppingBag, Trash2, X } from 'lucide-react';
import { useKitchen } from '../KitchenProvider';
import { notify } from '@/features/notify/notify';
import { aisleLabel, aisleRank } from '@/lib/grocery/aisles';
import { formatQuantity, UNIT_LABEL } from '@/lib/units/format';
import type { GuestShoppingItem } from '@/lib/data/guest/guestStore';
import type { UnitCode } from '@/lib/data/types';

function amountOf(item: GuestShoppingItem): string | null {
  if (item.quantity === undefined) return item.qualitativeText ?? null;
  const unit = item.unit as UnitCode | undefined;
  // A unit we do not recognise is printed as-is rather than silently converted.
  if (!unit || !(unit in UNIT_LABEL)) {
    return item.unit ? `${item.quantity} ${item.unit}` : String(item.quantity);
  }
  const f = formatQuantity(item.quantity, unit);
  return `${f.amount} ${f.unit}`;
}

export function ShoppingListView() {
  const {
    shoppingItems,
    isHydrated,
    isDegraded,
    toggleItem,
    removeRecipeItems,
    clearList,
    restoreList,
  } = useKitchen();

  // Both removals are one tap — so both can be undone from the notification.
  function clearAll() {
    const before = shoppingItems;
    clearList();
    notify({
      id: 'list:clear',
      icon: 'removed',
      title: 'Shopping list cleared',
      description: `${before.length} ${before.length === 1 ? 'item' : 'items'} removed.`,
      action: { label: 'Undo', onClick: () => restoreList(before) },
    });
  }

  function removeDish(slug: string, title: string) {
    const before = shoppingItems;
    const kitchen = before.flatMap((i) => i.sources).find((s) => s.recipeSlug === slug)?.cuisineKey;
    removeRecipeItems(slug);
    notify({
      id: `list:remove:${slug}`,
      ...(kitchen ? { kitchen } : {}),
      icon: 'removed',
      title: 'Removed from your list',
      description: `The ingredients for ${title}.`,
      action: { label: 'Undo', onClick: () => restoreList(before) },
    });
  }

  const byAisle = useMemo(() => {
    const map = new Map<string, GuestShoppingItem[]>();
    for (const item of shoppingItems) {
      const list = map.get(item.aisle) ?? [];
      list.push(item);
      map.set(item.aisle, list);
    }
    return [...map.entries()]
      .sort((a, b) => aisleRank(a[0]) - aisleRank(b[0]))
      .map(([aisle, items]) => ({
        aisle,
        items: [...items].sort((a, b) => a.displayName.localeCompare(b.displayName)),
      }));
  }, [shoppingItems]);

  const recipes = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of shoppingItems) {
      for (const source of item.sources) map.set(source.recipeSlug, source.recipeTitle);
    }
    return [...map.entries()];
  }, [shoppingItems]);

  const remaining = shoppingItems.filter((i) => !i.isChecked).length;

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-mint">On this device</p>
          <h1 className="display-italic mt-2 text-[clamp(2rem,4.5vw,2.8rem)] leading-tight">
            Shopping list
          </h1>
          {isHydrated && shoppingItems.length > 0 ? (
            <p aria-live="polite" className="meta text-text-dim mt-2">
              {remaining} of {shoppingItems.length} still to buy
            </p>
          ) : null}
        </div>
        {isHydrated && shoppingItems.length > 0 ? (
          <button
            type="button"
            onClick={clearAll}
            className="border-line bg-surface-2 text-text-muted hover:border-danger/40 hover:text-danger inline-flex h-10 shrink-0 items-center gap-2 rounded-(--radius-sm) border px-4 text-[13.5px] transition-colors"
          >
            <Trash2 size={15} aria-hidden />
            Clear list
          </button>
        ) : null}
      </header>

      {isDegraded ? (
        <p className="border-warn/25 text-warn flex items-start gap-2.5 rounded-(--radius-md) border bg-[#2a2109] p-4 text-[13.5px]">
          <Info size={16} className="mt-px shrink-0" aria-hidden />
          This browser is blocking local storage, so this list will not survive closing the tab.
        </p>
      ) : null}

      {!isHydrated ? (
        <p className="meta text-text-dim">Loading your list…</p>
      ) : shoppingItems.length === 0 ? (
        <div className="border-line bg-surface rounded-(--radius-lg) border px-6 py-20 text-center">
          <span className="bg-surface-2 text-mint mx-auto grid h-14 w-14 place-items-center rounded-(--radius-md)">
            <ShoppingBag size={24} aria-hidden />
          </span>
          <h2 className="display-italic mt-5 text-2xl">The list is empty</h2>
          <p className="text-text-muted mx-auto mt-2 max-w-md text-sm">
            Open a recipe, set your servings, and “Add to shopping list” brings the scaled
            quantities here. Add a second recipe and the shared ingredients merge.
          </p>
          <Link
            href="/recipes"
            className="bg-accent text-text-on-accent hover:bg-accent-hot mt-6 inline-flex h-11 items-center rounded-(--radius-sm) px-5 text-sm font-medium transition-colors"
          >
            Pick a recipe
          </Link>
        </div>
      ) : (
        <>
          {/* Which recipes built this list, and a way to take one back out. */}
          <section
            aria-labelledby="from-heading"
            className="border-line bg-surface rounded-(--radius-lg) border p-4"
          >
            <h2 id="from-heading" className="eyebrow text-text-dim mb-3">
              Built from
            </h2>
            <ul className="flex flex-wrap gap-2">
              {recipes.map(([slug, title]) => (
                <li
                  key={slug}
                  className="border-line bg-surface-2 inline-flex items-center gap-1 rounded-full border py-1 ps-3 pe-1 text-[13px]"
                >
                  <Link href={`/recipes/${slug}`} className="hover:text-accent">
                    {title}
                  </Link>
                  <button
                    type="button"
                    onClick={() => removeDish(slug, title)}
                    aria-label={`Remove ${title} from the shopping list`}
                    className="text-text-dim hover:bg-danger-soft hover:text-danger grid h-6 w-6 place-items-center rounded-full transition-colors"
                  >
                    <X size={13} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {byAisle.map(({ aisle, items }) => (
            <section key={aisle} aria-labelledby={`aisle-${aisle}`}>
              <h2
                id={`aisle-${aisle}`}
                className="eyebrow border-line mb-2 border-b pb-2 text-(--color-mint)"
              >
                {aisleLabel(aisle)}
              </h2>
              <ul>
                {items.map((item) => {
                  const amount = amountOf(item);
                  return (
                    <li key={item.id} className="border-line/60 border-b last:border-0">
                      <label className="flex cursor-pointer items-start gap-3 py-3">
                        <input
                          type="checkbox"
                          checked={item.isChecked}
                          onChange={() => toggleItem(item.id)}
                          className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-(--color-mint)"
                        />
                        <span className="min-w-0 flex-1">
                          <span
                            className={
                              item.isChecked
                                ? 'text-text-dim text-[15px] line-through'
                                : 'text-text text-[15px]'
                            }
                          >
                            {item.displayName}
                          </span>
                          {item.sources.length > 1 ? (
                            <span className="meta bg-surface-2 text-text-dim ms-2 rounded-full px-2 py-0.5 text-[10px]">
                              {item.sources.length} recipes
                            </span>
                          ) : null}
                          <span className="meta text-text-dim mt-0.5 block text-[11px]">
                            {item.sources.map((s) => s.recipeTitle).join(' · ')}
                          </span>
                          {item.alternatives?.length ? (
                            <span className="text-text-dim mt-0.5 block text-[12px]">
                              Can&rsquo;t find it? Try {item.alternatives.join(' or ')}.
                            </span>
                          ) : null}
                        </span>
                        {amount ? (
                          <span
                            className={`meta shrink-0 text-[13px] whitespace-nowrap ${
                              item.isChecked ? 'text-text-dim line-through' : 'text-text-muted'
                            }`}
                          >
                            {amount}
                          </span>
                        ) : null}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

          <p className="border-line bg-surface-2 text-text-muted rounded-(--radius-md) border p-4 text-[12.5px] leading-relaxed">
            Quantities merge only when two recipes use the same ingredient in the same unit. Where a
            conversion would need a density we do not have, the lines are kept separate rather than
            guessed — an approximated shopping list is worse than an honest one.
          </p>
        </>
      )}
    </div>
  );
}
