import Link from 'next/link';
import { CookingPot } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="mx-auto grid min-h-[60vh] max-w-xl place-items-center px-4 py-16 text-center">
      <div>
        <span className="bg-surface-2 text-accent mx-auto grid h-16 w-16 place-items-center rounded-[--radius-md]">
          <CookingPot size={28} aria-hidden />
        </span>
        <p className="eyebrow text-text-dim mt-6">404</p>
        <h1 className="display-italic mt-2 text-[clamp(2rem,5vw,2.8rem)] leading-tight">
          Nothing is cooking here
        </h1>
        <p className="text-text-muted mt-3 text-[15px] leading-relaxed">
          That page does not exist — either the link is old, or the dish has not been written yet.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/recipes"
            className="bg-accent text-text-on-accent hover:bg-accent-hot inline-flex h-12 items-center rounded-[--radius-sm] px-6 text-[15px] font-medium transition-colors"
          >
            Browse all recipes
          </Link>
          <Link
            href="/"
            className="border-line-strong text-text hover:bg-surface-2 inline-flex h-12 items-center rounded-[--radius-sm] border px-6 text-[15px] font-medium transition-colors"
          >
            Back home
          </Link>
        </div>
      </div>
    </div>
  );
}
