'use client';

/**
 * The ONLY module in the codebase permitted to touch localStorage (ADR-012).
 *
 * Every read and write is wrapped: private browsing, disabled storage and a
 * full quota all throw, and none of those should break the page. On failure we
 * fall back to an in-memory store for the session and set `degraded`.
 *
 * The `.v1` in the key is schema versioning for client storage — when the shape
 * changes we bump it and old data is ignored rather than mis-parsed.
 */

const STORAGE_KEY = 'culinaglobe.guest.v1';

export interface GuestShoppingItem {
  id: string;
  ingredientSlug?: string;
  displayName: string;
  quantity?: number;
  unit?: string;
  qualitativeText?: string;
  isChecked: boolean;
  aisle: string;
  sources: { recipeSlug: string; recipeTitle: string; servings: number; contributed?: number }[];
}

export interface GuestState {
  version: 1;
  savedRecipeSlugs: string[];
  shoppingItems: GuestShoppingItem[];
  /** Generated once and kept. It is what makes the V2 account merge idempotent. */
  mergeToken: string;
  updatedAt: string;
}

function emptyState(): GuestState {
  return {
    version: 1,
    savedRecipeSlugs: [],
    shoppingItems: [],
    mergeToken:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `t-${Date.now()}`,
    updatedAt: new Date().toISOString(),
  };
}

let memory: GuestState | undefined;
let degraded = false;

function isGuestState(value: unknown): value is GuestState {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<GuestState>;
  return (
    v.version === 1 &&
    Array.isArray(v.savedRecipeSlugs) &&
    Array.isArray(v.shoppingItems) &&
    typeof v.mergeToken === 'string'
  );
}

export function isDegraded(): boolean {
  return degraded;
}

/**
 * What the server renders, and what the client renders on its very first pass.
 * It is a stable frozen reference, which is what lets a component ask
 * `snapshot === SERVER_SNAPSHOT` and know it has not hydrated yet — no
 * `useEffect` + `setState` dance, and no hydration mismatch.
 */
export const SERVER_SNAPSHOT: GuestState = Object.freeze({
  version: 1,
  savedRecipeSlugs: Object.freeze([]) as unknown as string[],
  shoppingItems: Object.freeze([]) as unknown as GuestShoppingItem[],
  mergeToken: '',
  updatedAt: '',
});

export function getServerSnapshot(): GuestState {
  return SERVER_SNAPSHOT;
}

/** Must return a cached reference — `read()` memoises, so this is safe. */
export function getSnapshot(): GuestState {
  return read();
}

export function read(): GuestState {
  if (memory) return memory;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      // Corrupt or unknown-version data is discarded, never coerced.
      if (isGuestState(parsed)) {
        memory = parsed;
        return parsed;
      }
    }
  } catch {
    degraded = true;
  }
  memory = emptyState();
  return memory;
}

export function write(mutate: (state: GuestState) => GuestState): GuestState {
  const next = { ...mutate(read()), updatedAt: new Date().toISOString() };
  memory = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    degraded = true;
  }
  notify();
  return next;
}

type Listener = () => void;
const listeners = new Set<Listener>();

function notify(): void {
  for (const listener of listeners) listener();
}

/** The `subscribe` half of the `useSyncExternalStore` contract. */
export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    memory = undefined; // another tab changed it; re-read on next snapshot
    notify();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}
