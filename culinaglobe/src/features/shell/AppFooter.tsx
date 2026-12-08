import Image from 'next/image';
import Link from 'next/link';
import { InstallAppButton } from '@/features/pwa/InstallAppButton';
import { SITE } from '@/config/site';
import { LEGAL_DOCS } from '@/content/legal';
import type { Cuisine } from '@/lib/data/types';

export function AppFooter({ cuisines }: { cuisines: Cuisine[] }) {
  return (
    <footer className="border-line bg-surface/40 relative z-[1] mt-16 border-t">
      <div className="mx-auto grid max-w-[1400px] gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <span className="flex items-center gap-2.5">
            <Image
              src="/brand/culinaglobe-mark.png"
              alt=""
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 rounded-(--radius-sm)"
            />
            <span className="display-italic text-[19px] leading-none">
              Culina<span className="text-accent">Globe</span>
            </span>
          </span>
          <p className="text-text-muted mt-4 max-w-sm text-[13.5px] leading-relaxed">
            {SITE.tagline} Recipes are written here, scaled with real units, and turned into one
            shopping list. Your allergies and health needs stay on your device — we never receive
            them.
          </p>
        </div>

        <nav aria-labelledby="footer-kitchens">
          <h2 id="footer-kitchens" className="eyebrow text-text-dim">
            Kitchens
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
            {cuisines.map((cuisine) => (
              <li key={cuisine.slug}>
                <Link
                  href={`/cuisines/${cuisine.slug}`}
                  className="text-text-muted hover:text-accent text-[13.5px] transition-colors"
                >
                  {cuisine.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-labelledby="footer-site">
          <h2 id="footer-site" className="eyebrow text-text-dim">
            The app
          </h2>
          <ul className="mt-3 space-y-2">
            {[
              ['/recipes', 'All recipes'],
              ['/search', 'Search'],
              ['/saved', 'Saved recipes'],
              ['/shopping-list', 'Shopping list'],
              ['/ai', 'AI Studio (coming)'],
            ].map(([href, label]) => (
              <li key={href}>
                <Link
                  href={href!}
                  className="text-text-muted hover:text-accent text-[13.5px] transition-colors"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-line mx-auto max-w-[1400px] space-y-3 border-t px-4 py-6 sm:px-6">
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          {LEGAL_DOCS.map((doc) => (
            <li key={doc.slug}>
              <Link
                href={`/${doc.slug}`}
                className="text-text-muted hover:text-accent text-[12.5px] transition-colors"
              >
                {doc.title}
              </Link>
            </li>
          ))}
        </ul>
        <p className="meta text-text-dim text-[11px]">
          Recipe text is written for CulinaGlobe. Allergen information is derived from ingredient
          lists and is never a safety guarantee — always check your own packaging.
        </p>
        <InstallAppButton />
        <p className="meta text-text-dim text-[11px]">
          Some dish photos:{' '}
          <a
            href="https://www.themealdb.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-accent underline"
          >
            TheMealDB
          </a>
          . Images labelled “AI illustration” are generated, not photographs of the dish. Videos are
          by their YouTube creators.
        </p>
      </div>
    </footer>
  );
}
