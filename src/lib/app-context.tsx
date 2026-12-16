import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from 'react';
import type { Api } from './api';
import type { Cart, CartStore } from './cart-store';
import type { CatalogState, CatalogStore } from './catalog-store';
import type { Config } from './config';

export interface AppServices {
  config: Config;
  api: Api;
  cart: CartStore;
  catalog: CatalogStore;
}

export const AppContext = createContext<AppServices | null>(null);

export function useApp(): AppServices {
  const services = useContext(AppContext);
  if (!services) throw new Error('useApp must be used inside <AppContext>');
  return services;
}

/** The cart lines, re-rendering when the cart changes. */
export function useCartLines(): Cart {
  const { cart } = useApp();
  return useSyncExternalStore(cart.subscribe, cart.getSnapshot);
}

/** Shared catalogue state, loaded once per session and cached across route switches. */
export function useCatalog(): { state: CatalogState; retry: () => void } {
  const { catalog } = useApp();
  const state = useSyncExternalStore(catalog.subscribe, catalog.getSnapshot);

  useEffect(() => {
    void catalog.load();
  }, [catalog]);

  const retry = useCallback(() => {
    void catalog.retry();
  }, [catalog]);

  return { state, retry };
}
