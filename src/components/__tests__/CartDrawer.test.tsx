// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { createApi } from '../../lib/api';
import { AppContext } from '../../lib/app-context';
import { createCartStore } from '../../lib/cart-store';
import { createCatalogStore } from '../../lib/catalog-store';
import { MemoryStorage } from '../../lib/__tests__/memory-storage';

const config = {
  apiUrl: 'https://api.example.test/v1',
  storefrontKey: 'pk_live_placeholder',
  turnstileSiteKey: 'site',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const shirt = {
  variantId: 'v1',
  productId: 'p1',
  productName: 'Cotton shirt',
  variantLabel: 'Size: M',
  priceMinor: 25000,
  currency: 'BDT',
  imageUrl: null,
};

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
}

function setup(initialPath: string, { withItem = true, failWrites = false } = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url.endsWith('/catalog')) {
        return Promise.resolve(json({ storeName: 'Demo Shop', currency: 'BDT', categories: [] }));
      }
      if (url.includes('/catalog/products/')) {
        return Promise.resolve(
          json({
            id: 'p1',
            name: 'Cotton shirt',
            fields: {},
            optionNames: [],
            images: [],
            variants: [
              { id: 'v1', options: {}, priceMinor: 25000, currency: 'BDT', available: true },
            ],
          }),
        );
      }
      return Promise.resolve(json({ items: [], nextCursor: null }));
    }),
  );

  const storage = new MemoryStorage();
  const cart = createCartStore(storage);
  if (withItem) cart.add(shirt, 2);
  storage.failWrites = failWrites;

  const api = createApi(config);
  const catalog = createCatalogStore(api);

  render(
    <AppContext value={{ config, api, cart, catalog }}>
      <MemoryRouter initialEntries={[initialPath]}>
        <App />
        <LocationProbe />
      </MemoryRouter>
    </AppContext>,
  );
  return { cart, storage };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('CartDrawer', () => {
  describe('happy paths', () => {
    it('opens from header Cart link, updates quantities with steppers, and navigates to /checkout', async () => {
      const { cart } = setup('/');

      const cartLink = screen.getByRole('link', { name: 'Cart (2)' });
      expect(cartLink.getAttribute('href')).toBe('/cart');

      fireEvent.click(cartLink);
      const dialog = document.querySelector('dialog') as HTMLDialogElement;
      expect(dialog.open).toBe(true);
      expect(screen.getByText('Estimated total')).toBeTruthy();
      expect(screen.getByTestId('product-image-placeholder')).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Increase Quantity of Cotton shirt' }));
      expect(cart.getSnapshot()[0]?.quantity).toBe(3);

      fireEvent.click(screen.getByRole('link', { name: 'Checkout' }));
      expect(screen.getByTestId('location').textContent).toBe('/checkout');
      expect(dialog.open).toBe(false);
    });
  });

  describe('edge cases', () => {
    it('does not open the drawer when already on /cart or on modified clicks', () => {
      setup('/cart');
      const dialog = document.querySelector('dialog') as HTMLDialogElement;
      fireEvent.click(screen.getByRole('link', { name: 'Cart (2)' }));
      expect(dialog.open).toBe(false);

      cleanup();
      setup('/');
      const dialogHome = document.querySelector('dialog') as HTMLDialogElement;
      fireEvent.click(screen.getByRole('link', { name: 'Cart (2)' }), { ctrlKey: true });
      expect(dialogHome.open).toBe(false);
    });

    it('closes on backdrop click and native close event (Escape)', () => {
      setup('/');
      const dialog = document.querySelector('dialog') as HTMLDialogElement;

      fireEvent.click(screen.getByRole('link', { name: 'Cart (2)' }));
      expect(dialog.open).toBe(true);

      // Clicking the dialog element itself represents clicking the ::backdrop.
      fireEvent.click(dialog);
      expect(dialog.open).toBe(false);

      fireEvent.click(screen.getByRole('link', { name: 'Cart (2)' }));
      expect(dialog.open).toBe(true);
      fireEvent(dialog, new Event('close'));
      expect(dialog.open).toBe(false);
    });

    it('shows the empty state when the cart has no items', () => {
      setup('/', { withItem: false });
      fireEvent.click(screen.getByRole('link', { name: 'Cart (0)' }));
      expect(screen.getByText('Your cart is empty')).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Browse the shop' }).getAttribute('href')).toBe('/');
    });
  });

  describe('error cases', () => {
    it('keeps in-memory cart updates consistent in the drawer when localStorage writes fail', () => {
      const { cart } = setup('/', { failWrites: true });
      fireEvent.click(screen.getByRole('link', { name: 'Cart (2)' }));

      fireEvent.click(screen.getByRole('button', { name: 'Increase Quantity of Cotton shirt' }));
      expect(cart.getSnapshot()[0]?.quantity).toBe(3);

      fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
      expect(cart.getSnapshot()).toEqual([]);
      expect(screen.getByText('Your cart is empty')).toBeTruthy();
    });
  });
});
