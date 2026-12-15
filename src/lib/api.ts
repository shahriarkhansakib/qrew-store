import type { Config } from './config';
import { createStorefront, StorefrontError } from './qrew-storefront';

/** The request never produced a usable API answer: offline, blocked, or a non-JSON body. */
export class ConnectionError extends Error {
  constructor(options?: { cause: unknown }) {
    super('Could not reach the shop', options);
  }
}

/**
 * The verbatim client throws whatever `fetch` and `JSON.parse` throw. Callers should only ever see
 * a `StorefrontError` (the API answered with an error) or a `ConnectionError`.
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
