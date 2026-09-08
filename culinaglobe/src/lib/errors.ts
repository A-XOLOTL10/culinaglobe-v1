/**
 * The error taxonomy (Spec Part E1.3, ADR-014).
 *
 * NOT_FOUND deliberately covers "exists but you may not see it" — distinguishing the
 * two would leak the existence of private resources.
 */

export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'UPSTREAM_FAILED'
  | 'UPSTREAM_TIMEOUT'
  | 'INTERNAL';

export interface AppError {
  readonly code: ErrorCode;
  /** Safe to show a user. Never contains internal detail. */
  readonly message: string;
  readonly details?: Record<string, unknown>;
  readonly cause?: unknown;
}

export const ERROR_STATUS: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  UPSTREAM_FAILED: 502,
  UPSTREAM_TIMEOUT: 504,
  INTERNAL: 500,
};

export function appError(
  code: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
  cause?: unknown,
): AppError {
  return {
    code,
    message,
    ...(details ? { details } : {}),
    ...(cause !== undefined ? { cause } : {}),
  };
}

export function notFound(entity: string, id: string): AppError {
  return appError('NOT_FOUND', `We couldn't find that ${entity}.`, { entity, id });
}

export function validationFailed(fieldErrors: Record<string, string[]>): AppError {
  return appError('VALIDATION_FAILED', 'Some of that information is not valid.', { fieldErrors });
}

export function internal(message: string, cause?: unknown): AppError {
  return appError('INTERNAL', message, undefined, cause);
}

/** Strips everything a client must not see. INTERNAL never carries details. */
export function toClientError(e: AppError): {
  code: ErrorCode;
  message: string;
  details?: Record<string, unknown>;
} {
  if (e.code === 'INTERNAL') {
    return { code: e.code, message: 'Something went wrong on our side.' };
  }
  return { code: e.code, message: e.message, ...(e.details ? { details: e.details } : {}) };
}
