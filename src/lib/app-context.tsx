import { createContext, useContext, useSyncExternalStore } from 'react';
import type { Api } from './api';
import type { Cart, CartStore } from './cart-store';
import type { Config } from './config';

export interface AppServices {
  config: Config;
  api: Api;
  cart: CartStore;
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
