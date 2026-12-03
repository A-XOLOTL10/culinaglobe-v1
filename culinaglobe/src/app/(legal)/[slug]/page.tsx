import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLegalDoc, LEGAL_DOCS } from '@/content/legal';
import { isSlug } from '@/lib/security/slug';

/**
 * Legal documents at the top level of the site: /privacy, /terms,
 * /health-and-allergens. The (legal) folder is a route group — it organises
 * files without adding "/legal" to the address. Old /legal/… links redirect
 * here (next.config.ts).
 */

// Only the documents that exist are routes. Any other top-level slug is a 404
// at the router, before this file runs — so this catch-all cannot swallow
// mistyped addresses into a blank legal page.
export const dynamicParams = false;

export function generateStaticParams() {
  return LEGAL_DOCS.map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata(props: PageProps<'/[slug]'>): Promise<Metadata> {
  const { slug } = await props.params;
  const doc = isSlug(slug) ? getLegalDoc(slug) : undefined;
  if (!doc) return { title: 'Not found' };
  return {
    title: doc.title,
    description: doc.summary,
    alternates: { canonical: `/${doc.slug}` },
  };
}

export default async function LegalPage(props: PageProps<'/[slug]'>) {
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
            href={`/${d.slug}`}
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

      {doc.sections.length > 6 ? (
        <nav
          aria-label="On this page"
          className="border-line bg-surface mt-8 rounded-(--radius-lg) border p-5"
        >
          <p className="eyebrow text-text-dim">On this page</p>
          <ol className="mt-3 grid gap-1.5 text-[14px] sm:grid-cols-2">
            {doc.sections.map((s, i) => (
              <li key={s.heading}>
                <a href={`#${s.id ?? `s${i + 1}`}`} className="text-text-muted hover:text-text">
                  {s.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}

      <div className="mt-8 space-y-8">
        {doc.sections.map((section, i) => (
          <section key={section.heading} id={section.id ?? `s${i + 1}`} className="scroll-mt-24">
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
            {section.table ? (
              <div className="border-line mt-3 overflow-x-auto rounded-(--radius-md) border">
                <table className="w-full min-w-[520px] text-left text-[13.5px]">
                  <thead className="bg-surface-2 text-text">
                    <tr>
                      {section.table.columns.map((c) => (
                        <th key={c} scope="col" className="px-3 py-2 font-semibold">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="text-text-muted">
                    {section.table.rows.map((row) => (
                      <tr key={row.join('|')} className="border-line border-t align-top">
                        {row.map((cell, j) => (
                          <td key={j} className="px-3 py-2">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            {section.after?.map((p) => (
              <p key={p} className="text-text-muted mt-2.5 text-[15px] leading-relaxed">
                {p}
              </p>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
