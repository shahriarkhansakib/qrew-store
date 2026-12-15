import type { Api } from './api';
import type { Cart } from './cart-store';
import { formatPrice, StorefrontError } from './qrew-storefront';

/** What re-fetching a cart line's product found. */
export type LineStatus =
  | { kind: 'ok' }
  | { kind: 'priceChanged'; fromMinor: number; toMinor: number }
  /** The product or the variant is no longer sold. */
  | { kind: 'gone' }
  /** The variant still exists but cannot be bought now. */
  | { kind: 'unavailable' }
  /** The product could not be fetched, so the saved data is unverified. */
  | { kind: 'unchecked' };

/** Statuses by variant id. */
export type LineStatuses = Record<string, LineStatus>;

/** A line the shopper must remove before ordering. */
export const isBlocking = (status: LineStatus | undefined): boolean =>
  status?.kind === 'gone' || status?.kind === 'unavailable';

/**
 * Re-fetches each distinct product once and compares it with the cart lines. Never throws: a failed
 * fetch marks that product's lines `unchecked` and leaves the rest checked.
 */
export async function checkLines(cart: Cart, api: Pick<Api, 'product'>): Promise<LineStatuses> {
  const productIds = [...new Set(cart.map((line) => line.productId))];
  const found = new Map<string, Awaited<ReturnType<Api['product']>> | 'gone' | 'failed'>();
  await Promise.all(
    productIds.map(async (id) => {
      try {
        found.set(id, await api.product(id));
      } catch (error) {
        found.set(id, error instanceof StorefrontError && error.status === 404 ? 'gone' : 'failed');
      }
    }),
  );

  const statuses: LineStatuses = {};
  for (const line of cart) {
    const product = found.get(line.productId);
    if (product === 'gone') statuses[line.variantId] = { kind: 'gone' };
    else if (!product || product === 'failed') statuses[line.variantId] = { kind: 'unchecked' };
    else {
      const variant = product.variants.find((candidate) => candidate.id === line.variantId);
      if (!variant) statuses[line.variantId] = { kind: 'gone' };
      else if (!variant.available) statuses[line.variantId] = { kind: 'unavailable' };
      else if (variant.priceMinor !== line.priceMinor) {
        statuses[line.variantId] = {
          kind: 'priceChanged',
          fromMinor: line.priceMinor,
          toMinor: variant.priceMinor,
        };
      } else statuses[line.variantId] = { kind: 'ok' };
    }
  }
  return statuses;
}

/** The new unit prices to save: only for lines whose price changed. */
export function pricesToSave(statuses: LineStatuses): Record<string, number> {
  const prices: Record<string, number> = {};
  for (const [variantId, status] of Object.entries(statuses)) {
    if (status.kind === 'priceChanged') prices[variantId] = status.toMinor;
  }
  return prices;
}

/** Shopper-facing text for a line, or `null` when there is nothing to say. */
export function describeStatus(status: LineStatus | undefined, currency: string): string | null {
  switch (status?.kind) {
    case 'priceChanged':
      return `Price changed from ${formatPrice(status.fromMinor, currency)} to ${formatPrice(status.toMinor, currency)}.`;
    case 'gone':
      return 'No longer sold. Remove it to continue.';
    case 'unavailable':
      return 'Sold out. Remove it to continue.';
    case 'unchecked':
      return 'We could not check this item just now.';
    default:
      return null;
  }
}
