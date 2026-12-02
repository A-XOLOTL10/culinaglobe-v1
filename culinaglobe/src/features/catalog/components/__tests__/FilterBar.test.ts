import { describe, expect, it } from 'vitest';
import { buildHref } from '../FilterBar';
import { parseListSearchParams, parseQuery } from '../../lib/searchParams';

/** Turn an href back into what the page receives as `searchParams`. */
function read(href: string) {
  const params = new URL(href, 'http://localhost').searchParams;
  const search = Object.fromEntries(params.entries());
  return { q: parseQuery(search), state: parseListSearchParams(search).state };
}

describe('FilterBar links', () => {
  it('plain list pages get a normal query string', () => {
    expect(buildHref('/recipes', {}, { category: 'breakfast' })).toBe(
      '/recipes?category=breakfast',
    );
    expect(buildHref('/recipes', { category: 'breakfast' }, { category: undefined })).toBe(
      '/recipes',
    );
  });

  it('search keeps the query separate from the filter (regression: ?q=rice?category=…)', () => {
    const href = buildHref('/search?q=rice', {}, { category: 'breakfast' });
    expect(href).toBe('/search?q=rice&category=breakfast');
    expect(href.match(/\?/g)).toHaveLength(1);

    const page = read(href);
    expect(page.q).toBe('rice');
    expect(page.state).toEqual({ category: 'breakfast' });
  });

  it('combines filters and clears one without losing the search text', () => {
    const both = buildHref('/search?q=jollof%20rice', { category: 'breakfast' }, { maxTime: 30 });
    expect(read(both)).toEqual({ q: 'jollof rice', state: { category: 'breakfast', maxTime: 30 } });

    const cleared = buildHref(
      '/search?q=jollof%20rice',
      { category: 'breakfast', maxTime: 30 },
      {
        category: undefined,
      },
    );
    expect(read(cleared)).toEqual({ q: 'jollof rice', state: { maxTime: 30 } });
  });
});
