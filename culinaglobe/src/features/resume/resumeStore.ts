import { createStore, get, set, del, type UseStore } from 'idb-keyval';
import {
  decodeState,
  dismiss as dismissIn,
  encodeState,
  forget as forgetIn,
  upsertPoint,
  type ResumeState,
} from '@/lib/resume/resume';

/**
 * Resume points on this device: one gzip-compressed record in IndexedDB.
 * Device-only by design — where someone stopped reading is nobody else's
 * business, and it works signed out and offline.
 *
 * Writes are serialised through one promise chain so two quick updates
 * (scroll + video time) can never overwrite each other.
 */

const KEY = 'state';
let store: UseStore | null = null;
let chain: Promise<unknown> = Promise.resolve();

function db(): UseStore | null {
  if (typeof indexedDB === 'undefined') return null;
  store ??= createStore('culinaglobe-resume', 'resume');
  return store;
}

export async function loadResume(): Promise<ResumeState> {
  const s = db();
  if (!s) return decodeState(null);
  try {
    return await decodeState(await get(KEY, s));
  } catch {
    return decodeState(null);
  }
}

function update(fn: (state: ResumeState) => ResumeState): Promise<void> {
  const s = db();
  if (!s) return Promise.resolve();
  const next = chain.then(async () => {
    const state = fn(await loadResume());
    await set(KEY, await encodeState(state), s);
  });
  chain = next.catch(() => undefined); // a failed write must not block later ones
  return next.catch(() => undefined);
}

export function saveResumePoint(point: Parameters<typeof upsertPoint>[1]): Promise<void> {
  return update((state) => upsertPoint(state, point));
}

export function dismissResume(slug: string): Promise<void> {
  return update((state) => dismissIn(state, slug, Date.now()));
}

export function forgetResume(slug: string): Promise<void> {
  return update((state) => forgetIn(state, slug));
}

export async function clearResume(): Promise<void> {
  const s = db();
  if (s) await del(KEY, s);
}
