import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLegalDoc, LEGAL_DOCS } from '@/content/legal';
import { isSlug } from '@/lib/security/slug';

// Only the documents that exist are routes. Any other slug is a 404 at the
// router, before this file runs.
export const dynamicParams = false;

export function generateStaticParams() {
  return LEGAL_DOCS.map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata(props: PageProps<'/legal/[slug]'>): Promise<Metadata> {
  const { slug } = await props.params;
  const doc = isSlug(slug) ? getLegalDoc(slug) : undefined;
  if (!doc) return { title: 'Not found' };
  return {
    title: doc.title,
    description: doc.summary,
    alternates: { canonical: `/legal/${doc.slug}` },
  };
}

export default async function LegalPage(props: PageProps<'/legal/[slug]'>) {
  const { slug } = await props.params;
  const doc = isSlug(slug) ? getLegalDoc(slug) : undefined;
  if (!doc) notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <header>
        <p className="eyebrow text-accent">Legal</p>
        <h1 className="display-italic mt-2 text-[clamp(1.9rem,4vw,2.6rem)] leading-tight">
          {doc.title}
        </h1>
        <p className="text-text-muted mt-3 text-[15px] leading-relaxed">{doc.summary}</p>
        <p className="meta text-text-dim mt-3 text-[11px]">
          Last updated {doc.lastUpdated}
          {doc.status === 'draft' ? ' · Draft — under legal review' : ''}
        </p>
      </header>

      <nav aria-label="Legal documents" className="mt-6 flex flex-wrap gap-2">
        {LEGAL_DOCS.map((d) => (
          <Link
            key={d.slug}
            href={`/legal/${d.slug}`}
            aria-current={d.slug === doc.slug ? 'page' : undefined}
            className={
              d.slug === doc.slug
                ? 'bg-accent text-text-on-accent rounded-full px-4 py-1.5 text-[13px]'
                : 'border-line bg-surface-2 text-text-muted hover:text-text rounded-full border px-4 py-1.5 text-[13px]'
            }
          >
            {d.title}
          </Link>
        ))}
      </nav>

      <div className="mt-8 space-y-7">
        {doc.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-[17px] font-semibold">{section.heading}</h2>
            {section.paragraphs.map((p) => (
              <p key={p} className="text-text-muted mt-2.5 text-[15px] leading-relaxed">
                {p}
              </p>
            ))}
            {section.bullets ? (
              <ul className="text-text-muted mt-2.5 list-disc space-y-1.5 ps-5 text-[15px] leading-relaxed">
                {section.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
    </div>
  );
}
