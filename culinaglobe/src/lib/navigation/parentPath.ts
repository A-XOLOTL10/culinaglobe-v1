/**
 * Where the on-page Back button goes when there is no earlier page on this
 * site to return to (someone opened a shared link directly).
 *
 * Section pages go up to their list (a recipe → all recipes); everything
 * else goes home.
 */
const PARENTS: ReadonlyArray<[prefix: string, parent: string]> = [
  ['/recipes/', '/recipes'],
  ['/cuisines/', '/'],
];

export function parentPath(pathname: string): string {
  const path = pathname.split(/[?#]/, 1)[0] || '/';
  if (path === '/') return '/';
  for (const [prefix, parent] of PARENTS) {
    if (path.startsWith(prefix) && path.length > prefix.length) return parent;
  }
  return '/';
}

/** The home page has nowhere to go back to. */
export function showsBackButton(pathname: string): boolean {
  return pathname !== '/';
}
