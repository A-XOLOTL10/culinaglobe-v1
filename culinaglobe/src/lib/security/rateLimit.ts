/**
 * A small fixed-window rate limiter, kept in memory.
 *
 * Honest about its limits: on Vercel each server instance has its own
 * memory, so this slows a script hammering one instance rather than being a
 * global guarantee. The global limits live in Supabase (Auth → Rate Limits)
 * and in Vercel's firewall; this is the extra layer in front of them.
 */

export interface RateLimiter {
  /** Counts one request for `key`. True if it is allowed, false if over the limit. */
  hit(key: string, now?: number): boolean;
}

export function createRateLimiter(opts: {
  limit: number;
  windowMs: number;
  /** Stop remembering keys beyond this, so a flood of fake keys cannot use up memory. */
  maxKeys?: number;
}): RateLimiter {
  const maxKeys = opts.maxKeys ?? 10_000;
  const windows = new Map<string, { start: number; count: number }>();

  return {
    hit(key, now = Date.now()) {
      const current = windows.get(key);
      if (!current || now - current.start >= opts.windowMs) {
        if (!current && windows.size >= maxKeys) {
          // Drop expired windows first; if still full, refuse new keys.
          for (const [k, w] of windows) if (now - w.start >= opts.windowMs) windows.delete(k);
          if (windows.size >= maxKeys) return false;
        }
        windows.set(key, { start: now, count: 1 });
        return true;
      }
      current.count += 1;
      return current.count <= opts.limit;
    },
  };
}

/**
 * The visitor's IP address, as reported by the hosting platform. On Vercel
 * the first x-forwarded-for entry is set by Vercel itself. Used only as a
 * rate-limit key — never stored.
 */
export function clientIp(headers: { get(name: string): string | null }): string {
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const ip = forwarded || headers.get('x-real-ip')?.trim() || '';
  return /^[0-9a-fA-F:.]{2,45}$/.test(ip) ? ip : 'unknown';
}
