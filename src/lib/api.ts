import type { Config } from './config';
import { createStorefront, StorefrontError } from './qrew-storefront';

/** The request failed before producing an HTTP response (offline, blocked, or aborted). */
export class ConnectionError extends Error {
  constructor(options?: { cause: unknown }) {
    super('Could not reach the shop', options);
  }
}

/**
 * Turns rejected `fetch` or stream-read failures into `ConnectionError` so callers only ever see
 * a `StorefrontError` (including `UNEXPECTED_RESPONSE`) or a `ConnectionError`.
 */
async function guard<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof StorefrontError) throw error;
    throw new ConnectionError({ cause: error });
  }
}

export function createApi(config: Pick<Config, 'apiUrl' | 'storefrontKey'>) {
  const client = createStorefront(config.apiUrl, config.storefrontKey);
  return {
    catalog: () => guard(() => client.catalog()),
    products: (...args: Parameters<typeof client.products>) =>
      guard(() => client.products(...args)),
    product: (id: string) => guard(() => client.product(id)),
    checkout: (...args: Parameters<typeof client.checkout>) =>
      guard(() => client.checkout(...args)),
  };
}

export type Api = ReturnType<typeof createApi>;
