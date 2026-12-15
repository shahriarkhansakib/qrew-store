// Copied verbatim from section 3 ("Client") of docs/storefront-integration.md in
// https://github.com/shahriarkhansakib/Qrew (commit 10b57c51b29324c4191508f7e817618756a81cfc).
// Do not edit by hand: re-copy the whole section instead.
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
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'StorefrontError';
  }
}

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const trimmed = header.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const ms = Date.parse(trimmed);
  if (!Number.isNaN(ms)) {
    return Math.max(0, Math.ceil((ms - Date.now()) / 1000));
  }
  return undefined;
}

export function createStorefront(baseUrl: string, key: string) {
  async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      credentials: 'omit',
      headers: { ...init.headers, 'X-Qrew-Storefront-Key': key },
    });
    const text = await response.text();
    let body: unknown;
    if (text.length > 0) {
      try {
        body = JSON.parse(text);
      } catch {
        // Non-JSON body (for example an HTML proxy error page)
      }
    }
    if (!response.ok) {
      const retryAfterSeconds = parseRetryAfter(response.headers.get('Retry-After'));
      const apiError =
        typeof body === 'object' && body !== null && 'error' in body
          ? (body as { error: unknown }).error
          : undefined;
      if (
        typeof apiError === 'object' &&
        apiError !== null &&
        typeof (apiError as { code?: unknown }).code === 'string' &&
        typeof (apiError as { message?: unknown }).message === 'string'
      ) {
        const { code, message, details } = apiError as {
          code: string;
          message: string;
          details?: unknown;
        };
        throw new StorefrontError(
          response.status,
          code,
          message,
          Array.isArray(details) ? details : [],
          retryAfterSeconds,
        );
      }
      throw new StorefrontError(
        response.status,
        'UNEXPECTED_RESPONSE',
        response.statusText || `Request failed with status ${response.status}`,
        [],
        retryAfterSeconds,
      );
    }
    if (body === undefined) {
      throw new StorefrontError(
        response.status,
        'UNEXPECTED_RESPONSE',
        'Invalid JSON response from server',
      );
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
