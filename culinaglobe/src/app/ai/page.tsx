import type { Metadata } from 'next';
import Link from 'next/link';
import { Sparkles, ChefHat, Wand2, ShieldCheck } from 'lucide-react';
import { FEATURES } from '@/config/features';
import { notFound } from 'next/navigation';

export const metadata: Metadata = {
  title: 'AI Studio',
  description: 'What the CulinaGlobe AI Studio will do, and what it deliberately will not.',
  alternates: { canonical: '/ai' },
};

const PLANNED = [
  {
    icon: ChefHat,
    title: 'AI Sous-Chef',
    body: 'Ask a question about the recipe in front of you — a substitution, why a step exists, what went wrong — and get an answer grounded in that recipe rather than the open internet.',
  },
  {
    icon: Wand2,
    title: 'Cook from what you have',
    body: 'List what is in the kitchen and get the dishes you can actually make tonight, ranked by how little you would have to buy.',
  },
  {
    icon: ShieldCheck,
    title: 'Reviewed before it ships',
    body: 'Generated recipes are labelled as generated, never mixed silently into the curated catalogue, and never allowed to make a safety claim.',
  },
];

export default function AiStudioPage() {
  if (FEATURES.aiStudio === 'off') notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <span className="bg-accent-soft text-accent grid h-14 w-14 place-items-center rounded-(--radius-md)">
        <Sparkles size={24} aria-hidden />
      </span>

      <p className="eyebrow text-accent mt-6">Not built yet</p>
      <h1 className="display-italic mt-2 text-[clamp(2.1rem,5vw,3rem)] leading-tight">
        The AI Studio is honest about being empty
      </h1>
      <p className="text-text-muted mt-4 text-[16px] leading-relaxed">
        There is no model behind this page yet, so there is no chat box pretending otherwise. V1 is
        the catalogue, the scaler and the shopping list — the parts that work offline and cannot
        make anything up. Here is what lands next, and the rule each part has to follow.
      </p>

      <ul className="mt-9 space-y-4">
        {PLANNED.map(({ icon: Icon, title, body }) => (
          <li key={title} className="border-line bg-surface rounded-(--radius-lg) border p-5">
            <h2 className="flex items-center gap-3 text-[16px] font-semibold">
              <span className="bg-surface-2 text-accent grid h-9 w-9 shrink-0 place-items-center rounded-(--radius-sm)">
                <Icon size={17} aria-hidden />
              </span>
              {title}
            </h2>
            <p className="text-text-muted mt-2 text-[14px] leading-relaxed">{body}</p>
          </li>
        ))}
      </ul>

      <div className="border-line bg-surface-2 mt-9 rounded-(--radius-lg) border p-5">
        <h2 className="text-[15px] font-semibold">Why it is not here in V1</h2>
        <p className="text-text-muted mt-2 text-[13.5px] leading-relaxed">
          Recipe text is user-facing content, and content that gets fed back into a model is an
          injection surface. Doing that properly needs a boundary that treats every recipe body as
          untrusted input. That boundary is worth building slowly, and it is not what makes V1
          useful.
        </p>
      </div>

      <Link
        href="/recipes"
        className="bg-accent text-text-on-accent hover:bg-accent-hot mt-8 inline-flex h-12 items-center rounded-(--radius-sm) px-6 text-[15px] font-medium transition-colors"
      >
        Browse the recipes that do work
      </Link>
    </div>
  );
}
