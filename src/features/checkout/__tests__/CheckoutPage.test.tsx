// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApi } from '../../../lib/api';
import { AppContext } from '../../../lib/app-context';
import { createCartStore } from '../../../lib/cart-store';
import { clearAttempt } from '../../../lib/idempotency';
import { MemoryStorage } from '../../../lib/__tests__/memory-storage';
import { CheckoutPage } from '../CheckoutPage';
import type { TurnstileApi } from '../turnstile-loader';

type Options = Parameters<TurnstileApi['render']>[1];

const config = {
  apiUrl: 'https://api.example.test/v1',
  storefrontKey: 'pk_live_placeholder',
  turnstileSiteKey: 'site',
  staffLoginUrl: 'https://admin.example.test/sign-in',
};

const shirt = {
  variantId: 'v1',
  productId: 'p1',
  productName: 'Cotton shirt',
  variantLabel: 'Size: M',
  priceMinor: 25000,
  currency: 'BDT',
  imageUrl: null,
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const apiError = (status: number, code: string, details: unknown[] = []) =>
  json({ error: { code, message: 'server text', details, requestId: 'r1' } }, status);
const placed = () =>
  json({ orderNumber: 1001, status: 'pending', totalMinor: 50000, currency: 'BDT' });

let widgets: Options[];
let turnstile: {
  render: ReturnType<typeof vi.fn>;
  reset: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
};
let fetchMock: ReturnType<typeof vi.fn>;
let cart: ReturnType<typeof createCartStore>;

function setup(responses: Response[]) {
  fetchMock = vi.fn(() => Promise.resolve(responses.shift() ?? placed()));
  vi.stubGlobal('fetch', fetchMock);
  cart = createCartStore(new MemoryStorage());
  cart.add(shirt, 2);
  render(
    <AppContext value={{ config, api: createApi(config), cart }}>
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order/:orderNumber" element={<p>Order placed</p>} />
          <Route path="/cart" element={<p>Cart page</p>} />
        </Routes>
      </MemoryRouter>
    </AppContext>,
  );
}

beforeEach(() => {
  widgets = [];
  turnstile = {
    render: vi.fn((_el: HTMLElement, options: Options) => {
      widgets.push(options);
      return `w${widgets.length}`;
    }),
    reset: vi.fn(),
    remove: vi.fn(),
  };
  window.turnstile = turnstile as unknown as TurnstileApi;
  sessionStorage.clear();
  clearAttempt();
});

afterEach(() => {
  cleanup();
  window.turnstile = undefined;
  vi.unstubAllGlobals();
});

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function fillForm() {
  type('Name', 'Test Shopper');
  type('Mobile number', '+880 1712-345678');
  type('District', 'Dhaka');
  type('Delivery address', '1 Demo Road');
}

const giveToken = (token: string) => act(() => widgets.at(-1)?.callback(token));
const placeButton = () => screen.getByRole('button', { name: /place order/i }) as HTMLButtonElement;
const placeOrder = () => fireEvent.click(screen.getByRole('button', { name: /place order/i }));
const sentKey = (call: number) =>
  (fetchMock.mock.calls[call] as [string, RequestInit])[1].headers as Record<string, string>;

async function ready() {
  await waitFor(() => expect(turnstile.render).toHaveBeenCalled());
}

describe('CheckoutPage', () => {
  describe('happy paths', () => {
    it('places the order, clears the cart and shows the confirmation', async () => {
      setup([placed()]);
      await ready();
      fillForm();
      giveToken('tok-1');
      placeOrder();

      await screen.findByText('Order placed');
      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe('https://api.example.test/v1/checkout');
      expect(sentKey(0)['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/);
      expect(JSON.parse(String(init.body))).toMatchObject({
        customer: { name: 'Test Shopper', phone: '01712345678' },
        district: 'Dhaka',
        lines: [{ variantId: 'v1', quantity: 2 }],
        turnstileToken: 'tok-1',
      });
      expect(cart.getSnapshot()).toEqual([]);
      expect(sessionStorage.length).toBe(0);
    });
  });

  describe('edge cases', () => {
    it('keeps Place order disabled until the human check gives a token', async () => {
      setup([]);
      await ready();
      expect(placeButton().disabled).toBe(true);
      giveToken('tok-1');
      expect(placeButton().disabled).toBe(false);
    });

    it('does not send anything while the form is invalid', async () => {
      setup([]);
      await ready();
      giveToken('tok-1');
      placeOrder();
      expect(await screen.findByText('Enter your name.')).toBeTruthy();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('reuses the key on retry of the same order and uses a new one when details change', async () => {
      setup([apiError(500, 'SOMETHING_ELSE'), apiError(500, 'SOMETHING_ELSE'), placed()]);
      await ready();
      fillForm();
      giveToken('tok-1');
      placeOrder();
      await screen.findByText('Something went wrong. Please try again.');

      giveToken('tok-2');
      placeOrder();
      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
      expect(sentKey(1)['Idempotency-Key']).toBe(sentKey(0)['Idempotency-Key']);
      await screen.findByText('Something went wrong. Please try again.');

      type('Delivery address', '2 Another Road');
      giveToken('tok-3');
      placeOrder();
      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
      expect(sentKey(2)['Idempotency-Key']).not.toBe(sentKey(0)['Idempotency-Key']);
    });

    it('keeps the key after a network failure so a reload cannot create a second order', async () => {
      setup([]);
      fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
      await ready();
      fillForm();
      giveToken('tok-1');
      placeOrder();
      await screen.findByText(/could not reach the shop/i);
      expect(sessionStorage.length).toBe(1);
    });
  });

  describe('error cases', () => {
    it('resets the widget and waits for a new token after a failed checkout', async () => {
      setup([apiError(400, 'TURNSTILE_FAILED')]);
      await ready();
      fillForm();
      giveToken('tok-1');
      placeOrder();

      await screen.findByText(/confirm you are a person/i);
      expect(turnstile.reset).toHaveBeenCalledTimes(1);
      expect(placeButton().disabled).toBe(true);
      giveToken('tok-2');
      expect(placeButton().disabled).toBe(false);
    });

    it('shows validation errors next to the fields', async () => {
      setup([
        apiError(422, 'VALIDATION_ERROR', [
          { field: 'customer.phone', message: 'Not a Bangladesh mobile' },
        ]),
      ]);
      await ready();
      fillForm();
      giveToken('tok-1');
      placeOrder();
      expect(await screen.findByText('Not a Bangladesh mobile')).toBeTruthy();
      expect(screen.getByLabelText('Mobile number').getAttribute('aria-invalid')).toBe('true');
    });

    it('shows stock errors on the right line with a link to the cart', async () => {
      setup([
        apiError(409, 'INSUFFICIENT_STOCK', [
          { field: 'lines.0.quantity', message: 'Only 1 left' },
        ]),
      ]);
      await ready();
      fillForm();
      giveToken('tok-1');
      placeOrder();
      expect(await screen.findByText(/Only 1 left/)).toBeTruthy();
      fireEvent.click(screen.getByRole('link', { name: /change in cart/i }));
      await screen.findByText('Cart page');
    });

    it('flags every line when something is no longer sold without naming a line', async () => {
      setup([apiError(409, 'RECORD_ARCHIVED')]);
      await ready();
      fillForm();
      giveToken('tok-1');
      placeOrder();
      expect(await screen.findByText(/may no longer be sold/i)).toBeTruthy();
    });

    it('drops the saved key when the API says it was used for a different cart', async () => {
      setup([apiError(409, 'IDEMPOTENCY_KEY_REUSED')]);
      await ready();
      fillForm();
      giveToken('tok-1');
      placeOrder();
      await screen.findByText(/cart changed/i);
      expect(sessionStorage.length).toBe(0);
    });
  });
});
