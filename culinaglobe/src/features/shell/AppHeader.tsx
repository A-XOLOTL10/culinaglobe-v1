import Image from 'next/image';
import Link from 'next/link';
import { Search, Sparkles } from 'lucide-react';
import { SITE } from '@/config/site';
import { KitchenIndicators } from '@/features/kitchen/components/KitchenIndicators';
import { FEATURES } from '@/config/features';
import { AccountButton } from '@/features/auth/components/AccountButton';
import { GetAppButton } from '@/features/pwa/InstallSheet';

export function AppHeader() {
  return (
    <header className="border-line bg-bg/85 sticky top-0 z-(--z-header) border-b backdrop-blur-xl">
      <div className="mx-auto flex h-[68px] max-w-[1400px] items-center gap-4 px-4 sm:px-6">
        {/* Brand */}
        <Link
          href="/"
          aria-label={`${SITE.name} home`}
          className="flex shrink-0 items-center gap-2.5"
        >
          <Image
            src="/brand/culinaglobe-mark.png"
            alt=""
            width={40}
            height={40}
            loading="eager"
            className="h-10 w-10 shrink-0 rounded-(--radius-sm) shadow-[0_0_28px_-6px_var(--color-accent)]"
          />
          <span className="hidden sm:block">
            <span className="display-italic text-[21px] leading-none tracking-tight">
              Culina<span className="text-accent">Globe</span>
            </span>
            <span className="eyebrow text-text-dim mt-0.5 block text-[9.5px]">World Kitchen</span>
          </span>
        </Link>

        {/* Primary nav — small on purpose. Cuisine switching happens in the
            selector strip, which is a richer control than a dropdown. */}
        <nav aria-label="Primary" className="hidden shrink-0 items-center gap-1 xl:flex">
          <Link
            href="/recipes"
            className="text-text-muted hover:bg-surface-2 hover:text-text rounded-full px-3 py-2 text-sm transition-colors"
          >
            Recipes
          </Link>
          <Link
            href="/cuisines/nigerian"
            className="text-text-muted hover:bg-surface-2 hover:text-text rounded-full px-3 py-2 text-sm transition-colors"
          >
            Kitchens
          </Link>
        </nav>

        {/* Search */}
        <form
          action="/search"
          className="border-line bg-surface focus-within:border-line-strong mx-auto flex w-full max-w-xl items-center gap-2.5 rounded-full border px-4 py-2.5"
        >
          <Search size={16} className="text-text-dim shrink-0" aria-hidden />
          <input
            type="search"
            name="q"
            placeholder="Search dishes, ingredients, cuisines…"
            aria-label="Search recipes"
            className="text-text placeholder:text-text-dim w-full min-w-0 bg-transparent text-sm focus:outline-none"
          />
        </form>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-2">
          {FEATURES.aiStudio !== 'off' ? (
            <Link
              href="/ai"
              className="bg-accent text-text-on-accent hover:bg-accent-hot hidden items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium transition-colors lg:inline-flex"
            >
              <Sparkles size={15} aria-hidden />
              AI Studio
            </Link>
          ) : null}
          <GetAppButton />
          <KitchenIndicators />
          {FEATURES.accounts !== 'off' ? <AccountButton /> : null}
        </div>
      </div>
      <span className="sr-only">{SITE.tagline}</span>
    </header>
  );
}
