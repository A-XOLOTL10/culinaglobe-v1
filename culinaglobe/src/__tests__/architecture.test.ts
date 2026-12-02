import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The dependency tree, enforced. Imports may only point DOWN this list:
 *
 *   app/         routes — may use anything below
 *   features/    vertical slices (catalog, kitchen, shell)
 *   components/  ui/ primitives and patterns/
 *   content/     seed data
 *   config/      flags and site constants
 *   lib/         pure domain logic — no React, no Next, no UI
 *
 * A violation is a failing test, not a code-review comment, so the tree stays
 * traceable as the app grows: anything in lib/ can be read, tested and reused
 * (by a future mobile app or a per-cuisine app) without dragging UI along.
 */

const SRC = join(__dirname, '..');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return name === '__tests__' ? [] : walk(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

const IMPORT =
  /(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;

function importsOf(file: string): string[] {
  const source = readFileSync(file, 'utf8');
  return [...source.matchAll(IMPORT)].map((m) => (m[1] ?? m[2])!);
}

interface Rule {
  layer: string;
  forbidden: RegExp;
  why: string;
  /** Files allowed to break the rule, each with a reason. Keep this list short. */
  except?: Record<string, string>;
}

const RULES: Rule[] = [
  {
    layer: 'lib',
    forbidden: /^(@\/(app|features|components|content|config)\/|react($|\/)|react-dom|next($|\/))/,
    why: 'lib/ is pure domain logic: no UI, no framework, no seed data',
    except: {
      // The V1 storage adapter: its whole job is turning seed files into domain
      // objects. The V2 Supabase adapter replaces it and imports no content.
      'lib/data/local/dataset.ts': 'seed-data adapter',
    },
  },
  {
    layer: 'config',
    forbidden: /^@\/(app|features|components|content)\//,
    why: 'config/ is read by everything, so it may depend on nothing above it',
  },
  {
    layer: 'content',
    forbidden: /^@\/(app|features|components|config)\/|^react|^next/,
    why: 'content/ is data; it may only import types from lib/',
  },
  {
    layer: 'components',
    forbidden: /^@\/(app|features)\//,
    why: 'components/ are reusable; they must not know about features or routes',
  },
  {
    layer: 'features',
    forbidden: /^@\/app\//,
    why: 'features/ must not import routes',
  },
];

describe('architecture: imports only point down the tree', () => {
  for (const rule of RULES) {
    it(`${rule.layer}/ — ${rule.why}`, () => {
      const violations: string[] = [];
      for (const file of walk(join(SRC, rule.layer))) {
        const rel = relative(SRC, file).split(sep).join('/');
        if (rule.except?.[rel]) continue;
        for (const spec of importsOf(file)) {
          if (rule.forbidden.test(spec)) violations.push(`${rel} → ${spec}`);
        }
      }
      expect(violations).toEqual([]);
    });
  }

  it('only guestStore touches localStorage', () => {
    // Code, not comments: strip /* */ and // comments before looking.
    const code = (f: string) =>
      readFileSync(f, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:])\/\/.*$/gm, '$1');
    const offenders = walk(SRC)
      .filter((f) => /\blocalStorage\b/.test(code(f)))
      .map((f) => relative(SRC, f).split(sep).join('/'));
    expect(offenders).toEqual(['lib/data/guest/guestStore.ts']);
  });

  it('only the local repositories module reads the seed dataset', () => {
    const offenders = walk(SRC)
      .filter((f) => importsOf(f).some((s) => /data\/local\/dataset$|\.\/dataset$/.test(s)))
      .map((f) => relative(SRC, f).split(sep).join('/'))
      .filter((f) => f !== 'lib/data/local/repositories.ts');
    expect(offenders).toEqual([]);
  });
});
