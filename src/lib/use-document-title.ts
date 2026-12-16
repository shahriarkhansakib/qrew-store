import { useEffect } from 'react';
import { useCatalog } from './app-context';

export const STORE_TITLE_FALLBACK = 'Shop';

/** Resolves the public store name, falling back to neutral `"Shop"` while loading or on error. */
export function resolveStoreTitle(storeName: string | undefined): string {
  const trimmed = storeName?.trim();
  return trimmed ? trimmed : STORE_TITLE_FALLBACK;
}

/** Keeps `document.title` synced to `<page> — <storeName>` (or `<storeName>` when omitted). */
export function useDocumentTitle(page?: string): void {
  const catalog = useCatalog();
  const brand = resolveStoreTitle(
    catalog.state.status === 'ready' ? catalog.state.data.storeName : undefined,
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = page ? `${page} — ${brand}` : brand;
  }, [brand, page]);
}
