import Link from 'next/link';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import { ALLERGEN_DISCLAIMER } from '@/config/site';
import { formatAllergenList } from '@/lib/allergens';
import type { AllergenKey } from '@/lib/data/types';

/**
 * States what a recipe CONTAINS. Never what it is safe for (ADR-022).
 *
 * The disclaimer is not dismissible, because the claim it qualifies is on the
 * same screen every time.
 */
export function AllergenNotice({ allergens }: { allergens: AllergenKey[] }) {
  const hasAllergens = allergens.length > 0;

  return (
    <section
      aria-labelledby="allergen-heading"
      className={`rounded-(--radius-md) border p-4 ${
        hasAllergens ? 'border-danger/25 bg-danger-soft' : 'border-line bg-surface-2'
      }`}
    >
      <h2 id="allergen-heading" className="flex items-center gap-2 text-[15px] font-semibold">
        {hasAllergens ? (
          <AlertTriangle size={16} className="text-danger shrink-0" aria-hidden />
        ) : (
          <ShieldCheck size={16} className="text-mint shrink-0" aria-hidden />
        )}
        {hasAllergens ? (
          <>
            Contains:{' '}
            <span className="text-danger font-normal">{formatAllergenList(allergens)}</span>
          </>
        ) : (
          <>No declarable allergens in the listed ingredients</>
        )}
      </h2>
      <p className="text-text-muted mt-2 text-[12.5px] leading-relaxed">
        {ALLERGEN_DISCLAIMER}{' '}
        <Link href="/legal/health-and-allergens" className="hover:text-accent underline">
          Health &amp; Allergy notice
        </Link>
      </p>
    </section>
  );
}
