// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApi } from '../../../lib/api';
import { AppContext } from '../../../lib/app-context';
import { createCartStore, MAX_LINES, MAX_QUANTITY } from '../../../lib/cart-store';
import { createCatalogStore } from '../../../lib/catalog-store';
import type { Product } from '../../../lib/qrew-storefront';
import { MemoryStorage } from '../../../lib/__tests__/memory-storage';
import { ProductPage } from '../ProductPage';

const config = {
  apiUrl: 'https://api.example.test/v1',
  storefrontKey: 'pk_live_placeholder',
  turnstileSiteKey: 'site',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const sampleProduct: Product = {
  id: 'p1',
  name: 'Cotton Shirt',
  fields: {
    category: 'Clothing',
    description: 'Breathable cotton shirt',
    fabric: '100% Cotton',
    noteHtml: '<img src=x onerror=alert(1)>',
    origin: 'বাংলাদেশ',
  },
  optionNames: ['Size', 'Colour'],
  images: [
    { url: 'https://img.example.test/main.jpg', alt: 'Front view', variantId: null },
    { url: 'https://img.example.test/back.jpg', alt: 'Back view', variantId: null },
    { url: 'https://img.example.test/red.jpg', alt: 'Red view', variantId: 'v-red' },
    { url: 'javascript:alert(1)', alt: 'Bad image', variantId: null },
  ],
  variants: [
    {
      id: 'v-blue-m',
      options: { Size: 'M', Colour: 'Blue' },
      priceMinor: 25000,
      currency: 'BDT',
      available: false,
    },
    {
      id: 'v-blue-l',
      options: { Size: 'L', Colour: 'Blue' },
      priceMinor: 27000,
      currency: 'BDT',
      available: true,
    },
    {
      id: 'v-red',
      options: { Size: 'L', Colour: 'Red' },
      priceMinor: 28000,
      currency: 'BDT',
      available: true,
    },
  ],
};

function relatedItem(id: string, name: string): Product {
  return {
    id,
    name,
    fields: { category: 'Clothing' },
    optionNames: [],
    images: [],
    variants: [{ id: `v-${id}`, options: {}, priceMinor: 15000, currency: 'BDT', available: true }],
  };
}

function setup(
  productId: string,
  handler: (url: string) => Response | Error,
  seedCart?: (cart: ReturnType<typeof createCartStore>) => void,
) {
  const fetchMock = vi.fn((url: string) => {
    if (url.endsWith('/catalog')) {
      return Promise.resolve(json({ storeName: 'Demo Shop', currency: 'BDT', categories: [] }));
    }
    const answer = handler(url);
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer.clone());
  });
  vi.stubGlobal('fetch', fetchMock);
  const api = createApi(config);
  const cart = createCartStore(new MemoryStorage());
  seedCart?.(cart);
  const catalog = createCatalogStore(api);

  render(
    <AppContext value={{ config, api, cart, catalog }}>
      <MemoryRouter initialEntries={[`/products/${productId}`]}>
        <Routes>
          <Route path="/products/:id" element={<ProductPage />} />
          <Route path="/cart" element={<p>Cart page</p>} />
          <Route path="/" element={<p>Shop home</p>} />
        </Routes>
      </MemoryRouter>
    </AppContext>,
  );
  return { fetchMock, cart };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('ProductPage', () => {
  describe('happy paths', () => {
    it('renders breadcrumbs, interactive thumbnails, safe extra fields, In cart indicator, and up to 4 related products', async () => {
      setup('p1', (url) => {
        if (url.includes('/catalog/products/p1')) return json(sampleProduct);
        return json({
          items: [
            sampleProduct,
            relatedItem('p2', 'Linen Shirt'),
            relatedItem('p3', 'Polo Tee'),
            relatedItem('p4', 'Denim Jacket'),
            relatedItem('p5', 'Chino Pants'),
            relatedItem('p6', 'Extra Item'),
          ],
          nextCursor: null,
        });
      });

      expect(await screen.findByRole('heading', { name: 'Cotton Shirt' })).toBeTruthy();

      // Breadcrumbs: Shop / Clothing / Cotton Shirt
      const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumbs' });
      expect(breadcrumb.querySelector('a[href="/"]')?.textContent).toBe('Shop');
      expect(breadcrumb.querySelector('a[href="/?category=Clothing"]')?.textContent).toBe(
        'Clothing',
      );
      expect(breadcrumb.querySelector('a[aria-current="page"]')?.textContent).toBe('Cotton Shirt');

      // Unsafe javascript: thumbnail is filtered out (3 safe thumbnails remain).
      expect(screen.queryByRole('button', { name: 'Bad image' })).toBeNull();
      const mainImg = () => document.querySelector('article > div > div > img') as HTMLImageElement;
      expect(mainImg().getAttribute('src')).toBe('https://img.example.test/main.jpg');

      // Clicking a thumbnail switches the main image.
      fireEvent.click(screen.getByRole('button', { name: 'Back view' }));
      expect(mainImg().getAttribute('src')).toBe('https://img.example.test/back.jpg');

      // Selecting a variant with its own image switches back to that variant's image.
      fireEvent.click(screen.getByRole('button', { name: 'Red' }));
      expect(mainImg().getAttribute('src')).toBe('https://img.example.test/red.jpg');

      // Extra fields render as plain text (HTML-like value is not parsed as an element).
      expect(screen.getByText('100% Cotton')).toBeTruthy();
      expect(screen.getByText('বাংলাদেশ')).toBeTruthy();
      expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeTruthy();
      expect(document.querySelector('img[onerror]')).toBeNull();

      // Adding updates "In cart: N".
      fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
      expect(screen.getByText('In cart: 1')).toBeTruthy();

      // Related products exclude current product and show at most 4.
      expect(await screen.findByRole('heading', { name: 'Related products' })).toBeTruthy();
      expect(screen.getByText('Linen Shirt')).toBeTruthy();
      expect(screen.getByText('Chino Pants')).toBeTruthy();
      expect(screen.queryByText('Extra Item')).toBeNull();
    });
  });

  describe('edge cases', () => {
    it('marks unavailable option buttons with aria-disabled and sold out text while keeping them clickable', async () => {
      setup('p1', (url) =>
        url.includes('/catalog/products/p1')
          ? json(sampleProduct)
          : json({ items: [], nextCursor: null }),
      );

      expect(await screen.findByRole('heading', { name: 'Cotton Shirt' })).toBeTruthy();
      const sizeM = screen.getByRole('button', { name: /M.*sold out/i });
      expect(sizeM.getAttribute('aria-disabled')).toBe('true');

      fireEvent.click(sizeM);
      expect(screen.getByText('Sold out')).toBeTruthy();
    });

    it('renders cleanly with 0 images and no category (no related products request)', async () => {
      const bare: Product = {
        id: 'p-bare',
        name: 'Simple Mug',
        fields: {},
        optionNames: [],
        images: [],
        variants: [
          { id: 'v-bare', options: {}, priceMinor: 10000, currency: 'BDT', available: true },
        ],
      };
      const { fetchMock } = setup('p-bare', () => json(bare));

      expect(await screen.findByRole('heading', { name: 'Simple Mug' })).toBeTruthy();
      expect(document.querySelector('article img')).toBeNull();
      expect(screen.getByTestId('product-image-placeholder')).toBeTruthy();
      expect(screen.queryByRole('heading', { name: 'Related products' })).toBeNull();
      expect(
        fetchMock.mock.calls.filter(([url]) => String(url).includes('/catalog/products?')),
      ).toHaveLength(0);
    });

    it('shows clear feedback when adding would exceed the 20-unit or 50-line cart cap', async () => {
      const bare: Product = {
        id: 'p-bare',
        name: 'Simple Mug',
        fields: {},
        optionNames: [],
        images: [],
        variants: [
          { id: 'v-bare', options: {}, priceMinor: 10000, currency: 'BDT', available: true },
        ],
      };

      setup(
        'p-bare',
        () => json(bare),
        (store) =>
          store.add(
            {
              variantId: 'v-bare',
              productId: 'p-bare',
              productName: 'Simple Mug',
              variantLabel: '',
              priceMinor: 10000,
              currency: 'BDT',
              imageUrl: null,
            },
            MAX_QUANTITY,
          ),
      );

      expect(await screen.findByText(`In cart: ${MAX_QUANTITY}`)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
      expect(screen.getByText(`You can order at most ${MAX_QUANTITY} of this item.`)).toBeTruthy();

      cleanup();
      setup(
        'p-bare',
        () => json(bare),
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

      expect(await screen.findByRole('heading', { name: 'Simple Mug' })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
      expect(
        screen.getByText(`Your cart can hold at most ${MAX_LINES} different items.`),
      ).toBeTruthy();
    });
  });

  describe('error cases', () => {
    it('hides Related products silently when the related products request fails', async () => {
      setup('p1', (url) => {
        if (url.includes('/catalog/products/p1')) return json(sampleProduct);
        return new TypeError('Failed to fetch');
      });

      expect(await screen.findByRole('heading', { name: 'Cotton Shirt' })).toBeTruthy();
      expect(screen.queryByRole('heading', { name: 'Related products' })).toBeNull();
      expect(screen.queryByText(/could not reach the shop/i)).toBeNull();
    });

    it('shows Product not found on 404', async () => {
      setup('missing', () =>
        json({ error: { code: 'PRODUCT_NOT_FOUND', message: 'not found' } }, 404),
      );

      expect(await screen.findByText('Product not found')).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Back to the shop' }).getAttribute('href')).toBe('/');
    });
  });
});
