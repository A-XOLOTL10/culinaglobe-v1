'use client';

import Link from 'next/link';
import { Bookmark, ShoppingBag } from 'lucide-react';
import { useKitchen } from '../KitchenProvider';

function Indicator({
  href,
  label,
  count,
  tone,
  children,
}: {
  href: string;
  label: string;
  count: number;
  tone: 'accent' | 'mint';
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={count > 0 ? `${label}, ${count} item${count === 1 ? '' : 's'}` : label}
      className="border-line bg-surface text-text-muted hover:border-line-strong hover:text-text relative grid h-11 w-11 place-items-center rounded-full border transition-colors"
    >
      {children}
      {count > 0 ? (
        <span
          className={`meta absolute -top-1 -right-1 grid h-[19px] min-w-[19px] place-items-center rounded-full px-1 text-[10px] font-semibold ${
            tone === 'accent' ? 'bg-accent text-text-on-accent' : 'bg-mint text-[#04140d]'
          }`}
        >
          {count}
        </span>
      ) : null}
    </Link>
  );
}

export function KitchenIndicators() {
  const { savedSlugs, shoppingItems, isHydrated } = useKitchen();
  const saved = isHydrated ? savedSlugs.length : 0;
  const items = isHydrated ? shoppingItems.length : 0;

  return (
    <div className="flex items-center gap-2">
      <Indicator href="/saved" label="Saved recipes" count={saved} tone="accent">
        <Bookmark size={17} aria-hidden />
      </Indicator>
      <Indicator href="/shopping-list" label="Shopping list" count={items} tone="mint">
        <ShoppingBag size={17} aria-hidden />
      </Indicator>
    </div>
  );
}
