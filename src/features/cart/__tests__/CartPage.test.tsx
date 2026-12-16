// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApi } from '../../../lib/api';
import { AppContext } from '../../../lib/app-context';
import { createCartStore } from '../../../lib/cart-store';
import { createCatalogStore } from '../../../lib/catalog-store';
import { MemoryStorage } from '../../../lib/__tests__/memory-storage';
import { CartPage } from '../CartPage';

const config = {
  apiUrl: 'https://api.example.test/v1',
  storefrontKey: 'pk_live_placeholder',
  turnstileSiteKey: 'site',
};

const line = (variantId: string, productId: string) => ({
  variantId,
  productId,
  productName: `Item ${productId}`,
  variantLabel: '',
  priceMinor: 25000,
  currency: 'BDT',
  imageUrl: null,
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const product = (id: string, variants: unknown[]) =>
  json({ id, name: id, fields: {}, optionNames: [], images: [], variants });
const variant = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  options: {},
  priceMinor: 25000,
  currency: 'BDT',
  available: true,
  ...over,
});

let cart: ReturnType<typeof createCartStore>;

/** `answers` maps a product id to its API response (an Error rejects like a network failure). */
function setup(answers: Record<string, Response | Error>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const id = decodeURIComponent(url.split('/catalog/products/')[1] ?? '');
      const answer = answers[id];
      if (!answer)
        return Promise.resolve(json({ error: { code: 'PRODUCT_NOT_FOUND', message: 'x' } }, 404));
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer.clone());
    }),
  );
  cart = createCartStore(new MemoryStorage());
  cart.add(line('v1', 'p1'), 2);
  cart.add(line('v2', 'p2'));
  const api = createApi(config);
  render(
    <AppContext value={{ config, api, cart, catalog: createCatalogStore(api) }}>
      <MemoryRouter initialEntries={['/cart']}>
        <Routes>
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<p>Checkout page</p>} />
        </Routes>
      </MemoryRouter>
    </AppContext>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('CartPage re-check', () => {
  describe('happy paths', () => {
    it('updates a changed price, shows what changed and recomputes the total', async () => {
      setup({
        p1: product('p1', [variant('v1', { priceMinor: 30000 })]),
        p2: product('p2', [variant('v2')]),
      });
      expect(await screen.findByText(/Price changed from .*250.* to .*300/)).toBeTruthy();
      expect(cart.getSnapshot().find((l) => l.variantId === 'v1')?.priceMinor).toBe(30000);
      // 2 x 300 + 1 x 250 = 850.00
      expect(screen.getAllByText(/850\.00/).length).toBeGreaterThan(0);
      fireEvent.click(screen.getByRole('link', { name: /checkout/i }));
      await screen.findByText('Checkout page');
    });
  });

  describe('edge cases', () => {
    it('keeps checkout open and offers a retry when a product could not be fetched', async () => {
      setup({ p1: new TypeError('Failed to fetch'), p2: product('p2', [variant('v2')]) });
      expect(await screen.findByText(/could not check some items/i)).toBeTruthy();
      expect(screen.getByRole('link', { name: /checkout/i })).toBeTruthy();
      expect(cart.getSnapshot().find((l) => l.variantId === 'v1')?.priceMinor).toBe(25000);
    });

    it('shows no notes when everything is unchanged', async () => {
      setup({ p1: product('p1', [variant('v1')]), p2: product('p2', [variant('v2')]) });
      await waitFor(() => expect(screen.queryByText(/Checking prices/)).toBeNull());
      expect(screen.queryByText(/Price changed|No longer sold|Sold out/)).toBeNull();
    });
  });

  describe('error cases', () => {
    it('marks a gone variant, blocks Checkout and unblocks once it is removed', async () => {
      setup({
        p1: product('p1', [variant('other')]),
        p2: product('p2', [variant('v2')]),
      });
      expect(await screen.findByText(/No longer sold/)).toBeTruthy();
      expect(screen.queryByRole('link', { name: /checkout/i })).toBeNull();
      expect(
        (screen.getByRole('button', { name: /checkout/i }) as HTMLButtonElement).disabled,
      ).toBe(true);

      fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[0] as HTMLElement);
      await screen.findByRole('link', { name: /checkout/i });
    });

    it('marks a product the API no longer has as gone and a sold-out variant as sold out', async () => {
      setup({ p2: product('p2', [variant('v2', { available: false })]) });
      expect(await screen.findByText(/No longer sold/)).toBeTruthy();
      expect(await screen.findByText(/Sold out/)).toBeTruthy();
    });
  });
});
