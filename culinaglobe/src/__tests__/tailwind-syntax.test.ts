import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Tailwind v4 changed how a CSS variable goes into a class name:
 *
 *   v3 (WRONG here):  <utility>-[--var]  →  property: --var;        (invalid, ignored)
 *   v4 (correct):     <utility>-(--var)  →  property: var(--var);
 *
 * (Written with placeholders: Tailwind scans this file too, so spelling out a
 * real class here would generate the broken CSS rule.)
 *
 * The v3 form still compiles without any warning, which is how the sticky
 * header lost its z-index and scrolled content slid over the navbar, and how
 * every rounded corner and per-cuisine colour silently disappeared. This test
 * makes that mistake impossible to ship again.
 */

const SRC = join(__dirname, '..');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return name === '__tests__' ? [] : walk(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

describe('Tailwind v4 class syntax', () => {
  it('never uses the v3 `-[--var]` shorthand (write `-(--var)` instead)', () => {
    const offenders = walk(SRC).flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/[\w:-]+-\[--[\w-]+\][\w/]*/g)].map(
        (m) => `${relative(SRC, file)}: ${m[0]}`,
      ),
    );
    expect(offenders).toEqual([]);
  });
});
