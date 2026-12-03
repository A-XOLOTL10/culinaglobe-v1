import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SwaggerView } from '@/features/api-docs/SwaggerView';

export const metadata: Metadata = {
  title: 'API reference',
  robots: { index: false, follow: false },
};

/**
 * Swagger UI for /api/openapi.json. On in development; in production only
 * when API_DOCS=on (so the internal API is not advertised by default).
 */
export default function ApiDocsPage() {
  if (process.env.NODE_ENV === 'production' && process.env.API_DOCS !== 'on') notFound();
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
      <h1 className="display-italic text-[2rem]">CulinaGlobe API</h1>
      <p className="text-text-muted mt-2 text-[15px]">
        Every endpoint, its request and response shapes, and the error format — generated from the
        same schemas the server validates with.
      </p>
      <div className="mt-6 overflow-hidden rounded-(--radius-lg) bg-white p-2 text-black">
        <SwaggerView url="/api/openapi.json" />
      </div>
    </div>
  );
}
