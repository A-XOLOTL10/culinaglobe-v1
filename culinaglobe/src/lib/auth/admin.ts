/**
 * Who may open the staff pages (/admin/…).
 *
 * The list comes from the ADMIN_EMAILS environment variable (server only),
 * e.g. "you@example.com, partner@example.com". Empty or missing = nobody,
 * so a fresh deployment never has an open admin page.
 *
 * The email must also be confirmed by Supabase (email code, Google or
 * Apple all confirm it); the caller checks that with the secret key.
 */

const EMAIL = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;

export function parseAdminEmails(raw: string | undefined): ReadonlySet<string> {
  return new Set(
    (raw ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter((e) => EMAIL.test(e)),
  );
}

export function isAdminEmail(
  email: string | null | undefined,
  admins: ReadonlySet<string>,
): boolean {
  if (!email) return false;
  return admins.has(email.trim().toLowerCase());
}
