import { lowestPriceVariant } from './product';
import type { Product } from './qrew-storefront';

export const DEMO_COUPON_CODE = 'DEMO10';
export const DEMO_DHAKA_FEE_MINOR = 6000;
export const DEMO_OUTSIDE_DHAKA_FEE_MINOR = 12000;

export type ProductSort = 'newest' | 'price_asc' | 'price_desc';
export type OnlinePaymentMethod = 'bkash' | 'nagad' | 'card';
export type HeaderPreviewKind = 'signin' | 'wishlist';

export interface DemoProductPromo {
  discountMinor: number;
  compareAtMinor: number;
  bestSeller: boolean;
}

export type DemoCouponResult =
  { ok: true; code: string; discountMinor: number } | { ok: false; message: string };

/**
 * Parses `VITE_DEMO_PREVIEW`. Enabled by default for client walkthroughs;
 * setting `VITE_DEMO_PREVIEW=false` hides every demo preview surface.
 */
export function parseDemoPreview(env: Record<string, unknown>): boolean {
  const raw = env.VITE_DEMO_PREVIEW;
  if (typeof raw === 'string' && raw.trim().toLowerCase() === 'false') return false;
  return true;
}

/** True unless `config.demoPreview` was explicitly turned off (`false`). */
export function isDemoPreviewEnabled(config: { demoPreview?: boolean }): boolean {
  return config.demoPreview !== false;
}

/**
 * Demo district delivery fee in minor units:
 * - `null` when `district` is blank
 * - `6000` (`৳60.00`) when `district.trim().toLowerCase() === 'dhaka'`
 * - `12000` (`৳120.00`) for every other non-empty district
 */
export function demoDeliveryFeeMinor(district: string): number | null {
  const normalized = district.trim().toLowerCase();
  if (normalized === '') return null;
  return normalized === 'dhaka' ? DEMO_DHAKA_FEE_MINOR : DEMO_OUTSIDE_DHAKA_FEE_MINOR;
}

/**
 * Evaluates a demo coupon code in integer minor units (no float arithmetic).
 * Accepts `DEMO10` (case-insensitive) for a 10% sample discount preview.
 */
export function applyDemoCoupon(rawCode: string, subtotalMinor: number): DemoCouponResult {
  const code = rawCode.trim().toUpperCase();
  if (code === '') {
    return { ok: false, message: 'Enter demo coupon code DEMO10 to preview a discount.' };
  }
  if (code !== DEMO_COUPON_CODE) {
    return {
      ok: false,
      message: 'Unknown code. Try DEMO10 for the 10% demo preview (no backend coupon API yet).',
    };
  }
  const safeSubtotal = Number.isInteger(subtotalMinor) && subtotalMinor > 0 ? subtotalMinor : 0;
  const discountMinor = Math.floor((safeSubtotal * 10) / 100);
  return { ok: true, code: DEMO_COUPON_CODE, discountMinor };
}

/**
 * Sorts currently loaded products in memory without mutating `items`.
 * - `'newest'` returns a shallow copy in the API's default order.
 * - `'price_asc'` / `'price_desc'` order by `lowestPriceVariant(item)?.priceMinor`,
 *   always placing products with `null` price last in both directions and preserving
 *   original index order on ties.
 */
export function sortLoadedProducts(items: readonly Product[], sort: ProductSort): Product[] {
  if (sort === 'newest') return [...items];

  return items
    .map((item, index) => ({
      item,
      index,
      priceMinor: lowestPriceVariant(item)?.priceMinor ?? null,
    }))
    .sort((a, b) => {
      if (a.priceMinor === null && b.priceMinor === null) return a.index - b.index;
      if (a.priceMinor === null) return 1;
      if (b.priceMinor === null) return -1;
      if (a.priceMinor !== b.priceMinor) {
        return sort === 'price_asc' ? a.priceMinor - b.priceMinor : b.priceMinor - a.priceMinor;
      }
      return a.index - b.index;
    })
    .map((entry) => entry.item);
}

/**
 * Deterministic sample promotional badge data for demo-preview product cards.
 * Uses integer minor-unit math only and never alters real cart or checkout prices.
 */
export function demoProductPromo(productId: string, priceMinor: number): DemoProductPromo | null {
  if (!Number.isInteger(priceMinor) || priceMinor <= 0) return null;
  let hash = 0;
  for (let i = 0; i < productId.length; i++) {
    hash = (hash * 31 + productId.charCodeAt(i)) | 0;
  }
  const bucket = Math.abs(hash) % 3;
  const percent = bucket === 2 ? 5 : 10;
  const discountMinor = Math.floor((priceMinor * percent) / 100);
  if (discountMinor <= 0) return null;
  return {
    discountMinor,
    compareAtMinor: priceMinor + discountMinor,
    bestSeller: bucket !== 1,
  };
}
