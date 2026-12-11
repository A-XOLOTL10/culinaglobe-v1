/** Skeleton shown while a recipe grid page (recipes, search, a kitchen) loads. */
export function GridSkeleton() {
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 sm:py-10" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <div className="bg-surface-2 h-8 w-56 animate-pulse rounded-(--radius-sm)" />
      <div className="bg-surface mt-4 h-4 w-80 animate-pulse rounded-(--radius-xs)" />
      <ul className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <li
            key={i}
            className="border-line bg-surface overflow-hidden rounded-(--radius-lg) border"
          >
            <div className="bg-surface-2 aspect-[4/3] animate-pulse" />
            <div className="space-y-2.5 p-4">
              <div className="bg-surface-2 h-3 w-20 animate-pulse rounded-(--radius-xs)" />
              <div className="bg-surface-2 h-5 w-3/4 animate-pulse rounded-(--radius-xs)" />
              <div className="bg-surface-2 h-3 w-full animate-pulse rounded-(--radius-xs)" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
