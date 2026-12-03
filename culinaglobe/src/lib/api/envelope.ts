import { z } from 'zod';

/**
 * The one shape every CulinaGlobe API error takes — including the AI Studio
 * endpoints to come. Clients check `error.code` (stable, machine-readable),
 * show `error.message` (human-readable), and may log `error.requestId`.
 *
 *   { "error": { "code": "invalid_request", "message": "…", "issues": [...] } }
 *
 * Successful responses return their resource directly (no wrapper), or 204
 * with no body.
 */

export const API_ERROR_CODES = [
  'invalid_request', // 400 — body or query failed validation
  'unauthenticated', // 401 — sign-in needed
  'forbidden', // 403 — signed in, but not allowed (or cross-site request)
  'not_found', // 404
  'payload_too_large', // 413
  'rate_limited', // 429
  'unavailable', // 503 — a dependency (database, AI provider) is down
  'internal', // 500 — a bug; details are in the server log, not the response
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export const API_ERROR_STATUS: Record<ApiErrorCode, number> = {
  invalid_request: 400,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  payload_too_large: 413,
  rate_limited: 429,
  unavailable: 503,
  internal: 500,
};

export const ApiIssueSchema = z.object({
  path: z.string().describe('Where in the request the problem is, e.g. "events.3.type".'),
  message: z.string(),
});

export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.enum(API_ERROR_CODES),
    message: z.string(),
    issues: z.array(ApiIssueSchema).optional(),
    requestId: z.string().optional(),
  }),
});

export type ApiError = z.infer<typeof ApiErrorSchema>;

export function apiError(
  code: ApiErrorCode,
  message: string,
  extra?: { issues?: { path: string; message: string }[]; requestId?: string },
): ApiError {
  return { error: { code, message, ...extra } };
}

/** zod issues → the public `issues` list (no internal detail leaks). */
export function issuesFrom(error: z.ZodError): { path: string; message: string }[] {
  return error.issues.slice(0, 20).map((i) => ({
    path: i.path.map(String).join('.') || '(root)',
    message: i.message,
  }));
}
