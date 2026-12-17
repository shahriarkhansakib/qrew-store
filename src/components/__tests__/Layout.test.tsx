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

const config = {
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
) {
  const fetchMock = vi.fn((url: string) => {
    if (url.endsWith('/catalog')) {
      if (catalogResponse instanceof Error) return Promise.reject(catalogResponse);
      if (catalogResponse instanceof Promise) return catalogResponse.then((res) => res.clone());
      return Promise.resolve(catalogResponse.clone());
    }
    return Promise.resolve(json(productsBody));
  });
  vi.stubGlobal('fetch', fetchMock);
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
    it('shows storeName in header, sets document.title, and hides header search and categories on /', async () => {
      setup(
        '/',
        json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: ['Tops', 'Caps'] }),
      );

      expect(await screen.findByRole('link', { name: 'Example Demo Shop' })).toBeTruthy();
      expect(document.title).toBe('Example Demo Shop');

      // Home keeps only CatalogPage's category buttons and search input (no duplicate header bars).
      expect(screen.queryByRole('navigation', { name: 'Categories' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Tops' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Caps' })).toBeTruthy();
      expect(screen.getAllByRole('searchbox')).toHaveLength(1);
      expect(screen.queryByRole('link', { name: /staff login/i })).toBeNull();
    });

    it('shows header categories and submits the header search box from /cart to /?q=<term>', async () => {
      setup(
        '/cart',
        json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: ['Tops'] }),
      );

      expect(await screen.findByRole('link', { name: 'Example Demo Shop' })).toBeTruthy();
      expect(document.title).toBe('Cart — Example Demo Shop');

      const nav = screen.getByRole('navigation', { name: 'Categories' });
      expect(nav.querySelector('a[href="/?category=Tops"]')?.textContent).toBe('Tops');

      const input = screen.getByPlaceholderText('Search products');
      fireEvent.change(input, { target: { value: '  cotton shirt  ' } });
      fireEvent.submit(input.closest('form') as HTMLFormElement);

      expect(screen.getByTestId('location').textContent).toBe('/?q=cotton%20shirt');
    });

    it('renders the 404 page with Back to shop and category links for unknown routes', async () => {
      setup(
        '/does-not-exist',
        json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: ['Tops', 'Caps'] }),
      );

      expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy();
      expect(document.title).toBe('Page not found — Example Demo Shop');
      expect(screen.getByRole('link', { name: 'Back to shop' }).getAttribute('href')).toBe('/');

      const notFoundNav = screen.getByRole('navigation', { name: 'Not found categories' });
      expect(notFoundNav.querySelector('a[href="/?category=Tops"]')).toBeTruthy();
    });
  });

  describe('edge cases', () => {
    it('uses neutral "Shop" fallback while catalog is pending and hides empty categories', async () => {
      let resolveCatalog: (res: Response) => void = () => {};
      setup(
        '/cart',
        new Promise<Response>((resolve) => {
          resolveCatalog = resolve;
        }),
      );

      expect(screen.getByRole('link', { name: 'Shop' })).toBeTruthy();
      expect(document.title).toBe('Cart — Shop');
      expect(screen.queryByRole('navigation', { name: 'Categories' })).toBeNull();
      expect(screen.queryByText('Qrew Store')).toBeNull();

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
