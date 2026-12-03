import { describe, expect, it } from 'vitest';
import {
  consentFromCookieHeader,
  isUuid,
  parseConsent,
  readSessionCookie,
  sessionCookieValue,
} from '../consent';

describe('consent cookie', () => {
  it('reads the choice from a cookie header', () => {
    expect(consentFromCookieHeader('a=1; cg_consent=all; b=2')).toBe('all');
    expect(consentFromCookieHeader('cg_consent=essential')).toBe('essential');
  });

  it('treats anything else as "not answered" — nothing is tracked', () => {
    expect(consentFromCookieHeader('')).toBeNull();
    expect(consentFromCookieHeader('cg_consent=yes')).toBeNull();
    expect(consentFromCookieHeader('xcg_consent=all')).toBeNull();
    expect(parseConsent(undefined)).toBeNull();
  });
});

describe('session cookie', () => {
  const id = '3f2b8c1e-9d4a-4b6e-8f1a-2c3d4e5f6a7b';

  it('continues a session for the same owner', () => {
    expect(readSessionCookie(sessionCookieValue(id, 'anon'), 'anon')).toEqual({ id, isNew: false });
  });

  it('starts a new session when someone signs in or out', () => {
    const r = readSessionCookie(sessionCookieValue(id, 'anon'), 'user-123');
    expect(r.isNew).toBe(true);
    expect(r.id).not.toBe(id);
    expect(isUuid(r.id)).toBe(true);
  });

  it('ignores tampered values', () => {
    expect(readSessionCookie("x'; drop table--.anon", 'anon').isNew).toBe(true);
    expect(readSessionCookie(undefined, 'anon').isNew).toBe(true);
  });
});
