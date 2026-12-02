import Link from 'next/link';
import { HeartPulse } from 'lucide-react';
import { HEALTH_CAUTIONS } from '@/lib/health/cautions';
import type { HealthCautionKey } from '@/lib/data/types';

/**
 * Food-safety cautions derived from this recipe's ingredients — raw poultry,
 * alcohol, very hot chillies and so on. Like the allergen notice it states what
 * the recipe involves, never that it is safe for anyone, and it links to the
 * full Health & Allergy notice.
 */
export function HealthNotice({ cautions }: { cautions: HealthCautionKey[] }) {
  if (cautions.length === 0) return null;

  return (
    <section
      aria-labelledby="health-heading"
      className="border-warn/25 rounded-(--radius-md) border bg-[#221a08] p-4"
    >
      <h2 id="health-heading" className="flex items-center gap-2 text-[15px] font-semibold">
        <HeartPulse size={16} className="text-warn shrink-0" aria-hidden />
        Health &amp; safety notes
      </h2>
      <ul className="mt-3 space-y-2.5">
        {cautions.map((key) => (
          <li key={key} className="text-[13px] leading-relaxed">
            <strong className="text-warn font-medium">{HEALTH_CAUTIONS[key].title}.</strong>{' '}
            <span className="text-text-muted">{HEALTH_CAUTIONS[key].guidance}</span>
          </li>
        ))}
      </ul>
      <p className="text-text-dim mt-3 text-[12px]">
        General food-safety information, not medical advice.{' '}
        <Link href="/legal/health-and-allergens" className="hover:text-accent underline">
          Read the Health &amp; Allergy notice
        </Link>
        .
      </p>
    </section>
  );
}
