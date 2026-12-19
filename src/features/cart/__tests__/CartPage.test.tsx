// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApi } from '../../../lib/api';
import { AppContext } from '../../../lib/app-context';
import { createCartStore, MAX_QUANTITY } from '../../../lib/cart-store';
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
let storage: MemoryStorage;

/** `answers` maps a product id to its API response (an Error rejects like a network failure). */
function setup(answers: Record<string, Response | Error>, failWrites = false, demoPreview = true) {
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
  storage = new MemoryStorage();
  cart = createCartStore(storage);
  cart.add(line('v1', 'p1'), 2);
  cart.add(line('v2', 'p2'));
  storage.failWrites = failWrites;
  const runConfig = { ...config, demoPreview };
  const api = createApi(runConfig);
  render(
    <AppContext value={{ config: runConfig, api, cart, catalog: createCatalogStore(api) }}>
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
      // 2 x 300 + 1 x 250 = 850.00 shown in Subtotal and Total (items)
      expect(screen.getByText('Subtotal')).toBeTruthy();
      expect(screen.getByText('Delivery fee')).toBeTruthy();
      expect(screen.getByText('Charged on delivery')).toBeTruthy();
      expect(screen.getByText('Total (items)')).toBeTruthy();
      expect(screen.getAllByText(/850\.00/).length).toBeGreaterThanOrEqual(2);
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

    it('shows no notes when everything is unchanged and renders the SVG placeholder for imageless items', async () => {
      setup({ p1: product('p1', [variant('v1')]), p2: product('p2', [variant('v2')]) });
      await waitFor(() => expect(screen.queryByText(/Checking prices/)).toBeNull());
      expect(screen.queryByText(/Price changed|No longer sold|Sold out/)).toBeNull();
      expect(screen.getAllByTestId('product-image-placeholder')).toHaveLength(2);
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

describe('CartPage steppers and clear cart', () => {
  const unchanged = () => ({
    p1: product('p1', [variant('v1')]),
    p2: product('p2', [variant('v2')]),
  });

  describe('happy paths', () => {
    it('increments and decrements quantity via + and - buttons and updates totals', async () => {
      setup(unchanged());
      await waitFor(() => expect(screen.queryByText(/Checking prices/)).toBeNull());

      fireEvent.click(screen.getByRole('button', { name: 'Increase Quantity of Item p1' }));
      expect(cart.getSnapshot().find((l) => l.variantId === 'v1')?.quantity).toBe(3);

      fireEvent.click(screen.getByRole('button', { name: 'Decrease Quantity of Item p1' }));
      expect(cart.getSnapshot().find((l) => l.variantId === 'v1')?.quantity).toBe(2);
      expect(screen.getByRole('link', { name: 'Continue shopping' }).getAttribute('href')).toBe(
        '/',
      );
    });

    it('clears the cart and storage only after inline confirmation', async () => {
      setup(unchanged());
      await waitFor(() => expect(screen.queryByText(/Checking prices/)).toBeNull());

      fireEvent.click(screen.getByRole('button', { name: 'Clear cart' }));
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(cart.getSnapshot()).toHaveLength(2);

      fireEvent.click(screen.getByRole('button', { name: 'Clear cart' }));
      fireEvent.click(screen.getByRole('button', { name: 'Confirm clear' }));
      expect(await screen.findByText('Your cart is empty')).toBeTruthy();
      expect(cart.getSnapshot()).toEqual([]);
      expect(JSON.parse(storage.getItem('qrew-store.cart') ?? '[]')).toEqual([]);
    });
  });

  describe('edge cases', () => {
    it('disables - at 1 and + at 20', async () => {
      setup(unchanged());
      await waitFor(() => expect(screen.queryByText(/Checking prices/)).toBeNull());

      const decP2 = screen.getByRole('button', {
        name: 'Decrease Quantity of Item p2',
      }) as HTMLButtonElement;
      expect(decP2.disabled).toBe(true);

      cart.setQuantity('v1', MAX_QUANTITY);
      await waitFor(() => {
        const incP1 = screen.getByRole('button', {
          name: 'Increase Quantity of Item p1',
        }) as HTMLButtonElement;
        expect(incP1.disabled).toBe(true);
      });
    });
  });

  describe('error cases', () => {
    it('still clears the in-memory cart when localStorage writes throw', async () => {
      setup(unchanged(), true);
      await waitFor(() => expect(screen.queryByText(/Checking prices/)).toBeNull());

      fireEvent.click(screen.getByRole('button', { name: 'Clear cart' }));
      fireEvent.click(screen.getByRole('button', { name: 'Confirm clear' }));
      expect(await screen.findByText('Your cart is empty')).toBeTruthy();
      expect(cart.getSnapshot()).toEqual([]);
    });
  });
});

describe('CartPage demo coupon and delivery estimate', () => {
  const unchanged = () => ({
    p1: product('p1', [variant('v1')]),
    p2: product('p2', [variant('v2')]),
  });

  describe('happy paths', () => {
    it('applies and removes DEMO10 in a separate demo block without altering real Subtotal or Total (items)', async () => {
      setup(unchanged());
      await waitFor(() => expect(screen.queryByText(/Checking prices/)).toBeNull());

      expect(
        screen.getByText('Demo preview only — backend API integration required.'),
      ).toBeTruthy();
      expect(screen.getByText(/Demo delivery rates:/)).toBeTruthy();

      fireEvent.change(screen.getByLabelText(/Have a coupon\?/i), {
        target: { value: 'demo10' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Apply coupon' }));

      // Real subtotal is 2 * 250 + 1 * 250 = 750.00; 10% demo discount = 75.00; demo subtotal = 675.00
      expect(screen.getByText('Demo coupon (DEMO10, 10%)')).toBeTruthy();
      expect(screen.getByText(/675\.00/)).toBeTruthy();
      // Real Subtotal and Total (items) remain 750.00
      expect(screen.getAllByText(/750\.00/).length).toBeGreaterThanOrEqual(2);

      fireEvent.click(screen.getByRole('button', { name: 'Remove coupon' }));
      expect(screen.queryByText('Demo coupon (DEMO10, 10%)')).toBeNull();
    });
  });

  describe('edge cases', () => {
    it('hides the demo coupon and delivery section when demoPreview is false', async () => {
      setup(unchanged(), false, false);
      await waitFor(() => expect(screen.queryByText(/Checking prices/)).toBeNull());
      expect(screen.queryByLabelText(/Have a coupon\?/i)).toBeNull();
      expect(
        screen.queryByText('Demo preview only — backend API integration required.'),
      ).toBeNull();
    });
  });

  describe('error cases', () => {
    it('shows a validation message for unknown coupon codes', async () => {
      setup(unchanged());
      await waitFor(() => expect(screen.queryByText(/Checking prices/)).toBeNull());

      fireEvent.change(screen.getByLabelText(/Have a coupon\?/i), {
        target: { value: 'INVALID' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Apply coupon' }));
      expect(screen.getByText(/Unknown code\. Try DEMO10/i)).toBeTruthy();
    });
  });
});
