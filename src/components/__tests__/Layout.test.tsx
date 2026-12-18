// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { createApi } from '../../lib/api';
import { AppContext } from '../../lib/app-context';
import { createCartStore } from '../../lib/cart-store';
import { createCatalogStore } from '../../lib/catalog-store';
import { MemoryStorage } from '../../lib/__tests__/memory-storage';

const baseConfig = {
  apiUrl: 'https://api.example.test/v1',
  storefrontKey: 'pk_live_placeholder',
  turnstileSiteKey: 'site',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
}

function setup(
  initialPath: string,
  catalogResponse: Response | Error | Promise<Response>,
  productsBody: unknown = { items: [], nextCursor: null },
  demoPreview = true,
) {
  const fetchMock = vi.fn((url: string) => {
    if (url.endsWith('/catalog')) {
      if (catalogResponse instanceof Error) return Promise.reject(catalogResponse);
      if (catalogResponse instanceof Promise) return catalogResponse.then((res) => res.clone());
      return Promise.resolve(catalogResponse.clone());
    }
    if (url.includes('/catalog/products/')) {
      return Promise.resolve(
        json({
          id: 'p1',
          name: 'Cotton Shirt',
          fields: {},
          optionNames: [],
          images: [],
          variants: [
            { id: 'v1', options: {}, priceMinor: 25000, currency: 'BDT', available: true },
          ],
        }),
      );
    }
    return Promise.resolve(json(productsBody));
  });
  vi.stubGlobal('fetch', fetchMock);
  const config = { ...baseConfig, demoPreview };
  const api = createApi(config);
  const cart = createCartStore(new MemoryStorage());
  const catalog = createCatalogStore(api);

  render(
    <AppContext value={{ config, api, cart, catalog }}>
      <MemoryRouter initialEntries={[initialPath]}>
        <App />
        <LocationProbe />
      </MemoryRouter>
    </AppContext>,
  );
  return fetchMock;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Layout and navigation', () => {
  describe('happy paths', () => {
    it('shows unified top bar and dark category strip on /, with Sign In and Wishlist demo dialogs', async () => {
      setup(
        '/',
        json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: ['Tops', 'Caps'] }),
      );

      expect(await screen.findByRole('link', { name: 'Example Demo Shop' })).toBeTruthy();
      expect(document.title).toBe('Example Demo Shop');

      // Single unified searchbox in the top bar (no duplicate searchbox in CatalogPage).
      expect(screen.getAllByRole('searchbox')).toHaveLength(1);

      // Dark category navigation bar appears on / with All + shop categories.
      const nav = screen.getByRole('navigation', { name: 'Categories' });
      expect(nav.querySelector('a[href="/"]')?.textContent).toBe('All');
      expect(nav.querySelector('a[href="/?category=Tops"]')?.textContent).toBe('Tops');
      expect(nav.querySelector('a[href="/?category=Caps"]')?.textContent).toBe('Caps');

      // Top bar action icons are present.
      expect(screen.getByRole('link', { name: 'Track Order' }).getAttribute('href')).toBe('/track');
      expect(screen.getByRole('link', { name: 'Cart (0)' }).getAttribute('href')).toBe('/cart');
      expect(screen.getByRole('link', { name: 'Contact' }).getAttribute('href')).toBe('/contact');

      // Sign In demo modal opens with red notice and zero credential inputs.
      fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
      expect(screen.getByText('Customer sign-in preview')).toBeTruthy();
      expect(
        screen.getAllByText('Demo preview only — backend API integration required.').length,
      ).toBeGreaterThanOrEqual(1);
      const dialogs = document.querySelectorAll('dialog');
      const previewDialog = dialogs[dialogs.length - 1] as HTMLDialogElement;
      expect(previewDialog.querySelectorAll('input')).toHaveLength(0);
      fireEvent.click(screen.getByRole('button', { name: 'Continue as guest' }));
      expect(previewDialog.open).toBe(false);

      // Wishlist demo modal opens and closes on backdrop click / Escape.
      fireEvent.click(screen.getByRole('button', { name: 'Wishlist' }));
      expect(screen.getByText('Saved wishlist preview')).toBeTruthy();
      fireEvent.click(previewDialog);
      expect(previewDialog.open).toBe(false);
    });

    it('shows the dark category bar on /products/:id and omits it on /cart while keeping top search', async () => {
      setup(
        '/products/p1',
        json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: ['Tops'] }),
      );
      expect(await screen.findByRole('navigation', { name: 'Categories' })).toBeTruthy();

      cleanup();
      setup(
        '/cart',
        json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: ['Tops'] }),
      );

      expect(await screen.findByRole('link', { name: 'Example Demo Shop' })).toBeTruthy();
      expect(document.title).toBe('Cart — Example Demo Shop');
      expect(screen.queryByRole('navigation', { name: 'Categories' })).toBeNull();

      const input = screen.getByPlaceholderText('Search products');
      fireEvent.change(input, { target: { value: '  cotton shirt  ' } });
      fireEvent.submit(input.closest('form') as HTMLFormElement);

      expect(screen.getByTestId('location').textContent).toBe('/?q=cotton+shirt');
    });

    it('renders the 404 page with Back to shop and category links without duplicating the header category bar', async () => {
      setup(
        '/does-not-exist',
        json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: ['Tops', 'Caps'] }),
      );

      expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy();
      expect(document.title).toBe('Page not found — Example Demo Shop');
      expect(screen.getByRole('link', { name: 'Back to shop' }).getAttribute('href')).toBe('/');
      expect(screen.queryByRole('navigation', { name: 'Categories' })).toBeNull();

      const notFoundNav = screen.getByRole('navigation', { name: 'Not found categories' });
      expect(notFoundNav.querySelector('a[href="/?category=Tops"]')).toBeTruthy();
    });
  });

  describe('edge cases', () => {
    it('omits the dark category bar on non-browsing routes and hides demo header icons when demoPreview is false', async () => {
      for (const route of [
        '/checkout',
        '/order/1001',
        '/track',
        '/contact',
        '/privacy',
        '/terms',
      ]) {
        setup(
          route,
          json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: ['Tops'] }),
        );
        expect(await screen.findByRole('link', { name: 'Example Demo Shop' })).toBeTruthy();
        expect(screen.queryByRole('navigation', { name: 'Categories' })).toBeNull();
        cleanup();
      }

      setup(
        '/',
        json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: ['Tops'] }),
        { items: [], nextCursor: null },
        false,
      );
      expect(await screen.findByRole('link', { name: 'Example Demo Shop' })).toBeTruthy();
      expect(screen.queryByRole('link', { name: 'Track Order' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Sign In' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Wishlist' })).toBeNull();
      expect(screen.getByRole('link', { name: 'Cart (0)' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Contact' })).toBeTruthy();
    });

    it('preserves active ?category= when searching from / and uses neutral "Shop" fallback while catalog loads', async () => {
      let resolveCatalog: (res: Response) => void = () => {};
      setup(
        '/?category=Tops',
        new Promise<Response>((resolve) => {
          resolveCatalog = resolve;
        }),
      );

      expect(screen.getByRole('link', { name: 'Shop' })).toBeTruthy();
      expect(screen.queryByRole('navigation', { name: 'Categories' })).toBeNull();
      expect(screen.queryByText('Qrew Store')).toBeNull();

      const input = screen.getByPlaceholderText('Search products');
      fireEvent.change(input, { target: { value: 'linen' } });
      fireEvent.submit(input.closest('form') as HTMLFormElement);
      expect(screen.getByTestId('location').textContent).toBe('/?category=Tops&q=linen');

      resolveCatalog(json({ storeName: '   ', currency: 'BDT', categories: [] }));
      await waitFor(() => expect(screen.getByRole('link', { name: 'Shop' })).toBeTruthy());
      expect(screen.queryByRole('navigation', { name: 'Categories' })).toBeNull();
    });

    it('encodes and renders Bangla store names, categories, and search queries safely', async () => {
      setup(
        '/does-not-exist',
        json({ storeName: 'বাংলা দোকান', currency: 'BDT', categories: ['শাড়ি'] }),
      );

      expect(await screen.findByRole('link', { name: 'বাংলা দোকান' })).toBeTruthy();
      const input = screen.getByPlaceholderText('Search products');
      fireEvent.change(input, { target: { value: 'পাঞ্জাবি' } });
      fireEvent.submit(input.closest('form') as HTMLFormElement);

      expect(screen.getByTestId('location').textContent).toBe(`/?q=${encodeURIComponent('পাঞ্জাবি')}`);
    });
  });

  describe('error cases', () => {
    it('renders header navigation and 404 recovery safely when GET /catalog fails', async () => {
      setup(
        '/does-not-exist',
        json({ error: { code: 'RATE_LIMITED', message: 'slow down' } }, 429),
      );

      expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Shop' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Back to shop' }).getAttribute('href')).toBe('/');
      expect(screen.queryByRole('navigation', { name: 'Categories' })).toBeNull();
    });
  });
});
