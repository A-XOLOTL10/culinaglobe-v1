import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { buildOpenApiDocument } from '../openapi';
import { ApiErrorSchema, apiError, issuesFrom } from '../envelope';

describe('OpenAPI document', () => {
  const doc = buildOpenApiDocument('https://culinaglobe.example');

  it('is OpenAPI 3.1 with every referenced schema defined', () => {
    expect(doc.openapi).toBe('3.1.0');
    const refs = [...JSON.stringify(doc).matchAll(/"#\/components\/schemas\/(\w+)"/g)].map(
      (m) => m[1],
    );
    for (const name of refs) expect(doc.components.schemas).toHaveProperty(name!);
  });

  it('describes the activity endpoint from the real validation schema', () => {
    const hb = doc.components.schemas.Heartbeat as { properties: Record<string, unknown> };
    expect(Object.keys(hb.properties)).toEqual(
      expect.arrayContaining(['activeSeconds', 'events', 'entryPath']),
    );
    expect(doc.paths['/api/activity'].post.responses).toHaveProperty('204');
  });
});

describe('error envelope', () => {
  it('always has the same shape', () => {
    const body = apiError('invalid_request', 'Bad', { issues: [{ path: 'a', message: 'b' }] });
    expect(ApiErrorSchema.safeParse(body).success).toBe(true);
  });

  it('turns zod issues into public issue paths', () => {
    const r = z.object({ a: z.object({ b: z.number() }) }).safeParse({ a: { b: 'x' } });
    if (r.success) throw new Error('expected failure');
    expect(issuesFrom(r.error)[0]!.path).toBe('a.b');
  });
});
