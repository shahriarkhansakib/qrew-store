// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { createApi } from '../../lib/api';
import { AppContext } from '../../lib/app-context';
import { createCartStore } from '../../lib/cart-store';
import { createCatalogStore } from '../../lib/catalog-store';
import { MemoryStorage } from '../../lib/__tests__/memory-storage';
import { jsonResponse, LocationProbe, testConfig } from '../../lib/__tests__/test-helpers';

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
        jsonResponse({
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
    return Promise.resolve(jsonResponse(productsBody));
  });
  vi.stubGlobal('fetch', fetchMock);
  const config = { ...testConfig, demoPreview };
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
    it('shows unified top bar and Layer 2 category strip on /, with Sign In and Wishlist demo dialogs', async () => {
      setup(
        '/',
        jsonResponse({
          storeName: 'Example Demo Shop',
          currency: 'BDT',
          categories: ['Tops', 'Caps'],
        }),
      );

      expect(await screen.findByRole('link', { name: 'Example Demo Shop' })).toBeTruthy();
      expect(document.title).toBe('Example Demo Shop');

      // Single unified searchbox in the top bar (no duplicate searchbox in CatalogPage).
      expect(screen.getAllByRole('searchbox')).toHaveLength(1);

      // Layer 2 category navigation bar appears on / with All + shop categories.
      const nav = screen.getByRole('navigation', { name: 'Categories' });
      expect(nav.querySelector('a[href="/"]')?.textContent).toBe('All');
      expect(nav.querySelector('a[href="/"]')?.getAttribute('aria-current')).toBe('page');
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
      const previewDialog = document.querySelector(
        'dialog[aria-labelledby="header-preview-title"]',
      ) as HTMLDialogElement;
      expect(previewDialog.querySelectorAll('input')).toHaveLength(0);
      fireEvent.click(screen.getByRole('button', { name: 'Continue as guest' }));
      expect(previewDialog.open).toBe(false);

      // Wishlist demo modal opens, Continue shopping closes it and navigates to /.
      fireEvent.click(screen.getByRole('button', { name: 'Wishlist' }));
      expect(screen.getByText('Saved wishlist preview')).toBeTruthy();
      fireEvent.click(within(previewDialog).getByRole('link', { name: 'Continue shopping' }));
      expect(previewDialog.open).toBe(false);
      expect(screen.getByTestId('location').textContent).toBe('/');

      // Also closes cleanly on backdrop click and Escape close event.
      fireEvent.click(screen.getByRole('button', { name: 'Wishlist' }));
      expect(previewDialog.open).toBe(true);
      fireEvent.click(previewDialog);
      expect(previewDialog.open).toBe(false);
      fireEvent.click(screen.getByRole('button', { name: 'Wishlist' }));
      expect(previewDialog.open).toBe(true);
      fireEvent(previewDialog, new Event('close'));
      expect(previewDialog.open).toBe(false);
    });

    it('swaps Layer 2 from Categories to contextual breadcrumbs/sub-navs on non-home routes', async () => {
      for (const route of [
        '/products/p1',
        '/track',
        '/cart',
        '/order/1001',
        '/contact',
        '/privacy',
        '/terms',
      ]) {
        setup(
          route,
          jsonResponse({ storeName: 'Example Demo Shop', currency: 'BDT', categories: ['Tops'] }),
        );
        expect(await screen.findByRole('link', { name: 'Example Demo Shop' })).toBeTruthy();
        expect(screen.queryByRole('navigation', { name: 'Categories' })).toBeNull();
        expect(screen.getAllByRole('navigation', { name: 'Breadcrumbs' })).toHaveLength(1);
        cleanup();
      }

      setup(
        '/track',
        jsonResponse({ storeName: 'Example Demo Shop', currency: 'BDT', categories: ['Tops'] }),
      );
      expect(await screen.findByRole('navigation', { name: 'Track order views' })).toBeTruthy();
      expect(
        screen.getByRole('link', { name: 'Track by number' }).getAttribute('aria-current'),
      ).toBe('page');
      cleanup();

      setup(
        '/cart',
        jsonResponse({ storeName: 'Example Demo Shop', currency: 'BDT', categories: ['Tops'] }),
      );

      expect(await screen.findByRole('link', { name: 'Example Demo Shop' })).toBeTruthy();
      expect(document.title).toBe('Cart — Example Demo Shop');
      expect(screen.queryByRole('navigation', { name: 'Categories' })).toBeNull();
      expect(screen.getByText('0 items')).toBeTruthy();

      const input = screen.getByPlaceholderText('Search products');
      fireEvent.change(input, { target: { value: '  cotton shirt  ' } });
      fireEvent.submit(input.closest('form') as HTMLFormElement);

      expect(screen.getByTestId('location').textContent).toBe('/?q=cotton+shirt');
    });

    it('renders the 404 page with Back to shop and category links without duplicating the header category bar', async () => {
      setup(
        '/does-not-exist',
        jsonResponse({
          storeName: 'Example Demo Shop',
          currency: 'BDT',
          categories: ['Tops', 'Caps'],
        }),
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
    it('renders checkout steps in Layer 2 on /checkout, order breadcrumb on /order/:id, and hides Layer 2 on /track when demoPreview is false', async () => {
      setup(
        '/checkout',
        jsonResponse({ storeName: 'Example Demo Shop', currency: 'BDT', categories: ['Tops'] }),
      );
      expect(await screen.findByRole('link', { name: 'Example Demo Shop' })).toBeTruthy();
      expect(screen.queryByRole('navigation', { name: 'Categories' })).toBeNull();
      const stepsNav = screen.getByRole('navigation', { name: 'Checkout steps' });
      expect(within(stepsNav).getByRole('link', { name: 'Cart' }).getAttribute('href')).toBe(
        '/cart',
      );
      expect(within(stepsNav).getByText('Checkout').getAttribute('aria-current')).toBe('step');
      expect(within(stepsNav).getByText('Confirmation')).toBeTruthy();
      cleanup();

      setup(
        '/order/1001',
        jsonResponse({ storeName: 'Example Demo Shop', currency: 'BDT', categories: ['Tops'] }),
      );
      expect(await screen.findByRole('link', { name: 'Example Demo Shop' })).toBeTruthy();
      expect(screen.queryByRole('navigation', { name: 'Categories' })).toBeNull();
      const orderCrumbs = screen.getByRole('navigation', { name: 'Breadcrumbs' });
      expect(within(orderCrumbs).getByRole('link', { name: 'Order #1001' })).toBeTruthy();
      expect(document.querySelector('header')?.className).toContain('print:hidden');
      cleanup();

      setup(
        '/track',
        jsonResponse({ storeName: 'Example Demo Shop', currency: 'BDT', categories: ['Tops'] }),
        { items: [], nextCursor: null },
        false,
      );
      expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy();
      expect(screen.queryByRole('navigation', { name: 'Categories' })).toBeNull();
      expect(screen.queryByRole('navigation', { name: 'Breadcrumbs' })).toBeNull();
      expect(screen.queryByRole('navigation', { name: 'Track order views' })).toBeNull();
      cleanup();

      setup(
        '/',
        jsonResponse({ storeName: 'Example Demo Shop', currency: 'BDT', categories: ['Tops'] }),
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

      resolveCatalog(jsonResponse({ storeName: '   ', currency: 'BDT', categories: [] }));
      await waitFor(() => expect(screen.getByRole('link', { name: 'Shop' })).toBeTruthy());
      expect(screen.queryByRole('navigation', { name: 'Categories' })).toBeNull();
    });

    it('encodes and renders Bangla store names, categories, and search queries safely', async () => {
      setup(
        '/does-not-exist',
        jsonResponse({ storeName: 'বাংলা দোকান', currency: 'BDT', categories: ['শাড়ি'] }),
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
        jsonResponse({ error: { code: 'RATE_LIMITED', message: 'slow down' } }, 429),
      );

      expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Shop' })).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Back to shop' }).getAttribute('href')).toBe('/');
      expect(screen.queryByRole('navigation', { name: 'Categories' })).toBeNull();
    });
  });
});
