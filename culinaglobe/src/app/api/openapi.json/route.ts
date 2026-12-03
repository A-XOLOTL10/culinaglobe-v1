import { NextResponse, type NextRequest } from 'next/server';
import { buildOpenApiDocument } from '@/lib/api/openapi';

/** GET /api/openapi.json — the API description that Swagger UI renders. */
export function GET(request: NextRequest) {
  return NextResponse.json(buildOpenApiDocument(request.nextUrl.origin), {
    headers: { 'Cache-Control': 'public, max-age=300' },
  });
}
