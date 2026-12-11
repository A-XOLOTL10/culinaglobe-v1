import { describe, expect, it } from 'vitest';
import { clientIp, createRateLimiter } from '../rateLimit';
import { isAdminEmail, parseAdminEmails } from '@/lib/auth/admin';

describe('rate limiter', () => {
  it('allows up to the limit in a window, then refuses', () => {
    const rl = createRateLimiter({ limit: 3, windowMs: 1000 });
    expect([1, 2, 3, 4].map(() => rl.hit('ip', 0))).toEqual([true, true, true, false]);
  });

  it('starts afresh in the next window', () => {
    const rl = createRateLimiter({ limit: 1, windowMs: 1000 });
    expect(rl.hit('ip', 0)).toBe(true);
    expect(rl.hit('ip', 500)).toBe(false);
    expect(rl.hit('ip', 1000)).toBe(true);
  });

  it('counts each key separately', () => {
    const rl = createRateLimiter({ limit: 1, windowMs: 1000 });
    expect(rl.hit('a', 0)).toBe(true);
    expect(rl.hit('b', 0)).toBe(true);
    expect(rl.hit('a', 1)).toBe(false);
  });

  it('cannot be made to use unlimited memory with made-up keys', () => {
    const rl = createRateLimiter({ limit: 5, windowMs: 1000, maxKeys: 2 });
    expect(rl.hit('a', 0)).toBe(true);
    expect(rl.hit('b', 0)).toBe(true);
    expect(rl.hit('c', 0)).toBe(false); // full, nothing expired
    expect(rl.hit('c', 1000)).toBe(true); // old windows expired and were dropped
  });
});

describe('client IP', () => {
  const h = (map: Record<string, string>) => ({ get: (k: string) => map[k] ?? null });
  it('takes the first forwarded address', () => {
    expect(clientIp(h({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }))).toBe('203.0.113.7');
    expect(clientIp(h({ 'x-real-ip': '2001:db8::1' }))).toBe('2001:db8::1');
  });
  it('ignores junk', () => {
    expect(clientIp(h({ 'x-forwarded-for': '<script>' }))).toBe('unknown');
    expect(clientIp(h({}))).toBe('unknown');
  });
});

describe('admin emails', () => {
  it('reads a comma-separated list, case-insensitively', () => {
    const admins = parseAdminEmails(' Chef@Example.com, partner@example.com ,, not-an-email ');
    expect([...admins]).toEqual(['chef@example.com', 'partner@example.com']);
    expect(isAdminEmail('CHEF@example.com', admins)).toBe(true);
    expect(isAdminEmail('someone@example.com', admins)).toBe(false);
  });
  it('means nobody when unset', () => {
    expect(isAdminEmail('chef@example.com', parseAdminEmails(undefined))).toBe(false);
    expect(isAdminEmail(null, parseAdminEmails('chef@example.com'))).toBe(false);
  });
});
