// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Layout } from '../../../components/Layout';
import { createApi } from '../../../lib/api';
import { AppContext } from '../../../lib/app-context';
import { createCartStore } from '../../../lib/cart-store';
import { createCatalogStore } from '../../../lib/catalog-store';
import { STORE_DETAILS } from '../../../lib/store-details';
import { MemoryStorage } from '../../../lib/__tests__/memory-storage';
import { jsonResponse as json, testConfig as config } from '../../../lib/__tests__/test-helpers';
import { PrivacyPage } from '../../legal/PrivacyPage';
import { TermsPage } from '../../legal/TermsPage';
import { ContactPage } from '../ContactPage';

function setup(initialPath: string, catalogResponse: Response | Error | Promise<Response>) {
  const fetchMock = vi.fn(() => {
    if (catalogResponse instanceof Error) return Promise.reject(catalogResponse);
    if (catalogResponse instanceof Promise) return catalogResponse.then((res) => res.clone());
    return Promise.resolve(catalogResponse.clone());
  });
  vi.stubGlobal('fetch', fetchMock);
  const api = createApi(config);
  const cart = createCartStore(new MemoryStorage());
  const catalog = createCatalogStore(api);

  render(
    <AppContext value={{ config, api, cart, catalog }}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AppContext>,
  );
  return fetchMock;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('ContactPage (/contact)', () => {
  describe('happy paths', () => {
    it('displays storeName, shared delivery fee note, and placeholders from STORE_DETAILS', async () => {
      setup('/contact', json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: [] }));

      expect(await screen.findByRole('heading', { name: 'Contact & delivery' })).toBeTruthy();
      const breadcrumbs = screen.getByRole('navigation', { name: 'Breadcrumbs' });
      expect(within(breadcrumbs).getByRole('link', { name: 'Shop' }).getAttribute('href')).toBe(
        '/',
      );
      expect((await screen.findAllByText('Example Demo Shop')).length).toBeGreaterThan(0);
      expect(screen.getAllByText(STORE_DETAILS.deliveryFeeNote).length).toBe(2);
      expect(screen.getByText(STORE_DETAILS.businessAddress)).toBeTruthy();
      expect(screen.getAllByText(STORE_DETAILS.contact).length).toBeGreaterThan(0);
      expect(screen.getByText(STORE_DETAILS.deliveryAreaAndFee)).toBeTruthy();
      expect(screen.getByText(STORE_DETAILS.estimatedDeliveryTimeframe)).toBeTruthy();
      expect(screen.getByText(STORE_DETAILS.cancellationPolicy)).toBeTruthy();
      expect(screen.getByText(STORE_DETAILS.returnAndExchangePolicy)).toBeTruthy();
    });

    it('links to /contact from the footer without a Staff login link and shares one catalog call with /terms', async () => {
      const fetchMock = setup(
        '/contact',
        json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: [] }),
      );

      const footer = screen.getByRole('navigation', { name: 'Footer' });
      expect(footer.querySelector('a[href="/contact"]')?.textContent).toBe('Contact & delivery');
      expect(screen.queryByRole('link', { name: /staff login/i })).toBeNull();

      expect((await screen.findAllByText('Example Demo Shop')).length).toBeGreaterThan(0);
      fireEvent.click(screen.getAllByRole('link', { name: 'Terms of sale' })[0] as HTMLElement);
      expect(await screen.findByRole('heading', { name: 'Terms of sale' })).toBeTruthy();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('edge cases', () => {
    it('shows neutral "this store" while catalog is pending and swaps in storeName when ready', async () => {
      let resolveCatalog!: (res: Response) => void;
      setup(
        '/contact',
        new Promise<Response>((resolve) => {
          resolveCatalog = resolve;
        }),
      );

      expect(screen.getByText('this store')).toBeTruthy();
      expect(screen.queryByText('[Business Name]')).toBeNull();

      resolveCatalog(json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: [] }));
      expect((await screen.findAllByText('Example Demo Shop')).length).toBeGreaterThan(0);
      expect(screen.queryByText('this store')).toBeNull();
    });

    it('shows [Business Name] only when catalog returns a blank storeName', async () => {
      setup('/contact', json({ storeName: '   ', currency: 'BDT', categories: [] }));

      expect(await screen.findByText('[Business Name]')).toBeTruthy();
    });

    it('renders Bangla and long store names safely', async () => {
      const banglaName = 'বাংলা উদাহরণ দোকান — Long Store Name';
      setup('/contact', json({ storeName: banglaName, currency: 'BDT', categories: [] }));

      expect((await screen.findAllByText(banglaName)).length).toBeGreaterThan(0);
    });
  });

  describe('error cases', () => {
    it('renders cleanly with neutral "this store" when offline', async () => {
      setup('/contact', new TypeError('Failed to fetch'));

      expect(await screen.findByRole('heading', { name: 'Contact & delivery' })).toBeTruthy();
      await waitFor(() => expect(screen.getByText('this store')).toBeTruthy());
      expect(screen.queryByText('[Business Name]')).toBeNull();
    });

    it('renders cleanly with neutral "this store" on 429 RATE_LIMITED', async () => {
      setup('/contact', json({ error: { code: 'RATE_LIMITED', message: 'slow down' } }, 429));

      expect(await screen.findByRole('heading', { name: 'Contact & delivery' })).toBeTruthy();
      await waitFor(() => expect(screen.getByText('this store')).toBeTruthy());
      expect(screen.queryByText('[Business Name]')).toBeNull();
    });
  });
});
