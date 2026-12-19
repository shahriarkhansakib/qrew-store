// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../../App';
import { createApi } from '../../../lib/api';
import { AppContext } from '../../../lib/app-context';
import { createCartStore, MAX_LINES, MAX_QUANTITY } from '../../../lib/cart-store';
import { createCatalogStore } from '../../../lib/catalog-store';
import { MemoryStorage } from '../../../lib/__tests__/memory-storage';
import {
  jsonResponse as json,
  LocationProbe,
  testConfig as config,
} from '../../../lib/__tests__/test-helpers';

function setup(
  initialPath: string,
  handler: (url: string) => Response | Error | Promise<Response>,
  seedCart?: (cart: ReturnType<typeof createCartStore>) => void,
  demoPreview = true,
) {
  const fetchMock = vi.fn((url: string) => {
    const answer = handler(url);
    if (answer instanceof Error) return Promise.reject(answer);
    if (answer instanceof Promise) return answer.then((res) => res.clone());
    return Promise.resolve(answer.clone());
  });
  vi.stubGlobal('fetch', fetchMock);
  const runConfig = { ...config, demoPreview };
  const api = createApi(runConfig);
  const cart = createCartStore(new MemoryStorage());
  seedCart?.(cart);
  const catalog = createCatalogStore(api);

  render(
    <AppContext value={{ config: runConfig, api, cart, catalog }}>
      <MemoryRouter initialEntries={[initialPath]}>
        <App />
        <LocationProbe />
      </MemoryRouter>
    </AppContext>,
  );
  return { fetchMock, cart };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('CatalogPage', () => {
  describe('happy paths', () => {
    it('shows active filter summary and clears ?q= and ?category= in one click', async () => {
      setup('/?category=Tops&q=shirt', (url) => {
        if (url.endsWith('/catalog')) {
          return json({ storeName: 'Demo Shop', currency: 'BDT', categories: ['Tops', 'Caps'] });
        }
        return json({
          items: [
            {
              id: 'p1',
              name: 'Cotton shirt',
              fields: {},
              optionNames: [],
              images: [],
              variants: [
                { id: 'v1', options: {}, priceMinor: 25000, currency: 'BDT', available: true },
              ],
            },
          ],
          nextCursor: null,
        });
      });

      expect(await screen.findByText('Cotton shirt')).toBeTruthy();
      expect(screen.getByRole('heading', { name: 'Tops', level: 1 })).toBeTruthy();
      expect(screen.getByText('Category: Tops')).toBeTruthy();
      expect(screen.getByText(/Search:.*shirt/)).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
      expect(screen.getByTestId('location').textContent).toBe('/');
      expect(screen.getByRole('heading', { name: 'All products', level: 1 })).toBeTruthy();
      expect(screen.queryByText('Category: Tops')).toBeNull();
    });

    it('fetches GET /catalog once across /, /privacy, and /terms', async () => {
      const { fetchMock } = setup('/', (url) => {
        if (url.endsWith('/catalog')) {
          return json({ storeName: 'Demo Shop', currency: 'BDT', categories: ['Tops'] });
        }
        return json({ items: [], nextCursor: null });
      });

      expect(await screen.findByText('No products found')).toBeTruthy();
      fireEvent.click(screen.getAllByRole('link', { name: 'Privacy policy' })[0] as HTMLElement);
      expect(await screen.findByRole('heading', { name: 'Privacy policy' })).toBeTruthy();
      fireEvent.click(screen.getAllByRole('link', { name: 'Terms of sale' })[0] as HTMLElement);
      expect(await screen.findByRole('heading', { name: 'Terms of sale' })).toBeTruthy();

      const catalogCalls = fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/catalog'));
      expect(catalogCalls).toHaveLength(1);
    });

    it('adds single-variant items via Add To Cart, navigates multi-variant cards to /products/:id, shows Buy now, and renders placeholder for imageless cards', async () => {
      const { cart } = setup('/', (url) => {
        if (url.endsWith('/catalog')) {
          return json({ storeName: 'Demo Shop', currency: 'BDT', categories: [] });
        }
        return json({
          items: [
            {
              id: 'p-mug',
              name: 'Ceramic Mug',
              fields: {},
              optionNames: [],
              images: [{ url: 'https://cdn.example.test/mug.jpg', alt: 'Mug', variantId: null }],
              variants: [
                { id: 'v-mug', options: {}, priceMinor: 12000, currency: 'BDT', available: true },
              ],
            },
            {
              id: 'p-shirt',
              name: 'Cotton Shirt',
              fields: {},
              optionNames: ['Size'],
              images: [],
              variants: [
                {
                  id: 'v-s',
                  options: { Size: 'S' },
                  priceMinor: 25000,
                  currency: 'BDT',
                  available: true,
                },
                {
                  id: 'v-m',
                  options: { Size: 'M' },
                  priceMinor: 27000,
                  currency: 'BDT',
                  available: true,
                },
              ],
            },
          ],
          nextCursor: null,
        });
      });

      expect(await screen.findByText('Ceramic Mug')).toBeTruthy();
      expect(screen.getByText('2 options')).toBeTruthy();
      expect(screen.getByText('Showing 2 products · End of catalogue')).toBeTruthy();
      // Cotton Shirt has no backend image -> renders SVG placeholder; Ceramic Mug renders real img.
      expect(screen.getByRole('img', { name: 'Mug' })).toBeTruthy();
      expect(screen.getAllByTestId('product-image-placeholder')).toHaveLength(1);
      // Sample demo badges and red notice appear without altering cart priceMinor.
      expect(
        screen.getByText('Demo preview only — backend API integration required.'),
      ).toBeTruthy();
      expect(screen.getAllByText(/Save .* \(Demo\)/).length).toBeGreaterThanOrEqual(1);

      fireEvent.click(screen.getByRole('button', { name: 'Add Ceramic Mug to cart' }));

      expect(screen.getByText('Added to cart.')).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Cart (1)' })).toBeTruthy();
      expect(cart.getSnapshot()).toEqual([
        {
          variantId: 'v-mug',
          productId: 'p-mug',
          productName: 'Ceramic Mug',
          variantLabel: '',
          priceMinor: 12000,
          currency: 'BDT',
          quantity: 1,
          imageUrl: 'https://cdn.example.test/mug.jpg',
        },
      ]);

      // Multi-variant card navigates to /products/:id on Add To Cart.
      fireEvent.click(screen.getByRole('button', { name: 'Add Cotton Shirt to cart' }));
      expect(screen.getByTestId('location').textContent).toBe('/products/p-shirt');
    });

    it('adds 1 unit and navigates to /checkout when Buy now is clicked on a single-variant card', async () => {
      const mugProduct = {
        id: 'p-mug',
        name: 'Ceramic Mug',
        fields: {},
        optionNames: [],
        images: [],
        variants: [
          { id: 'v-mug', options: {}, priceMinor: 12000, currency: 'BDT', available: true },
        ],
      };
      const { cart } = setup('/', (url) => {
        if (url.endsWith('/catalog')) {
          return json({ storeName: 'Demo Shop', currency: 'BDT', categories: [] });
        }
        if (url.includes('/catalog/products/')) {
          return json(mugProduct);
        }
        return json({ items: [mugProduct], nextCursor: null });
      });

      expect(await screen.findByText('Ceramic Mug')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Buy Ceramic Mug now' }));
      expect(screen.getByTestId('location').textContent).toBe('/checkout');
      expect(cart.getSnapshot()[0]?.quantity).toBe(1);
      expect(cart.getSnapshot()[0]?.priceMinor).toBe(12000);
    });
  });

  describe('edge cases', () => {
    it('shows a skeleton grid with screen-reader text while loading and omits quick-add for sold-out items', async () => {
      let resolveProducts!: (res: Response) => void;
      setup('/', (url) => {
        if (url.endsWith('/catalog')) {
          return json({ storeName: 'Demo Shop', currency: 'BDT', categories: [] });
        }
        return new Promise<Response>((resolve) => {
          resolveProducts = resolve;
        });
      });

      const loadingText = screen.getByText('Loading products…');
      expect(loadingText.closest('[role="status"]')).toBeTruthy();

      resolveProducts(
        json({
          items: [
            {
              id: 'p-out',
              name: 'Sold Out Cap',
              fields: {},
              optionNames: [],
              images: [],
              variants: [
                { id: 'v-out', options: {}, priceMinor: 15000, currency: 'BDT', available: false },
              ],
            },
          ],
          nextCursor: 'page-2',
        }),
      );

      expect(await screen.findByText('Sold Out Cap')).toBeTruthy();
      expect(screen.getByText('Sold out')).toBeTruthy();
      expect(
        (screen.getByRole('button', { name: 'Add Sold Out Cap to cart' }) as HTMLButtonElement)
          .disabled,
      ).toBe(true);
      expect(
        (screen.getByRole('button', { name: 'Buy Sold Out Cap now' }) as HTMLButtonElement)
          .disabled,
      ).toBe(true);
      expect(screen.getByText('Showing 1 product')).toBeTruthy();
      expect(screen.queryByText(/End of catalogue/)).toBeNull();
    });

    it('shows limit feedback on Add To Cart and proceeds to /checkout on Buy now when already at 20 units, while blocking at 50 lines', async () => {
      const mugProduct = {
        id: 'p-mug',
        name: 'Ceramic Mug',
        fields: {},
        optionNames: [],
        images: [],
        variants: [
          { id: 'v-mug', options: {}, priceMinor: 12000, currency: 'BDT', available: true },
        ],
      };

      const { cart: maxQtyCart } = setup(
        '/',
        (url) => {
          if (url.endsWith('/catalog')) {
            return json({ storeName: 'Demo Shop', currency: 'BDT', categories: [] });
          }
          if (url.includes('/catalog/products/')) {
            return json(mugProduct);
          }
          return json({ items: [mugProduct], nextCursor: null });
        },
        (store) => {
          store.add(
            {
              variantId: 'v-mug',
              productId: 'p-mug',
              productName: 'Ceramic Mug',
              variantLabel: '',
              priceMinor: 12000,
              currency: 'BDT',
              imageUrl: null,
            },
            MAX_QUANTITY,
          );
        },
      );

      expect(await screen.findByText('Ceramic Mug')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Add Ceramic Mug to cart' }));
      expect(screen.getByText(`Max ${MAX_QUANTITY} per item.`)).toBeTruthy();
      expect(maxQtyCart.getSnapshot()[0]?.quantity).toBe(MAX_QUANTITY);

      // Buy now when item is already at 20 units proceeds to /checkout without exceeding 20.
      fireEvent.click(screen.getByRole('button', { name: 'Buy Ceramic Mug now' }));
      expect(screen.getByTestId('location').textContent).toBe('/checkout');
      expect(maxQtyCart.getSnapshot()[0]?.quantity).toBe(MAX_QUANTITY);

      cleanup();
      const { cart: fullCart } = setup(
        '/',
        (url) =>
          url.endsWith('/catalog')
            ? json({ storeName: 'Demo Shop', currency: 'BDT', categories: [] })
            : json({ items: [mugProduct], nextCursor: null }),
        (store) => {
          for (let i = 0; i < MAX_LINES; i++) {
            store.add({
              variantId: `v-other-${i}`,
              productId: `p-other-${i}`,
              productName: `Item ${i}`,
              variantLabel: '',
              priceMinor: 1000,
              currency: 'BDT',
              imageUrl: null,
            });
          }
        },
      );

      expect(await screen.findByText('Ceramic Mug')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Add Ceramic Mug to cart' }));
      expect(screen.getByText(`Cart limit of ${MAX_LINES} items reached.`)).toBeTruthy();
      expect(fullCart.getSnapshot()).toHaveLength(MAX_LINES);

      fireEvent.click(screen.getByRole('button', { name: 'Buy Ceramic Mug now' }));
      expect(screen.getByTestId('location').textContent).toBe('/');
      expect(fullCart.getSnapshot()).toHaveLength(MAX_LINES);
    });
    it('shows Clear filters inside the empty state when filters return no products', async () => {
      setup('/?q=বাংলা', (url) => {
        if (url.endsWith('/catalog')) {
          return json({ storeName: 'Demo Shop', currency: 'BDT', categories: [] });
        }
        return json({ items: [], nextCursor: null });
      });

      expect(await screen.findByText('No products found')).toBeTruthy();
      expect(screen.getByRole('heading', { name: 'Search results', level: 1 })).toBeTruthy();
      const clearButtons = screen.getAllByRole('button', { name: 'Clear filters' });
      expect(clearButtons.length).toBe(2);
      fireEvent.click(clearButtons[1] as HTMLElement);
      expect(screen.getByTestId('location').textContent).toBe('/');
    });

    it('sorts loaded products by price in memory with a red API-needed notice, and hides Sort by when demoPreview is false', async () => {
      const handler = (url: string) => {
        if (url.endsWith('/catalog')) {
          return json({ storeName: 'Demo Shop', currency: 'BDT', categories: [] });
        }
        return json({
          items: [
            {
              id: 'p-shirt',
              name: 'Cotton Shirt',
              fields: {},
              optionNames: [],
              images: [],
              variants: [
                { id: 'v-shirt', options: {}, priceMinor: 25000, currency: 'BDT', available: true },
              ],
            },
            {
              id: 'p-mug',
              name: 'Ceramic Mug',
              fields: {},
              optionNames: [],
              images: [],
              variants: [
                { id: 'v-mug', options: {}, priceMinor: 12000, currency: 'BDT', available: true },
              ],
            },
          ],
          nextCursor: null,
        });
      };

      setup('/', handler);
      expect(await screen.findByText('Cotton Shirt')).toBeTruthy();
      // Demo notice for sample badges is already visible; selecting price sort adds the sort note.
      expect(
        screen.getByText('Demo preview only — backend API integration required.'),
      ).toBeTruthy();

      const sortSelect = screen.getByLabelText('Sort by') as HTMLSelectElement;
      fireEvent.change(sortSelect, { target: { value: 'price_asc' } });

      expect(screen.getByText(/Price sorting reorders only currently loaded items/i)).toBeTruthy();
      const ascNames = screen
        .getAllByRole('link')
        .map((el) => el.textContent ?? '')
        .filter((text) => text.includes('Ceramic Mug') || text.includes('Cotton Shirt'));
      expect(ascNames[0]).toContain('Ceramic Mug');
      expect(ascNames[1]).toContain('Cotton Shirt');

      fireEvent.change(sortSelect, { target: { value: 'price_desc' } });
      const descNames = screen
        .getAllByRole('link')
        .map((el) => el.textContent ?? '')
        .filter((text) => text.includes('Ceramic Mug') || text.includes('Cotton Shirt'));
      expect(descNames[0]).toContain('Cotton Shirt');
      expect(descNames[1]).toContain('Ceramic Mug');

      cleanup();
      setup('/', handler, undefined, false);
      expect(await screen.findByText('Cotton Shirt')).toBeTruthy();
      expect(screen.queryByLabelText('Sort by')).toBeNull();
      expect(screen.queryByText(/Save .* \(Demo\)/)).toBeNull();
      expect(
        screen.queryByText('Demo preview only — backend API integration required.'),
      ).toBeNull();
    });
  });

  describe('error cases', () => {
    it('retries both catalog and products when Try again is clicked after a failure', async () => {
      let attempt = 0;
      const { fetchMock } = setup('/', (url) => {
        attempt += 1;
        if (attempt <= 2) {
          return json({ error: { code: 'RATE_LIMITED', message: 'slow down' } }, 429);
        }
        if (url.endsWith('/catalog')) {
          return json({ storeName: 'Recovered Shop', currency: 'BDT', categories: ['Tops'] });
        }
        return json({ items: [], nextCursor: null });
      });

      expect(await screen.findByText(/try again in a minute/i)).toBeTruthy();
      expect(screen.getByRole('heading', { name: 'All products', level: 1 })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Shop' })).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      expect(await screen.findByRole('link', { name: 'Recovered Shop' })).toBeTruthy();
      expect(await screen.findByText('No products found')).toBeTruthy();

      await waitFor(() =>
        expect(
          fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/catalog')),
        ).toHaveLength(2),
      );
    });
  });
});
