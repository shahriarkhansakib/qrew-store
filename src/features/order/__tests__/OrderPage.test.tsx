// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApi } from '../../../lib/api';
import { AppContext } from '../../../lib/app-context';
import { createCartStore } from '../../../lib/cart-store';
import { createCatalogStore } from '../../../lib/catalog-store';
import { type OrderReceipt, saveReceipt } from '../../../lib/receipt-store';
import { MemoryStorage } from '../../../lib/__tests__/memory-storage';
import { OrderPage } from '../OrderPage';

const config = {
  apiUrl: 'https://api.example.test/v1',
  storefrontKey: 'pk_live_placeholder',
  turnstileSiteKey: 'site',
};

const sampleReceipt: OrderReceipt = {
  orderNumber: 1001,
  totalMinor: 50000,
  currency: 'BDT',
  lines: [
    {
      productName: 'Cotton shirt',
      variantLabel: 'Size: M',
      quantity: 2,
      priceMinor: 25000,
      currency: 'BDT',
    },
  ],
};

function renderOrder(path: string, state: unknown = null) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify({ storeName: 'Demo Shop', currency: 'BDT', categories: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    ),
  );
  const api = createApi(config);
  const cart = createCartStore(new MemoryStorage());
  const catalog = createCatalogStore(api);

  render(
    <AppContext value={{ config, api, cart, catalog }}>
      <MemoryRouter initialEntries={[{ pathname: path, state }]}>
        <Routes>
          <Route path="/order/:orderNumber" element={<OrderPage />} />
          <Route path="/" element={<p>Shop home</p>} />
        </Routes>
      </MemoryRouter>
    </AppContext>,
  );
}

beforeEach(() => {
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('OrderPage', () => {
  describe('happy paths', () => {
    it('shows the order number, ordered items and total after reload via sessionStorage', () => {
      saveReceipt(sampleReceipt);
      renderOrder('/order/1001');

      expect(screen.getByText('#1001')).toBeTruthy();
      expect(screen.getByText(/Cotton shirt \(Size: M\) × 2/)).toBeTruthy();
      expect(screen.getByText('Total')).toBeTruthy();
      expect(screen.getAllByText(/500/).length).toBeGreaterThan(0);
      expect(screen.getByRole('link', { name: 'Contact us' }).getAttribute('href')).toBe(
        '/contact',
      );
    });

    it('copies the order number with visible confirmation and prints on click', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });
      const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

      renderOrder('/order/1001', sampleReceipt);
      fireEvent.click(screen.getByRole('button', { name: 'Copy order number' }));
      expect(writeText).toHaveBeenCalledWith('#1001');
      expect(await screen.findByText(/Copied order number #1001/i)).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Print receipt' }));
      expect(printSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('edge cases', () => {
    it('renders gracefully without guessing totals for an unknown order number', () => {
      saveReceipt(sampleReceipt);
      renderOrder('/order/9999');

      expect(screen.getByText('#9999')).toBeTruthy();
      expect(screen.queryByText('Total')).toBeNull();
      expect(screen.queryByText(/Cotton shirt/)).toBeNull();
      expect(screen.getByRole('link', { name: 'Continue shopping' }).getAttribute('href')).toBe(
        '/',
      );
    });
  });

  describe('error cases', () => {
    it('shows a manual fallback message when navigator.clipboard is unavailable', async () => {
      Object.defineProperty(navigator, 'clipboard', {
        value: undefined,
        configurable: true,
      });

      renderOrder('/order/1001', sampleReceipt);
      fireEvent.click(screen.getByRole('button', { name: 'Copy order number' }));
      expect(await screen.findByText(/Could not copy automatically.*#1001/i)).toBeTruthy();
    });

    it('shows a manual fallback message when clipboard.writeText rejects', async () => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
        configurable: true,
      });

      renderOrder('/order/1001', sampleReceipt);
      fireEvent.click(screen.getByRole('button', { name: 'Copy order number' }));
      expect(await screen.findByText(/Could not copy automatically.*#1001/i)).toBeTruthy();
    });
  });
});
