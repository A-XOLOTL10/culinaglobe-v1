import { describe, expect, it } from 'vitest';
import { isSlug, MAX_SLUG_LENGTH, parseSlug } from '../slug';

describe('slug validation', () => {
  it('accepts lowercase kebab-case', () => {
    for (const ok of ['jollof', 'smoky-party-jollof-rice', 'tom-kha-gai', 'a1', '00-flour']) {
      expect(isSlug(ok), ok).toBe(true);
    }
  });

  it('rejects anything an attacker might try to route through a slug', () => {
    for (const bad of [
      '',
      '../etc/passwd',
      'jollof/../../admin',
      'Jollof',
      'jollof rice',
      'jollof--rice',
      '-jollof',
      'jollof-',
      "jollof'; drop table recipes;--",
      'jollof%2F..',
      'jóllof', // unicode look-alike
      'jollof\u0000',
      '<script>',
    ]) {
      expect(isSlug(bad), JSON.stringify(bad)).toBe(false);
    }
  });

  it('rejects non-strings', () => {
    for (const bad of [undefined, null, 42, {}, ['jollof']]) expect(isSlug(bad)).toBe(false);
  });

  it('caps length so a huge slug never reaches a lookup', () => {
    expect(isSlug('a'.repeat(MAX_SLUG_LENGTH))).toBe(true);
    expect(isSlug('a'.repeat(MAX_SLUG_LENGTH + 1))).toBe(false);
  });

  it('returns a VALIDATION_FAILED Result instead of throwing', () => {
    const result = parseSlug('../x', 'recipe');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('VALIDATION_FAILED');
    expect(result.error.details).toEqual({ fieldErrors: { recipe: expect.any(Array) } });
  });
});
