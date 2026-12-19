// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Layout } from '../../../components/Layout';
import { createApi } from '../../../lib/api';
import { AppContext } from '../../../lib/app-context';
import { createCartStore } from '../../../lib/cart-store';
import { createCatalogStore } from '../../../lib/catalog-store';
import { MemoryStorage } from '../../../lib/__tests__/memory-storage';
import { jsonResponse as json, testConfig as config } from '../../../lib/__tests__/test-helpers';
import { PrivacyPage } from '../PrivacyPage';
import { TermsPage } from '../TermsPage';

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

describe('Legal pages (/privacy and /terms)', () => {
  describe('happy paths', () => {
    it('fills storeName from catalog and states collected data, IP security checks, processors and deletion on /privacy', async () => {
      setup('/privacy', json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: [] }));

      expect(await screen.findByRole('heading', { name: 'Privacy policy' })).toBeTruthy();
      const breadcrumbs = screen.getByRole('navigation', { name: 'Breadcrumbs' });
      expect(within(breadcrumbs).getByRole('link', { name: 'Shop' }).getAttribute('href')).toBe(
        '/',
      );
      expect((await screen.findAllByText('Example Demo Shop')).length).toBeGreaterThan(0);
      expect(screen.getByText(/Mobile phone number/i)).toBeTruthy();
      expect(screen.getByText(/Delivery address/i)).toBeTruthy();
      expect(screen.getByText(/Order note/i)).toBeTruthy();
      expect(screen.getByText(/IP addresses and basic browser\/device data/i)).toBeTruthy();
      expect(screen.getAllByText(/rate limiting and abuse protection/i).length).toBeGreaterThan(0);
      expect(screen.getByText(/receives, stores, and manages your order/i)).toBeTruthy();
      expect(screen.getByText('Qrew')).toBeTruthy();
      expect(screen.getByText(/Our hosting and security providers/i)).toBeTruthy();
      expect(screen.getByText(/delete your personal details/i)).toBeTruthy();
      expect(screen.getByText('[Business Address]')).toBeTruthy();
      expect(screen.getAllByText('[Contact Email or Phone]').length).toBeGreaterThan(0);
    });

    it('fills storeName and currency from catalog on /terms with delivery and return placeholders', async () => {
      setup('/terms', json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: [] }));

      expect(await screen.findByRole('heading', { name: 'Terms of sale' })).toBeTruthy();
      const breadcrumbs = screen.getByRole('navigation', { name: 'Breadcrumbs' });
      expect(within(breadcrumbs).getByRole('link', { name: 'Shop' }).getAttribute('href')).toBe(
        '/',
      );
      expect((await screen.findAllByText('Example Demo Shop')).length).toBeGreaterThan(0);
      expect(screen.getByText(/pay in cash when your order is delivered/i)).toBeTruthy();
      expect(screen.getByText('BDT')).toBeTruthy();
      expect(screen.getByText('[Delivery Area and Fee Terms]')).toBeTruthy();
      expect(screen.getByText('[Return and Exchange Policy]')).toBeTruthy();
    });

    it('links to /privacy and /terms from the footer without a Staff login link', () => {
      setup('/privacy', json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: [] }));

      const footer = screen.getByRole('navigation', { name: 'Footer' });
      const privacyLink = footer.querySelector('a[href="/privacy"]');
      const termsLink = footer.querySelector('a[href="/terms"]');
      expect(privacyLink?.textContent).toBe('Privacy policy');
      expect(termsLink?.textContent).toBe('Terms of sale');
      expect(screen.queryByRole('link', { name: /staff login/i })).toBeNull();
    });

    it('fetches GET /catalog only once when navigating between /privacy and /terms', async () => {
      const fetchMock = setup(
        '/privacy',
        json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: [] }),
      );

      expect(await screen.findByRole('heading', { name: 'Privacy policy' })).toBeTruthy();
      const breadcrumbs = screen.getByRole('navigation', { name: 'Breadcrumbs' });
      expect(within(breadcrumbs).getByRole('link', { name: 'Shop' }).getAttribute('href')).toBe(
        '/',
      );
      expect((await screen.findAllByText('Example Demo Shop')).length).toBeGreaterThan(0);

      fireEvent.click(screen.getAllByRole('link', { name: 'Terms of sale' })[0] as HTMLElement);
      expect(await screen.findByRole('heading', { name: 'Terms of sale' })).toBeTruthy();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('edge cases', () => {
    it('shows neutral text while catalog is loading and swaps in storeName when ready', async () => {
      let resolveCatalog: (res: Response) => void = () => {};
      setup(
        '/privacy',
        new Promise<Response>((resolve) => {
          resolveCatalog = resolve;
        }),
      );

      expect(screen.getAllByText('this store').length).toBeGreaterThan(0);
      expect(screen.queryByText('[Business Name]')).toBeNull();

      resolveCatalog(json({ storeName: 'Example Demo Shop', currency: 'BDT', categories: [] }));
      expect((await screen.findAllByText('Example Demo Shop')).length).toBeGreaterThan(0);
      expect(screen.queryByText('this store')).toBeNull();
    });

    it('shows [Business Name] and [Store Currency] placeholders only when catalog returns blank values', async () => {
      setup('/terms', json({ storeName: '   ', currency: '  ', categories: [] }));

      expect(await screen.findByText('[Business Name]')).toBeTruthy();
      expect(screen.getByText('[Store Currency]')).toBeTruthy();
    });

    it('renders long and Bangla store names safely', async () => {
      const banglaName = 'বাংলা উদাহরণ দোকান — Long Store Name';
      setup('/terms', json({ storeName: banglaName, currency: 'BDT', categories: [] }));

      expect((await screen.findAllByText(banglaName)).length).toBeGreaterThan(0);
    });
  });

  describe('error cases', () => {
    it('renders /privacy with neutral text instead of [Business Name] when the catalog request fails', async () => {
      setup('/privacy', new TypeError('Failed to fetch'));

      expect(await screen.findByRole('heading', { name: 'Privacy policy' })).toBeTruthy();
      await waitFor(() => expect(screen.getAllByText('this store').length).toBeGreaterThan(0));
      expect(screen.queryByText('[Business Name]')).toBeNull();
    });

    it('renders /terms with neutral text instead of template markers on a 429 rate-limit error', async () => {
      setup('/terms', json({ error: { code: 'RATE_LIMITED', message: 'slow down' } }, 429));

      expect(await screen.findByRole('heading', { name: 'Terms of sale' })).toBeTruthy();
      await waitFor(() => expect(screen.getByText('this store')).toBeTruthy());
      expect(screen.getByText("the store's currency")).toBeTruthy();
      expect(screen.queryByText('[Business Name]')).toBeNull();
      expect(screen.queryByText('[Store Currency]')).toBeNull();
    });
  });
});
