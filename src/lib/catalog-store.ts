import type { Api } from './api';
import type { Catalog } from './qrew-storefront';
import type { AsyncState } from './use-async';

export type CatalogState = AsyncState<Catalog>;

/**
 * Shared `GET /catalog` cache shaped for `useSyncExternalStore`.
 * Deduplicates concurrent `load()` calls and caches a settled result so navigating across
 * routes does not re-fetch `GET /catalog` unless `retry()` is called.
 */
export function createCatalogStore(api: Pick<Api, 'catalog'>) {
  let state: CatalogState = { status: 'loading' };
  let inflight: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  function emit(next: CatalogState) {
    state = next;
    for (const listener of listeners) listener();
  }

  function fetchCatalog(): Promise<void> {
    if (inflight) return inflight;
    if (state.status !== 'loading') emit({ status: 'loading' });
    inflight = api
      .catalog()
      .then(
        (data) => {
          emit({ status: 'ready', data });
        },
        (error: unknown) => {
          emit({ status: 'error', error });
        },
      )
      .finally(() => {
        inflight = null;
      });
    return inflight;
  }

  return {
    getSnapshot: (): CatalogState => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** Loads once per session; skips if already ready or failed until `retry()` is called. */
    load(): Promise<void> {
      if (state.status === 'ready' || state.status === 'error') {
        return Promise.resolve();
      }
      return fetchCatalog();
    },
    /** Re-fetches `GET /catalog`, deduplicating any concurrent attempt. */
    retry(): Promise<void> {
      return fetchCatalog();
    },
  };
}

export type CatalogStore = ReturnType<typeof createCatalogStore>;
