import { describe, expect, it, vi } from 'vitest';
import { ConnectionError } from '../api';
import { checkLines, describeStatus, isBlocking, pricesToSave } from '../cart-refresh';
import { addLine, type CartLine, createCartStore } from '../cart-store';
import { type Product, StorefrontError, type Variant } from '../qrew-storefront';
import { MemoryStorage } from './memory-storage';

const line = (
  variantId: string,
  productId: string,
  priceMinor = 25000,
): Omit<CartLine, 'quantity'> => ({
  variantId,
  productId,
  productName: productId,
  variantLabel: '',
  priceMinor,
  currency: 'BDT',
  imageUrl: null,
});

const variant = (id: string, priceMinor: number, available = true): Variant => ({
  id,
  options: {},
  priceMinor,
  currency: 'BDT',
  available,
});

const product = (id: string, variants: Variant[]): Product => ({
  id,
  name: id,
  fields: {},
  optionNames: [],
  images: [],
  variants,
});

const apiWith = (products: Record<string, Product | Error>) => ({
  product: vi.fn(async (id: string) => {
    const found = products[id];
    if (!found) throw new StorefrontError(404, 'PRODUCT_NOT_FOUND', 'x');
    if (found instanceof Error) throw found;
    return found;
  }),
});

describe('checkLines', () => {
  describe('happy paths', () => {
    it('marks an unchanged line ok', async () => {
      const cart = addLine([], line('v1', 'p1'));
      const statuses = await checkLines(
        cart,
        apiWith({ p1: product('p1', [variant('v1', 25000)]) }),
      );
      expect(statuses).toEqual({ v1: { kind: 'ok' } });
    });

    it('reports a changed price with the old and new amount', async () => {
      const cart = addLine([], line('v1', 'p1'));
      const statuses = await checkLines(
        cart,
        apiWith({ p1: product('p1', [variant('v1', 30000)]) }),
      );
      expect(statuses.v1).toEqual({ kind: 'priceChanged', fromMinor: 25000, toMinor: 30000 });
      expect(pricesToSave(statuses)).toEqual({ v1: 30000 });
    });
  });

  describe('edge cases', () => {
    it('does nothing for an empty cart', async () => {
      const api = apiWith({});
      expect(await checkLines([], api)).toEqual({});
      expect(api.product).not.toHaveBeenCalled();
    });

    it('fetches a product once for several of its variants', async () => {
      const cart = addLine(addLine([], line('v1', 'p1')), line('v2', 'p1'));
      const api = apiWith({
        p1: product('p1', [variant('v1', 25000), variant('v2', 25000, false)]),
      });
      const statuses = await checkLines(cart, api);
      expect(api.product).toHaveBeenCalledTimes(1);
      expect(statuses).toEqual({ v1: { kind: 'ok' }, v2: { kind: 'unavailable' } });
    });

    it('checks every line even when one product fails', async () => {
      const cart = addLine(addLine([], line('v1', 'p1')), line('v2', 'p2'));
      const statuses = await checkLines(
        cart,
        apiWith({ p1: new ConnectionError(), p2: product('p2', [variant('v2', 25000)]) }),
      );
      expect(statuses).toEqual({ v1: { kind: 'unchecked' }, v2: { kind: 'ok' } });
    });

    it('lets only a price change be saved to the cart', async () => {
      const store = createCartStore(new MemoryStorage());
      store.add(line('v1', 'p1'), 2);
      store.updatePrices({ v1: 30000, unknown: 5 });
      expect(store.getSnapshot()[0]).toMatchObject({ priceMinor: 30000, quantity: 2 });
      const same = store.getSnapshot();
      store.updatePrices({ v1: 30000 });
      expect(store.getSnapshot()).toBe(same);
    });
  });

  describe('error cases', () => {
    it('marks a variant missing from its product as gone', async () => {
      const cart = addLine([], line('v1', 'p1'));
      const statuses = await checkLines(
        cart,
        apiWith({ p1: product('p1', [variant('other', 1)]) }),
      );
      expect(statuses.v1).toEqual({ kind: 'gone' });
      expect(isBlocking(statuses.v1)).toBe(true);
    });

    it('marks every line of a product the API no longer knows (404) as gone', async () => {
      const cart = addLine(addLine([], line('v1', 'p1')), line('v2', 'p1'));
      expect(await checkLines(cart, apiWith({}))).toEqual({
        v1: { kind: 'gone' },
        v2: { kind: 'gone' },
      });
    });

    it('marks a sold-out variant as unavailable and blocking', async () => {
      const cart = addLine([], line('v1', 'p1'));
      const statuses = await checkLines(
        cart,
        apiWith({ p1: product('p1', [variant('v1', 25000, false)]) }),
      );
      expect(statuses.v1).toEqual({ kind: 'unavailable' });
      expect(isBlocking(statuses.v1)).toBe(true);
    });

    it('marks lines unchecked, not blocking, when the fetch fails', async () => {
      const cart = addLine([], line('v1', 'p1'));
      for (const error of [new ConnectionError(), new StorefrontError(500, 'X', 'x')]) {
        const statuses = await checkLines(cart, apiWith({ p1: error }));
        expect(statuses.v1).toEqual({ kind: 'unchecked' });
        expect(isBlocking(statuses.v1)).toBe(false);
      }
    });
  });
});

describe('describeStatus', () => {
  it('words each status for the shopper', () => {
    expect(
      describeStatus({ kind: 'priceChanged', fromMinor: 25000, toMinor: 30000 }, 'BDT'),
    ).toMatch(/Price changed from .*250.* to .*300/);
    expect(describeStatus({ kind: 'gone' }, 'BDT')).toMatch(/No longer sold.*Remove/);
    expect(describeStatus({ kind: 'unavailable' }, 'BDT')).toMatch(/Sold out.*Remove/);
    expect(describeStatus({ kind: 'unchecked' }, 'BDT')).toMatch(/could not check/);
    expect(describeStatus({ kind: 'ok' }, 'BDT')).toBeNull();
    expect(describeStatus(undefined, 'BDT')).toBeNull();
  });
});
