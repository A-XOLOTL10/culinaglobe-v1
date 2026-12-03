'use client';

import dynamic from 'next/dynamic';
import 'swagger-ui-react/swagger-ui.css';

// Swagger UI is large (~1 MB). Loaded only on this page, only in the browser,
// so it never touches the bundle of any other page.
const SwaggerUI = dynamic(() => import('swagger-ui-react'), {
  ssr: false,
  loading: () => <p className="p-6 text-sm">Loading API reference…</p>,
});

export function SwaggerView({ url }: { url: string }) {
  return <SwaggerUI url={url} docExpansion="list" defaultModelsExpandDepth={1} tryItOutEnabled />;
}
