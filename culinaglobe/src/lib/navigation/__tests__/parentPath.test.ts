import { describe, expect, it } from 'vitest';
import { parentPath, showsBackButton } from '../parentPath';

describe('Back button fallback', () => {
  it('goes up one level from a section page', () => {
    expect(parentPath('/recipes/jollof-rice')).toBe('/recipes');
    expect(parentPath('/recipes/jollof-rice?resume=1')).toBe('/recipes');
  });

  it('goes home from everything else', () => {
    expect(parentPath('/recipes')).toBe('/');
    expect(parentPath('/cuisines/nigerian')).toBe('/');
    expect(parentPath('/privacy')).toBe('/');
    expect(parentPath('/search?q=rice')).toBe('/');
    expect(parentPath('/')).toBe('/');
  });

  it('is hidden on the home page only', () => {
    expect(showsBackButton('/')).toBe(false);
    expect(showsBackButton('/recipes')).toBe(true);
    expect(showsBackButton('/account')).toBe(true);
  });
});
