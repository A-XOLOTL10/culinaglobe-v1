import { describe, expect, it } from 'vitest';
import { needsSignIn, safeNextPath } from '../redirect';

describe('safeNextPath (open-redirect guard)', () => {
  it('keeps same-site paths, with their query', () => {
    expect(safeNextPath('/recipes/jollof-rice')).toBe('/recipes/jollof-rice');
    expect(safeNextPath('/search?q=rice&category=breakfast')).toBe(
      '/search?q=rice&category=breakfast',
    );
  });

  it.each([
    ['https://evil.com'],
    ['//evil.com'],
    ['/\\evil.com'],
    ['javascript:alert(1)'],
    ['evil.com'],
    ['/recipes\n/evil'],
    ['/' + 'a'.repeat(400)],
    [''],
    [null],
    [undefined],
  ])('rejects %j', (input) => {
    expect(safeNextPath(input as string | null | undefined)).toBe('/');
  });

  it('never loops back into the sign-in flow', () => {
    expect(safeNextPath('/sign-in')).toBe('/');
    expect(safeNextPath('/sign-in?next=/x')).toBe('/');
    expect(safeNextPath('/auth/callback')).toBe('/');
    expect(safeNextPath('/signing-tips')).toBe('/signing-tips');
  });
});

describe('needsSignIn', () => {
  it('guards account pages only', () => {
    expect(needsSignIn('/account')).toBe(true);
    expect(needsSignIn('/account/settings')).toBe(true);
    expect(needsSignIn('/welcome')).toBe(true);
    expect(needsSignIn('/admin/videos')).toBe(true);
    expect(needsSignIn('/accounts-guide')).toBe(false);
    expect(needsSignIn('/administer')).toBe(false);
    expect(needsSignIn('/recipes')).toBe(false);
    expect(needsSignIn('/')).toBe(false);
  });
});
