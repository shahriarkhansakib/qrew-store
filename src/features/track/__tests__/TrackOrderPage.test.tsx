// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../../App';
import { createApi } from '../../../lib/api';
import { AppContext } from '../../../lib/app-context';
import type { Config } from '../../../lib/config';
import { createCartStore } from '../../../lib/cart-store';
import { createCatalogStore } from '../../../lib/catalog-store';
import { saveReceipt } from '../../../lib/receipt-store';
import { MemoryStorage } from '../../../lib/__tests__/memory-storage';
import {
  jsonResponse as json,
  LocationProbe,
  testConfig as baseConfig,
} from '../../../lib/__tests__/test-helpers';

function setup(initialPath: string, demoPreview = true) {
  const fetchMock = vi.fn((url: string) => {
    if (url.endsWith('/catalog')) {
      return Promise.resolve(json({ storeName: 'Demo Shop', currency: 'BDT', categories: [] }));
    }
    return Promise.resolve(json({ items: [], nextCursor: null }));
  });
  vi.stubGlobal('fetch', fetchMock);
  const config: Config = { ...baseConfig, demoPreview };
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
  return { fetchMock };
}

afterEach(() => {
  cleanup();
  globalThis.sessionStorage?.clear();
  vi.unstubAllGlobals();
});

describe('TrackOrderPage', () => {
  describe('happy paths', () => {
    it('shows the red API-needed notice, validates input, and renders the 4-step demo timeline', async () => {
      const { fetchMock } = setup('/track');

      expect(screen.getByRole('heading', { name: 'Track order' })).toBeTruthy();
      const breadcrumbs = screen.getByRole('navigation', { name: 'Breadcrumbs' });
      expect(within(breadcrumbs).getByRole('link', { name: 'Shop' }).getAttribute('href')).toBe(
        '/',
      );
      expect(screen.queryByRole('link', { name: 'Continue shopping' })).toBeNull();
      expect(
        screen.getByText('Demo preview only — backend API integration required.'),
      ).toBeTruthy();

      const callCountBefore = fetchMock.mock.calls.length;
      fireEvent.change(screen.getByLabelText('Order number'), { target: { value: '#1001' } });
      fireEvent.change(screen.getByLabelText(/Mobile number/i), {
        target: { value: '01712345678' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Track order' }));

      expect(await screen.findByText('Sample status for order #1001')).toBeTruthy();
      expect(screen.getByText('Pending')).toBeTruthy();
      expect(screen.getByText('Confirmed')).toBeTruthy();
      expect(screen.getByText('Shipped')).toBeTruthy();
      expect(screen.getByText('Delivered')).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Continue shopping' }).getAttribute('href')).toBe(
        '/',
      );
      expect(fetchMock.mock.calls.length).toBe(callCountBefore);
    });

    it('links from the footer and from /order/:orderNumber with ?order= prefilled', () => {
      setup('/order/2048');

      expect(screen.getByRole('link', { name: 'Track order' }).getAttribute('href')).toBe('/track');
      const orderTrackLink = screen.getByRole('link', { name: 'Track order (Demo)' });
      expect(orderTrackLink.getAttribute('href')).toBe('/track?order=2048');

      fireEvent.click(orderTrackLink);
      expect(screen.getByTestId('location').textContent).toBe('/track?order=2048');
      expect((screen.getByLabelText('Order number') as HTMLInputElement).value).toBe('2048');
    });

    it('switches between Track by number and Recent orders views via Layer 2 tabs', () => {
      setup('/track');

      const viewsNav = screen.getByRole('navigation', { name: 'Track order views' });
      fireEvent.click(within(viewsNav).getByRole('link', { name: 'Recent orders' }));

      expect(screen.getByTestId('location').textContent).toBe('/track?view=recent');
      expect(screen.getByRole('heading', { name: 'Recent orders' })).toBeTruthy();
      expect(screen.getByText('No recent orders yet')).toBeTruthy();

      saveReceipt({
        orderNumber: 4042,
        totalMinor: 120000,
        currency: 'BDT',
        lines: [
          {
            productName: 'Cotton Shirt',
            variantLabel: 'L',
            quantity: 1,
            priceMinor: 120000,
            currency: 'BDT',
          },
        ],
      });

      cleanup();
      setup('/track?view=recent');
      expect(screen.getByText('Order #4042')).toBeTruthy();
      fireEvent.click(screen.getByRole('link', { name: 'Track this order' }));
      expect(screen.getByTestId('location').textContent).toBe('/track?order=4042');
      expect((screen.getByLabelText('Order number') as HTMLInputElement).value).toBe('4042');
    });
  });

  describe('edge cases', () => {
    it('allows leaving mobile number blank in the demo preview', () => {
      setup('/track?order=3005');

      expect((screen.getByLabelText('Order number') as HTMLInputElement).value).toBe('3005');
      fireEvent.click(screen.getByRole('button', { name: 'Track order' }));
      expect(screen.getByText('Sample status for order #3005')).toBeTruthy();
    });

    it('hides header, footer, and order links and renders 404 on /track when demoPreview is false', () => {
      setup('/order/1001', false);
      expect(screen.queryByRole('link', { name: 'Track Order' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'Track order' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'Track order (Demo)' })).toBeNull();

      cleanup();
      setup('/track', false);
      expect(screen.getByRole('heading', { name: 'Page not found' })).toBeTruthy();
      expect(screen.queryByRole('heading', { name: 'Track order' })).toBeNull();
    });
  });

  describe('error cases', () => {
    it('shows inline validation errors for non-numeric order number or invalid phone', () => {
      setup('/track');

      fireEvent.change(screen.getByLabelText('Order number'), { target: { value: 'abc' } });
      fireEvent.change(screen.getByLabelText(/Mobile number/i), { target: { value: '12345' } });
      fireEvent.click(screen.getByRole('button', { name: 'Track order' }));

      expect(screen.getByText('Enter a valid numeric order number, like 1001.')).toBeTruthy();
      expect(
        screen.getByText('Enter a valid Bangladesh mobile number, or leave it blank for demo.'),
      ).toBeTruthy();
      expect(screen.getByLabelText('Order number').getAttribute('aria-invalid')).toBe('true');
      expect(screen.getByLabelText(/Mobile number/i).getAttribute('aria-invalid')).toBe('true');
      expect(screen.queryByText(/Sample status for order/)).toBeNull();
    });
  });
});
