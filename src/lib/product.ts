import type { Product, Variant } from './qrew-storefront';

/** Helpers over the API's `Product`. All prices stay in minor units. */

/** A product with no variant, or none available, is sold out. */
export function isSoldOut(product: Product): boolean {
  return !product.variants.some((variant) => variant.available);
}

/** The cheapest variant, preferring ones that can be bought. `null` when there are no variants. */
export function lowestPriceVariant(product: Product): Variant | null {
  const pool = product.variants.some((v) => v.available)
    ? product.variants.filter((v) => v.available)
    : product.variants;
  let best: Variant | null = null;
  for (const variant of pool) if (!best || variant.priceMinor < best.priceMinor) best = variant;
  return best;
}

/** True when variants differ in price, so the card should say "From". */
export function hasPriceRange(product: Product): boolean {
  return new Set(product.variants.map((v) => v.priceMinor)).size > 1;
}

/** Distinct values of one option, in the order the variants list them. */
export function optionValues(product: Product, optionName: string): string[] {
  const values: string[] = [];
  for (const variant of product.variants) {
    const value = variant.options[optionName];
    if (value !== undefined && !values.includes(value)) values.push(value);
  }
  return values;
}

/** The options of the first available variant (or the first variant): what the page starts on. */
export function defaultSelection(product: Product): Record<string, string> {
  const start = product.variants.find((v) => v.available) ?? product.variants[0];
  return start ? { ...start.options } : {};
}

/** The variant whose options equal the selection. A product without options has one variant. */
export function findVariant(product: Product, selection: Record<string, string>): Variant | null {
  if (product.optionNames.length === 0) return product.variants[0] ?? null;
  return (
    product.variants.find((variant) =>
      product.optionNames.every((name) => variant.options[name] === selection[name]),
    ) ?? null
  );
}

/** "Size: M, Colour: Red", or an empty string for a product without options. */
export function variantLabel(variant: Variant): string {
  return Object.entries(variant.options)
    .map(([name, value]) => `${name}: ${value}`)
    .join(', ');
}

/** Only http(s) image URLs are rendered: the API data comes from shop staff. */
export function safeImageUrl(url: string): string | null {
  try {
    const { protocol } = new URL(url);
    return protocol === 'https:' || protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

/** The image to show: the selected variant's own image, else the first image. */
export function imageFor(
  product: Product,
  variantId: string | null,
): Product['images'][number] | null {
  const own = variantId ? product.images.find((image) => image.variantId === variantId) : undefined;
  const chosen = own ?? product.images.find((image) => safeImageUrl(image.url) !== null);
  return chosen && safeImageUrl(chosen.url) ? chosen : null;
}

/** A text field from `fields`, or `null` when it is missing or not text. */
export function textField(product: Product, name: string): string | null {
  const value = product.fields[name];
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}
