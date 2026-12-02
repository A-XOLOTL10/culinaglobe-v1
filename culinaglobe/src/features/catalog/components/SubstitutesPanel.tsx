import { Replace } from 'lucide-react';
import { formatAllergenList } from '@/lib/allergens';
import type { RecipeIngredient } from '@/lib/data/types';

/**
 * "Can't find it?" — for ingredients that are everyday in one country and
 * hard to get in another. Every substitute says what changes, and states its
 * allergens, because a swap can introduce one the recipe did not have.
 */
export function SubstitutesPanel({ lines }: { lines: readonly RecipeIngredient[] }) {
  const seen = new Set<string>();
  const withSubs = lines.filter((line) => {
    const ingredient = line.ingredient;
    if (!ingredient || ingredient.substitutes.length === 0 || seen.has(ingredient.slug)) {
      return false;
    }
    seen.add(ingredient.slug);
    return true;
  });

  if (withSubs.length === 0) return null;

  return (
    <section
      aria-labelledby="substitutes-heading"
      className="border-line bg-surface rounded-(--radius-lg) border p-4 sm:p-5"
    >
      <h2 id="substitutes-heading" className="eyebrow text-mint flex items-center gap-2">
        <Replace size={13} aria-hidden />
        Can&rsquo;t find an ingredient?
      </h2>
      <dl className="mt-3 space-y-3">
        {withSubs.map((line) => (
          <div key={line.ingredient!.slug}>
            <dt className="text-[14px] font-medium">{line.ingredient!.name}</dt>
            {line.ingredient!.substitutes.map((sub) => (
              <dd key={sub.name} className="text-text-muted mt-1 text-[13px] leading-relaxed">
                Try <span className="text-text">{sub.name}</span> — {sub.note}{' '}
                <span className="meta text-text-dim text-[11px]">
                  {sub.allergens === undefined
                    ? 'Allergens: check the label.'
                    : sub.allergens.length > 0
                      ? `Contains: ${formatAllergenList(sub.allergens)}.`
                      : 'No declarable allergens listed — still check the label.'}
                </span>
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </section>
  );
}
