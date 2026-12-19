import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import type { BreadcrumbItem } from './Breadcrumbs';

interface Layer2ContextValue {
  breadcrumbs: readonly BreadcrumbItem[] | null;
  setBreadcrumbs: (items: readonly BreadcrumbItem[] | null) => void;
}

const Layer2Context = createContext<Layer2ContextValue | null>(null);

export function Layer2Provider({ children }: { children: ReactNode }) {
  const [breadcrumbs, setBreadcrumbs] = useState<readonly BreadcrumbItem[] | null>(null);
  return <Layer2Context value={{ breadcrumbs, setBreadcrumbs }}>{children}</Layer2Context>;
}

/** Reads dynamic Layer 2 breadcrumbs published by the active page (for example, `/products/:id`). */
export function useLayer2Breadcrumbs(): readonly BreadcrumbItem[] | null {
  return useContext(Layer2Context)?.breadcrumbs ?? null;
}

/**
 * Publishes page-specific breadcrumb items to Layer 2 while the caller is mounted,
 * clearing them automatically on unmount so stale trails never linger across routes.
 */
export function useSetLayer2Breadcrumbs(items: readonly BreadcrumbItem[] | null): void {
  const ctx = useContext(Layer2Context);
  const setBreadcrumbs = ctx?.setBreadcrumbs;

  useEffect(() => {
    if (!setBreadcrumbs) return;
    setBreadcrumbs(items);
    return () => setBreadcrumbs(null);
  }, [setBreadcrumbs, items]);
}
