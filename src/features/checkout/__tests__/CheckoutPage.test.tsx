// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApi } from '../../../lib/api';
import { AppContext } from '../../../lib/app-context';
import { createCartStore } from '../../../lib/cart-store';
import { createCatalogStore } from '../../../lib/catalog-store';
import { clearAttempt } from '../../../lib/idempotency';
import { loadReceipt, RECEIPT_STORAGE_KEY } from '../../../lib/receipt-store';
import { MemoryStorage } from '../../../lib/__tests__/memory-storage';
import { CheckoutPage } from '../CheckoutPage';
import { clearSavedDetails, SAVED_DETAILS_KEY, saveDetails } from '../saved-details';
import type { TurnstileApi } from '../turnstile-loader';

type Options = Parameters<TurnstileApi['render']>[1];

const config = {
  apiUrl: 'https://api.example.test/v1',
  storefrontKey: 'pk_live_placeholder',
  turnstileSiteKey: 'site',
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

const productBody = (variants: unknown[]) => ({
  id: 'p1',
  name: 'Cotton shirt',
  fields: {},
  optionNames: [],
  images: [],
  variants,
});
const shirtVariant = (over: Record<string, unknown> = {}) => ({
  id: 'v1',
  options: {},
  priceMinor: 25000,
  currency: 'BDT',
  available: true,
  ...over,
});

/** `responses` answer POST /checkout in order (an Error rejects like a network failure). `product` answers the cart re-check. */
function setup(
  responses: (Response | Error)[],
  product: () => Response | Error | Promise<Response> = () => json(productBody([shirtVariant()])),
  demoPreview = true,
) {
  fetchMock = vi.fn((url: string) => {
    if (url.endsWith('/catalog')) {
      return Promise.resolve(json({ storeName: 'Shop', currency: 'BDT', categories: [] }));
    }
    const next = url.includes('/catalog/products/') ? product() : (responses.shift() ?? placed());
    if (next instanceof Error) return Promise.reject(next);
    if (next instanceof Promise) return next.then((response) => response.clone());
    return Promise.resolve(next.clone());
  });
  vi.stubGlobal('fetch', fetchMock);
  cart = createCartStore(new MemoryStorage());
  cart.add(shirt, 2);
  const runConfig = { ...config, demoPreview };
  const api = createApi(runConfig);
  render(
    <AppContext value={{ config: runConfig, api, cart, catalog: createCatalogStore(api) }}>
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
  localStorage.clear();
  clearSavedDetails();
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
/** Calls to POST /checkout only: the cart re-check also uses fetch. */
const checkoutCalls = () =>
  fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/checkout')) as [
    string,
    RequestInit,
  ][];
const sentKey = (call: number) =>
  (checkoutCalls()[call] as [string, RequestInit])[1].headers as Record<string, string>;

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
      const [url, init] = checkoutCalls()[0] as [string, RequestInit];
      expect(url).toBe('https://api.example.test/v1/checkout');
      expect(sentKey(0)['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/);
      expect(JSON.parse(String(init.body))).toMatchObject({
        customer: { name: 'Test Shopper', phone: '01712345678' },
        district: 'Dhaka',
        lines: [{ variantId: 'v1', quantity: 2 }],
        turnstileToken: 'tok-1',
      });
      expect(cart.getSnapshot()).toEqual([]);
      expect(sessionStorage.getItem('qrew-store.checkout-attempt')).toBeNull();
      expect(loadReceipt(1001)).toEqual({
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
      });
    });

    it('offers district suggestions, an Edit cart link, collapsible summary with subtotal/delivery/total, COD payment method, and note counter', async () => {
      setup([]);
      await ready();

      expect(screen.getByRole('link', { name: 'Edit cart' }).getAttribute('href')).toBe('/cart');
      expect(screen.getByText(/Total .*500/)).toBeTruthy();
      expect(screen.getByText('Subtotal')).toBeTruthy();
      expect(screen.getByText('Delivery fee')).toBeTruthy();
      expect(screen.getByText('Charged on delivery')).toBeTruthy();
      expect(screen.getByText('Total (items)')).toBeTruthy();

      // Collapsing <details> still keeps item count and total visible in <summary>.
      const details = document.querySelector('details') as HTMLDetailsElement;
      details.open = false;
      fireEvent(details, new Event('toggle'));
      const summary = details.querySelector('summary');
      expect(summary?.textContent).toMatch(/2 items/);
      expect(summary?.textContent).toMatch(/Total .*500/);

      expect(screen.getByRole('heading', { name: 'Payment method' })).toBeTruthy();
      expect(screen.getByText('Cash on delivery (COD)')).toBeTruthy();
      expect(
        screen.getByText('Pay in cash when your order is delivered. No online payment is taken.'),
      ).toBeTruthy();

      const districtInput = screen.getByLabelText('District');
      expect(districtInput.getAttribute('list')).toBe('district-list');
      expect(document.querySelector('#district-list option[value="Dhaka"]')).toBeTruthy();

      expect(screen.getByText('0 / 500')).toBeTruthy();
      type('Note (optional)', 'Call before arriving');
      expect(screen.getByText('20 / 500')).toBeTruthy();
    });

    it('saves delivery details on successful checkout only when opted in, and prefills next visit', async () => {
      setup([placed()]);
      await ready();
      fillForm();
      type('Note (optional)', 'Gate code 123');

      const checkbox = screen.getByRole('checkbox', {
        name: /remember my delivery details in this browser \(stored on this device only\)/i,
      }) as HTMLInputElement;
      expect(checkbox.checked).toBe(false);

      fireEvent.click(checkbox);
      giveToken('tok-1');
      placeOrder();
      await screen.findByText('Order placed');

      const raw = JSON.parse(localStorage.getItem(SAVED_DETAILS_KEY) ?? '{}') as Record<
        string,
        unknown
      >;
      expect(raw).toEqual({
        name: 'Test Shopper',
        phone: '01712345678',
        district: 'Dhaka',
        address: '1 Demo Road',
      });
      expect('note' in raw).toBe(false);

      cleanup();
      setup([]);
      await ready();
      expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Test Shopper');
      expect((screen.getByLabelText('Mobile number') as HTMLInputElement).value).toBe(
        '01712345678',
      );
      expect((screen.getByLabelText('District') as HTMLInputElement).value).toBe('Dhaka');
      expect((screen.getByLabelText('Delivery address') as HTMLInputElement).value).toBe(
        '1 Demo Road',
      );
      expect((screen.getByLabelText('Note (optional)') as HTMLTextAreaElement).value).toBe('');
    });

    it('clears all saved delivery details when Forget saved details is clicked', async () => {
      saveDetails({
        name: 'Test Shopper',
        phone: '01712345678',
        district: 'Dhaka',
        address: '1 Demo Road',
      });
      setup([]);
      await ready();

      fireEvent.click(screen.getByRole('button', { name: 'Forget saved details' }));
      expect(localStorage.getItem(SAVED_DETAILS_KEY)).toBeNull();
      expect(localStorage.length).toBe(0);
      expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('');
      expect(screen.queryByRole('button', { name: 'Forget saved details' })).toBeNull();
    });

    it('links to the terms and privacy policy from the checkout form', async () => {
      setup([]);
      await ready();
      expect(screen.getByText(/By placing the order you agree to the/i)).toBeTruthy();
      expect(screen.getByRole('link', { name: 'terms' }).getAttribute('href')).toBe('/terms');
      expect(screen.getByRole('link', { name: 'privacy policy' }).getAttribute('href')).toBe(
        '/privacy',
      );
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
      expect(checkoutCalls()).toHaveLength(0);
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
      await waitFor(() => expect(checkoutCalls()).toHaveLength(2));
      expect(sentKey(1)['Idempotency-Key']).toBe(sentKey(0)['Idempotency-Key']);
      await screen.findByText('Something went wrong. Please try again.');

      type('Delivery address', '2 Another Road');
      giveToken('tok-3');
      placeOrder();
      await waitFor(() => expect(checkoutCalls()).toHaveLength(3));
      expect(sentKey(2)['Idempotency-Key']).not.toBe(sentKey(0)['Idempotency-Key']);
    });

    it('keeps the key after a network failure so a reload cannot create a second order', async () => {
      setup([new TypeError('Failed to fetch')]);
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
      expect(await screen.findByText(/cart changed/i)).toBeTruthy();
      expect(sessionStorage.getItem('qrew-store.checkout-attempt')).toBeNull();
      expect(sessionStorage.getItem(RECEIPT_STORAGE_KEY)).toBeNull();
      expect(localStorage.getItem(SAVED_DETAILS_KEY)).toBeNull();
    });

    it('does not save delivery details or order receipt when checkout fails', async () => {
      setup([apiError(500, 'SOMETHING_ELSE')]);
      await ready();
      fillForm();
      fireEvent.click(screen.getByRole('checkbox', { name: /remember my delivery details/i }));
      giveToken('tok-1');
      placeOrder();

      await screen.findByText('Something went wrong. Please try again.');
      expect(localStorage.getItem(SAVED_DETAILS_KEY)).toBeNull();
      expect(sessionStorage.getItem(RECEIPT_STORAGE_KEY)).toBeNull();
      expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Test Shopper');
    });
  });
});

describe('CheckoutPage cart re-check', () => {
  describe('happy paths', () => {
    it('saves a changed price into the cart and tells the shopper what changed', async () => {
      setup([], () => json(productBody([shirtVariant({ priceMinor: 30000 })])));
      expect(await screen.findByText(/Price changed from .*250.* to .*300/)).toBeTruthy();
      expect(cart.getSnapshot()[0]?.priceMinor).toBe(30000);
      await ready();
      giveToken('tok-1');
      expect(placeButton().disabled).toBe(false);
    });
  });

  describe('edge cases', () => {
    it('keeps Place order disabled while prices are still being checked', async () => {
      let finish: (response: Response) => void = () => {};
      setup([], () => new Promise<Response>((resolve) => (finish = resolve)));
      await ready();
      giveToken('tok-1');
      expect(screen.getByText(/Checking prices/)).toBeTruthy();
      expect(placeButton().disabled).toBe(true);

      await act(async () => finish(json(productBody([shirtVariant()]))));
      await waitFor(() => expect(placeButton().disabled).toBe(false));
    });

    it('shows nothing extra when nothing changed', async () => {
      setup([]);
      await waitFor(() => expect(screen.queryByText(/Checking prices/)).toBeNull());
      expect(screen.queryByText(/Price changed|No longer sold|Sold out/)).toBeNull();
    });

    it('lets the shopper order when the check failed, and offers a retry', async () => {
      setup([], () => new TypeError('Failed to fetch'));
      expect(await screen.findByText(/could not check some items/i)).toBeTruthy();
      await ready();
      fillForm();
      giveToken('tok-1');
      expect(placeButton().disabled).toBe(false);
      expect(screen.getByRole('button', { name: /try again/i })).toBeTruthy();
    });
  });

  describe('error cases', () => {
    it('marks a variant that is gone and blocks Place order until it is removed', async () => {
      setup([], () => json(productBody([shirtVariant({ id: 'other' })])));
      expect(await screen.findByText(/No longer sold/)).toBeTruthy();
      await ready();
      giveToken('tok-1');
      expect(placeButton().disabled).toBe(true);

      fireEvent.click(screen.getByRole('button', { name: /remove cotton shirt/i }));
      await screen.findByText('Your cart is empty');
      expect(cart.getSnapshot()).toEqual([]);
    });

    it('treats a product the API no longer has (404) as gone', async () => {
      setup([], () => apiError(404, 'PRODUCT_NOT_FOUND'));
      expect(await screen.findByText(/No longer sold/)).toBeTruthy();
      await ready();
      giveToken('tok-1');
      expect(placeButton().disabled).toBe(true);
    });

    it('blocks a sold-out line', async () => {
      setup([], () => json(productBody([shirtVariant({ available: false })])));
      expect(await screen.findByText(/Sold out/)).toBeTruthy();
      await ready();
      giveToken('tok-1');
      expect(placeButton().disabled).toBe(true);
      expect(await screen.findByText(/Remove the items marked above/)).toBeTruthy();
    });
  });
});

describe('CheckoutPage demo payment modal, coupon, and delivery fee', () => {
  describe('happy paths', () => {
    it('opens the native dialog for bKash, Nagad, and Card demo triggers without submitting the form', async () => {
      setup([]);
      await ready();
      fillForm();
      giveToken('tok-1');

      for (const [buttonName, heading] of [
        ['bKash (Demo)', 'bKash payment preview'],
        ['Nagad (Demo)', 'Nagad payment preview'],
        ['Card (Demo)', 'Debit / Credit Card payment preview'],
      ] as const) {
        fireEvent.click(screen.getByRole('button', { name: buttonName }));
        expect(screen.getByText(heading)).toBeTruthy();
        expect(
          screen.getAllByText('Demo preview only — backend API integration required.').length,
        ).toBeGreaterThanOrEqual(2);
        expect(checkoutCalls()).toHaveLength(0);

        fireEvent.click(screen.getByRole('button', { name: 'Continue with Cash on Delivery' }));
      }

      expect(screen.getByText('Cash on delivery (COD)')).toBeTruthy();
      expect(checkoutCalls()).toHaveLength(0);
    });

    it('computes demo coupon + Dhaka vs outside-Dhaka fee estimates while keeping POST /checkout payload purely COD', async () => {
      setup([placed()]);
      await ready();
      fillForm(); // sets District = Dhaka

      // 2 x 250 = 500.00 subtotal; Dhaka fee = 60.00; before coupon = 560.00
      expect(screen.getByText('Demo delivery estimate (Dhaka)')).toBeTruthy();
      expect(screen.getByText(/560\.00/)).toBeTruthy();

      // Switch to Sylhet -> 120.00 fee; apply DEMO10 -> -50.00 discount -> 500 - 50 + 120 = 570.00
      type('District', 'Sylhet');
      fireEvent.change(screen.getByLabelText(/Have a coupon\?/i), {
        target: { value: 'DEMO10' },
      });
      fireEvent.keyDown(screen.getByLabelText(/Have a coupon\?/i), { key: 'Enter' });
      expect(checkoutCalls()).toHaveLength(0);
      expect(screen.getByText('Demo delivery estimate (Sylhet)')).toBeTruthy();
      expect(screen.getByText('Demo coupon (DEMO10, 10%)')).toBeTruthy();
      expect(screen.getByText(/570\.00/)).toBeTruthy();

      giveToken('tok-1');
      placeOrder();
      await screen.findByText('Order placed');

      expect(checkoutCalls()).toHaveLength(1);
      const [, init] = checkoutCalls()[0] as [string, RequestInit];
      const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
      expect(payload).toEqual({
        customer: { name: 'Test Shopper', phone: '01712345678' },
        address: '1 Demo Road',
        district: 'Sylhet',
        lines: [{ variantId: 'v1', quantity: 2 }],
        turnstileToken: 'tok-1',
      });
    });
  });

  describe('edge cases', () => {
    it('hides all demo payment buttons and demo estimate boxes when demoPreview is false', async () => {
      setup([], undefined, false);
      await ready();

      expect(screen.queryByRole('button', { name: 'bKash (Demo)' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Nagad (Demo)' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Card (Demo)' })).toBeNull();
      expect(screen.queryByLabelText(/Have a coupon\?/i)).toBeNull();
      expect(
        screen.queryByText('Demo preview only — backend API integration required.'),
      ).toBeNull();
    });
  });

  describe('error cases', () => {
    it('rejects unknown coupon codes without submitting checkout', async () => {
      setup([]);
      await ready();
      giveToken('tok-1');

      fireEvent.change(screen.getByLabelText(/Have a coupon\?/i), { target: { value: 'NOPE' } });
      fireEvent.click(screen.getByRole('button', { name: 'Apply coupon' }));
      expect(screen.getByText(/Unknown code\. Try DEMO10/i)).toBeTruthy();
      expect(checkoutCalls()).toHaveLength(0);
    });
  });
});
