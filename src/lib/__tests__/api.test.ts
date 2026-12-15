import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConnectionError, createApi } from '../api';
import { StorefrontError } from '../qrew-storefront';

const config = { apiUrl: 'https://api.example.test/v1', storefrontKey: 'pk_live_demo' };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function mockFetch(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const fetchMock = vi.fn((url: string, init: RequestInit) => Promise.resolve(handler(url, init)));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

const order = {
  customer: { name: 'Test Shopper', phone: '01712345678' },
  address: '1 Demo Road',
  district: 'Dhaka',
  lines: [{ variantId: 'v1', quantity: 2 }],
  turnstileToken: 'token',
};

describe('createApi', () => {
  describe('happy paths', () => {
    it('sends the storefront key and omits credentials', async () => {
      const fetchMock = mockFetch(() =>
        json({ storeName: 'Demo', currency: 'BDT', categories: [] }),
      );
      await createApi(config).catalog();
      const [url, init] = fetchMock.mock.calls[0] ?? [];
      expect(url).toBe('https://api.example.test/v1/catalog');
      expect(init?.credentials).toBe('omit');
      expect(init?.headers).toMatchObject({ 'X-Qrew-Storefront-Key': 'pk_live_demo' });
    });

    it('sends the idempotency key and body on checkout', async () => {
      const fetchMock = mockFetch(() =>
        json({ orderNumber: 1001, status: 'pending', totalMinor: 5000, currency: 'BDT' }),
      );
      const placed = await createApi(config).checkout(order, 'key-1');
      expect(placed.orderNumber).toBe(1001);
      const [url, init] = fetchMock.mock.calls[0] ?? [];
      expect(url).toBe('https://api.example.test/v1/checkout');
      expect(init?.method).toBe('POST');
      expect(init?.headers).toMatchObject({ 'Idempotency-Key': 'key-1' });
      expect(JSON.parse(String(init?.body))).toEqual(order);
    });
  });

  describe('edge cases', () => {
    it('leaves out empty query values', async () => {
      const fetchMock = mockFetch(() => json({ items: [], nextCursor: null }));
      await createApi(config).products({ category: '', q: 'শাড়ি', limit: 12 });
      expect(fetchMock.mock.calls[0]?.[0]).toBe(
        `https://api.example.test/v1/catalog/products?q=${encodeURIComponent('শাড়ি')}&limit=12`,
      );
    });

    it('encodes the product id in the path', async () => {
      const fetchMock = mockFetch(() => json({}));
      await createApi(config).product('a/b c');
      expect(fetchMock.mock.calls[0]?.[0]).toBe(
        'https://api.example.test/v1/catalog/products/a%2Fb%20c',
      );
    });

    it('exposes retryAfterSeconds from an integer Retry-After header', async () => {
      mockFetch(
        () =>
          new Response(JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'Slow down' } }), {
            status: 429,
            headers: { 'Content-Type': 'application/json', 'Retry-After': '42' },
          }),
      );
      const error = await createApi(config)
        .catalog()
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(StorefrontError);
      expect(error).toMatchObject({ status: 429, code: 'RATE_LIMITED', retryAfterSeconds: 42 });
    });

    it('exposes retryAfterSeconds from an HTTP-date Retry-After header', async () => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(new Date('2026-12-15T12:00:00Z'));
        mockFetch(
          () =>
            new Response(
              JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'Slow down' } }),
              {
                status: 429,
                headers: {
                  'Content-Type': 'application/json',
                  'Retry-After': 'Tue, 15 Dec 2026 12:00:30 GMT',
                },
              },
            ),
        );
        const error = await createApi(config)
          .catalog()
          .catch((e: unknown) => e);
        expect(error).toBeInstanceOf(StorefrontError);
        expect(error).toMatchObject({ status: 429, code: 'RATE_LIMITED', retryAfterSeconds: 30 });
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('error cases', () => {
    it('passes an API error through as a StorefrontError', async () => {
      mockFetch(() =>
        json(
          {
            error: { code: 'INSUFFICIENT_STOCK', message: 'No stock', details: [{ message: 'x' }] },
          },
          409,
        ),
      );
      const error = await createApi(config)
        .checkout(order, 'k')
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(StorefrontError);
      expect(error).toMatchObject({ status: 409, code: 'INSUFFICIENT_STOCK' });
    });

    it('turns a rejected fetch into a ConnectionError', async () => {
      mockFetch(() => {
        throw new TypeError('Failed to fetch');
      });
      await expect(createApi(config).catalog()).rejects.toBeInstanceOf(ConnectionError);
    });

    it('turns a non-JSON error body into StorefrontError UNEXPECTED_RESPONSE', async () => {
      mockFetch(() => new Response('<html>Bad gateway</html>', { status: 502 }));
      const error = await createApi(config)
        .catalog()
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(StorefrontError);
      expect(error).toMatchObject({ status: 502, code: 'UNEXPECTED_RESPONSE' });
    });

    it('turns an error body without an error object into StorefrontError UNEXPECTED_RESPONSE', async () => {
      mockFetch(() => json({ message: 'nope' }, 500));
      const error = await createApi(config)
        .catalog()
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(StorefrontError);
      expect(error).toMatchObject({ status: 500, code: 'UNEXPECTED_RESPONSE' });
    });

    it('turns a 200 response with non-JSON body into StorefrontError UNEXPECTED_RESPONSE', async () => {
      mockFetch(() => new Response('not json', { status: 200 }));
      const error = await createApi(config)
        .catalog()
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(StorefrontError);
      expect(error).toMatchObject({ status: 200, code: 'UNEXPECTED_RESPONSE' });
    });
  });
});
