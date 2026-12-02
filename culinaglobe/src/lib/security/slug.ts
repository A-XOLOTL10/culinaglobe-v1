import { appError, type AppError } from '@/lib/errors';
import { err, ok, type Result } from '@/lib/result';

/**
 * Slugs are the only identifiers that come in from the URL, so they are the
 * first thing an attacker controls. Every slug is checked against one strict
 * shape before it reaches a repository: lowercase letters, digits and single
 * hyphens, bounded length. Anything else — path traversal, SQL fragments,
 * unicode look-alikes, a 10 KB string — is rejected before any lookup happens.
 *
 * The same pattern is enforced on seed content by validate-content, so a slug
 * that passes here is exactly a slug that can exist.
 */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_SLUG_LENGTH = 96;

export function isSlug(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_SLUG_LENGTH && SLUG_PATTERN.test(value);
}

export function parseSlug(value: unknown, field = 'slug'): Result<string, AppError> {
  if (isSlug(value)) return ok(value);
  return err(
    appError('VALIDATION_FAILED', 'That address is not valid.', {
      fieldErrors: { [field]: ['must be lowercase-kebab-case'] },
    }),
  );
}
