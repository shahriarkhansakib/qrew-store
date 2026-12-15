// Copied verbatim from section 3 ("Client") of docs/storefront-integration.md in
// https://github.com/shahriarkhansakib/Qrew. Do not edit by hand: re-copy the whole section instead.
export interface Catalog {
  storeName: string;
  currency: string;
  categories: string[];
}

export interface Variant {
  id: string;
  options: Record<string, string>;
  priceMinor: number;
  currency: string;
  available: boolean;
}

export interface Product {
  id: string;
  name: string;
  /** Public fields, such as `category` and `description`. */
  fields: Record<string, string | number | boolean | string[]>;
  optionNames: string[];
  images: { url: string; alt: string | null; variantId: string | null }[];
  variants: Variant[];
}

export interface CheckoutInput {
  customer: { name: string; phone: string };
  address: string;
  district: string;
  note?: string;
  /** 1 to 50 lines, at most 20 of one variant. */
  lines: { variantId: string; quantity: number }[];
  turnstileToken: string;
}

export interface Order {
  orderNumber: number;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  totalMinor: number;
  currency: string;
}

export class StorefrontError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: { field?: string; message: string }[] = [],
  ) {
    super(message);
  }
}

export function createStorefront(baseUrl: string, key: string) {
  async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      credentials: 'omit',
      headers: { ...init.headers, 'X-Qrew-Storefront-Key': key },
    });
    const body = await response.json();
    if (!response.ok) {
      const { code, message, details } = body.error;
      throw new StorefrontError(response.status, code, message, details);
    }
    return body as T;
  }

  return {
    catalog: () => call<Catalog>('/catalog'),
    products: (query: { category?: string; q?: string; cursor?: string; limit?: number } = {}) => {
      const params = new URLSearchParams();
      for (const [name, value] of Object.entries(query)) {
        if (value !== undefined && value !== '') params.set(name, String(value));
      }
      return call<{ items: Product[]; nextCursor: string | null }>(`/catalog/products?${params}`);
    },
    product: (id: string) => call<Product>(`/catalog/products/${encodeURIComponent(id)}`),
    checkout: (input: CheckoutInput, idempotencyKey: string) =>
      call<Order>('/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify(input),
      }),
  };
}

export const formatPrice = (minor: number, currency: string) =>
  new Intl.NumberFormat('en-BD', { style: 'currency', currency }).format(minor / 100);
