// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../../App';
import { createApi } from '../../../lib/api';
import { AppContext } from '../../../lib/app-context';
import { createCartStore } from '../../../lib/cart-store';
import { createCatalogStore } from '../../../lib/catalog-store';
import { MemoryStorage } from '../../../lib/__tests__/memory-storage';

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

function setup(initialPath: string, handler: (url: string) => Response | Error) {
  const fetchMock = vi.fn((url: string) => {
    const answer = handler(url);
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer.clone());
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
      expect(screen.getByText('Category: Tops')).toBeTruthy();
      expect(screen.getByText(/Search:.*shirt/)).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
      expect(screen.getByTestId('location').textContent).toBe('/');
      expect(screen.queryByText('Category: Tops')).toBeNull();
    });

    it('fetches GET /catalog once across /, /privacy, and /terms', async () => {
      const fetchMock = setup('/', (url) => {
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
  });

  describe('edge cases', () => {
    it('shows Clear filters inside the empty state when filters return no products', async () => {
      setup('/?q=বাংলা', (url) => {
        if (url.endsWith('/catalog')) {
          return json({ storeName: 'Demo Shop', currency: 'BDT', categories: [] });
        }
        return json({ items: [], nextCursor: null });
      });

      expect(await screen.findByText('No products found')).toBeTruthy();
      const clearButtons = screen.getAllByRole('button', { name: 'Clear filters' });
      expect(clearButtons.length).toBe(2);
      fireEvent.click(clearButtons[1] as HTMLElement);
      expect(screen.getByTestId('location').textContent).toBe('/');
    });
  });

  describe('error cases', () => {
    it('retries both catalog and products when Try again is clicked after a failure', async () => {
      let attempt = 0;
      const fetchMock = setup('/', (url) => {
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
      expect(screen.getByRole('heading', { name: 'Shop' })).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      expect(await screen.findByRole('heading', { name: 'Recovered Shop' })).toBeTruthy();
      expect(await screen.findByText('No products found')).toBeTruthy();

      await waitFor(() =>
        expect(
          fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/catalog')),
        ).toHaveLength(2),
      );
    });
  });
});
