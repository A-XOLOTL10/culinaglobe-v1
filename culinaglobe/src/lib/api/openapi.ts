import { z } from 'zod';
import { ActivityEventSchema, HeartbeatSchema, MAX_HEARTBEAT_BYTES } from '@/lib/activity/events';
import { ApiErrorSchema } from './envelope';

/**
 * The OpenAPI 3.1 description of CulinaGlobe's HTTP API, served at
 * /api/openapi.json and shown in Swagger UI at /api-docs.
 *
 * Schemas are generated from the same zod schemas the routes validate with
 * (zod's built-in z.toJSONSchema), so the documentation cannot drift from
 * what the server actually accepts. To document a new endpoint: export its
 * zod schemas from lib/, add them to `components.schemas`, and add a path.
 */

function schema(s: z.ZodType) {
  const json = z.toJSONSchema(s, { target: 'draft-2020-12', unrepresentable: 'any' }) as Record<
    string,
    unknown
  >;
  delete json.$schema;
  return json;
}

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

const errorResponse = (description: string) => ({
  description,
  content: { 'application/json': { schema: ref('ApiError') } },
});

export function buildOpenApiDocument(serverUrl: string) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'CulinaGlobe API',
      version: '0.1.0',
      description:
        'HTTP API for the CulinaGlobe website and, later, the AI Studio.\n\n' +
        '**Conventions**\n' +
        '- JSON in, JSON out. Errors always use the `ApiError` shape.\n' +
        '- Browser endpoints authenticate with the Supabase session cookie and ' +
        'reject cross-site requests (the `Origin` header must be this site).\n' +
        '- Nothing here accepts or returns health, allergy or diet data: that ' +
        'stays on the user’s device.',
    },
    servers: [{ url: serverUrl }],
    tags: [
      { name: 'Activity', description: 'Time on site and dish interest (consent required).' },
      { name: 'Meta', description: 'About the API itself.' },
    ],
    paths: {
      '/api/activity': {
        post: {
          tags: ['Activity'],
          summary: 'Send an activity heartbeat',
          description:
            'Sent by the browser every 30 seconds and when the tab is hidden. Records active ' +
            'seconds and a batch of events against the current visit session.\n\n' +
            'Only acts when the `cg_consent=all` cookie is present; otherwise it accepts the ' +
            'request and records nothing. Sets the httpOnly `cg_vid` (visitor) and `cg_sid` ' +
            '(session) cookies. Time is clamped server-side to the seconds that really ' +
            `passed. Body limit: ${MAX_HEARTBEAT_BYTES / 1024} KB.`,
          security: [{}, { supabaseSession: [] }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: ref('Heartbeat') } },
          },
          responses: {
            '204': { description: 'Recorded (or ignored because consent was not given).' },
            '400': errorResponse('The body failed validation. `issues` lists each problem.'),
            '403': errorResponse('Cross-site request.'),
            '413': errorResponse('Body too large.'),
            '503': errorResponse('The database is not reachable.'),
          },
        },
        delete: {
          tags: ['Activity'],
          summary: 'Stop tracking this browser',
          description:
            'Clears the visitor and session cookies. Called when someone withdraws consent.',
          responses: { '204': { description: 'Cookies cleared.' } },
        },
      },
      '/api/openapi.json': {
        get: {
          tags: ['Meta'],
          summary: 'This document',
          responses: {
            '200': {
              description: 'The OpenAPI 3.1 document.',
              content: { 'application/json': { schema: { type: 'object' } } },
            },
          },
        },
      },
    },
    components: {
      schemas: {
        Heartbeat: schema(HeartbeatSchema),
        ActivityEvent: schema(ActivityEventSchema),
        ApiError: schema(ApiErrorSchema),
      },
      securitySchemes: {
        supabaseSession: {
          type: 'apiKey',
          in: 'cookie',
          name: 'sb-<project-ref>-auth-token',
          description: 'Set by Supabase Auth when the user signs in.',
        },
      },
    },
  };
}
