import { describe, expect, it, vi } from 'vitest';
import { ConnectionError } from '../api';
import { createCatalogStore } from '../catalog-store';
import { StorefrontError } from '../qrew-storefront';

const demoCatalog = { storeName: 'Demo Shop', currency: 'BDT', categories: ['Shirts', 'Caps'] };

describe('createCatalogStore', () => {
  describe('happy paths', () => {
    it('loads the catalog once and caches it for later load calls', async () => {
      const catalog = vi.fn().mockResolvedValue(demoCatalog);
      const store = createCatalogStore({ catalog });
      const listener = vi.fn();
      const unsubscribe = store.subscribe(listener);

      expect(store.getSnapshot()).toEqual({ status: 'loading' });
      await store.load();
      await store.load();

      expect(catalog).toHaveBeenCalledTimes(1);
      expect(store.getSnapshot()).toEqual({ status: 'ready', data: demoCatalog });
      expect(listener).toHaveBeenCalledTimes(1);
      unsubscribe();
    });
  });

  describe('edge cases', () => {
    it('deduplicates concurrent load calls while a request is in flight', async () => {
      let resolve!: (value: typeof demoCatalog) => void;
      const catalog = vi.fn(
        () =>
          new Promise<typeof demoCatalog>((r) => {
            resolve = r;
          }),
      );
      const store = createCatalogStore({ catalog });

      const first = store.load();
      const second = store.load();
      expect(catalog).toHaveBeenCalledTimes(1);

      resolve(demoCatalog);
      await Promise.all([first, second]);
      expect(store.getSnapshot()).toEqual({ status: 'ready', data: demoCatalog });
    });

    it('stops notifying after unsubscribe', async () => {
      const catalog = vi.fn().mockResolvedValue(demoCatalog);
      const store = createCatalogStore({ catalog });
      const listener = vi.fn();
      const unsubscribe = store.subscribe(listener);
      unsubscribe();

      await store.load();
      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('error cases', () => {
    it('keeps the error state across load calls and recovers on retry', async () => {
      const rateLimit = new StorefrontError(429, 'RATE_LIMITED', 'Slow down', [], 30);
      const catalog = vi
        .fn()
        .mockRejectedValueOnce(rateLimit)
        .mockRejectedValueOnce(new ConnectionError())
        .mockResolvedValueOnce(demoCatalog);
      const store = createCatalogStore({ catalog });

      await store.load();
      expect(store.getSnapshot()).toEqual({ status: 'error', error: rateLimit });

      // Subsequent passive loads do not hammer a rate-limited endpoint.
      await store.load();
      expect(catalog).toHaveBeenCalledTimes(1);

      await store.retry();
      expect(catalog).toHaveBeenCalledTimes(2);
      expect(store.getSnapshot().status).toBe('error');

      await store.retry();
      expect(catalog).toHaveBeenCalledTimes(3);
      expect(store.getSnapshot()).toEqual({ status: 'ready', data: demoCatalog });
    });
  });
});
