import { describe, expect, it, vi } from 'vitest';
import {
  addLine,
  canAddLine,
  type CartLine,
  createCartStore,
  itemCount,
  loadCart,
  MAX_LINES,
  MAX_QUANTITY,
  removeLine,
  setQuantity,
  toCheckoutLines,
  totalMinor,
} from '../cart-store';
import { MemoryStorage } from './memory-storage';

const shirt: Omit<CartLine, 'quantity'> = {
  variantId: 'v-shirt-m',
  productId: 'p-shirt',
  productName: 'Cotton shirt',
  variantLabel: 'Size: M',
  priceMinor: 25000,
  currency: 'BDT',
  imageUrl: null,
};
const mug = {
  ...shirt,
  variantId: 'v-mug',
  productId: 'p-mug',
  productName: 'Mug',
  priceMinor: 9950,
};

describe('cart logic', () => {
  describe('happy paths', () => {
    it('adds a line', () => {
      expect(addLine([], shirt)).toEqual([{ ...shirt, quantity: 1 }]);
    });

    it('merges a repeated variant into one line', () => {
      const cart = addLine(addLine([], shirt), shirt, 2);
      expect(cart).toHaveLength(1);
      expect(cart[0]?.quantity).toBe(3);
    });

    it('sets a quantity and removes a line', () => {
      const cart = addLine(addLine([], shirt), mug);
      expect(setQuantity(cart, shirt.variantId, 5)[0]?.quantity).toBe(5);
      expect(removeLine(cart, shirt.variantId).map((l) => l.variantId)).toEqual(['v-mug']);
    });

    it('totals in integer minor units', () => {
      const cart = addLine(addLine([], shirt, 2), mug, 3);
      expect(totalMinor(cart)).toBe(2 * 25000 + 3 * 9950);
      expect(itemCount(cart)).toBe(5);
    });

    it('builds checkout lines', () => {
      expect(toCheckoutLines(addLine([], shirt, 2))).toEqual([
        { variantId: 'v-shirt-m', quantity: 2 },
      ]);
    });
  });

  describe('edge cases', () => {
    it('totals an empty cart as zero', () => {
      expect(totalMinor([])).toBe(0);
      expect(itemCount([])).toBe(0);
      expect(toCheckoutLines([])).toEqual([]);
    });

    it('caps one variant at 20, adding or setting', () => {
      expect(addLine([], shirt, 25)[0]?.quantity).toBe(MAX_QUANTITY);
      const cart = addLine([], shirt, 19);
      expect(addLine(cart, shirt, 5)[0]?.quantity).toBe(MAX_QUANTITY);
      expect(setQuantity(cart, shirt.variantId, 99)[0]?.quantity).toBe(MAX_QUANTITY);
    });

    it('stops adding new variants at 50 lines but still merges existing ones', () => {
      let cart = addLine([], shirt);
      for (let i = 1; i < MAX_LINES; i++) cart = addLine(cart, { ...mug, variantId: `v${i}` });
      expect(cart).toHaveLength(MAX_LINES);
      expect(addLine(cart, { ...mug, variantId: 'one-more' })).toBe(cart);
      expect(addLine(cart, shirt)[0]?.quantity).toBe(2);
    });

    it('removes a line when the quantity is set to zero or below', () => {
      const cart = addLine([], shirt);
      expect(setQuantity(cart, shirt.variantId, 0)).toEqual([]);
      expect(setQuantity(cart, shirt.variantId, -3)).toEqual([]);
    });

    it('floors a fractional quantity', () => {
      expect(setQuantity(addLine([], shirt), shirt.variantId, 2.9)[0]?.quantity).toBe(2);
    });

    it('does not change the cart it was given', () => {
      const cart = Object.freeze([Object.freeze({ ...shirt, quantity: 1 })]);
      expect(() => addLine(cart, shirt)).not.toThrow();
      expect(cart[0]?.quantity).toBe(1);
    });

    it('keeps Bangla names intact', () => {
      expect(addLine([], { ...shirt, productName: 'বাংলা শার্ট' })[0]?.productName).toBe('বাংলা শার্ট');
    });
  });

  describe('error cases', () => {
    it('ignores adding zero, negative or non-numeric quantities', () => {
      const cart = addLine([], shirt);
      expect(addLine(cart, mug, 0)).toBe(cart);
      expect(addLine(cart, mug, -1)).toBe(cart);
      expect(addLine(cart, mug, Number.NaN)).toBe(cart);
    });

    it('removes the line when the quantity is NaN', () => {
      expect(setQuantity(addLine([], shirt), shirt.variantId, Number.NaN)).toEqual([]);
    });

    it('returns the same cart for an unknown variant', () => {
      const cart = addLine([], shirt);
      expect(removeLine(cart, 'nope')).toBe(cart);
      expect(setQuantity(cart, 'nope', 3)).toBe(cart);
    });
  });
});

describe('loadCart', () => {
  describe('happy paths', () => {
    it('reads what the store saved', () => {
      const storage = new MemoryStorage();
      createCartStore(storage).add(shirt, 2);
      expect(loadCart(storage)).toEqual([{ ...shirt, quantity: 2 }]);
    });
  });

  describe('edge cases', () => {
    it('returns an empty cart when nothing is saved or storage is missing', () => {
      expect(loadCart(new MemoryStorage())).toEqual([]);
      expect(loadCart(null)).toEqual([]);
    });

    it('drops duplicate variants', () => {
      const storage = new MemoryStorage();
      const line = { ...shirt, quantity: 1 };
      storage.setItem('qrew-store.cart', JSON.stringify([line, line]));
      expect(loadCart(storage)).toHaveLength(1);
    });
  });

  describe('error cases', () => {
    it.each([
      ['not JSON', '{oops'],
      ['not an array', '{"a":1}'],
      ['null', 'null'],
    ])('returns an empty cart for %s', (_label, raw) => {
      const storage = new MemoryStorage();
      storage.setItem('qrew-store.cart', raw);
      expect(loadCart(storage)).toEqual([]);
    });

    it.each([
      ['a fractional price', { priceMinor: 10.5 }],
      ['a negative price', { priceMinor: -1 }],
      ['quantity 0', { quantity: 0 }],
      ['quantity over 20', { quantity: 21 }],
      ['an empty variant id', { variantId: '' }],
      ['a missing name', { productName: undefined }],
    ])('drops a line with %s but keeps the good ones', (_label, bad) => {
      const storage = new MemoryStorage();
      const good = { ...mug, quantity: 1 };
      storage.setItem('qrew-store.cart', JSON.stringify([{ ...shirt, quantity: 1, ...bad }, good]));
      expect(loadCart(storage)).toEqual([good]);
    });

    it('survives a storage that throws on read', () => {
      const storage = new MemoryStorage();
      vi.spyOn(storage, 'getItem').mockImplementation(() => {
        throw new Error('blocked');
      });
      expect(loadCart(storage)).toEqual([]);
    });
  });
});

describe('createCartStore', () => {
  describe('happy paths', () => {
    it('notifies subscribers and saves on every change', () => {
      const storage = new MemoryStorage();
      const store = createCartStore(storage);
      const listener = vi.fn();
      store.subscribe(listener);
      store.add(shirt);
      store.setQuantity(shirt.variantId, 4);
      expect(listener).toHaveBeenCalledTimes(2);
      expect(loadCart(storage)[0]?.quantity).toBe(4);
    });

    it('starts from the saved cart', () => {
      const storage = new MemoryStorage();
      createCartStore(storage).add(shirt, 3);
      expect(createCartStore(storage).getSnapshot()[0]?.quantity).toBe(3);
    });

    it('clears the cart', () => {
      const store = createCartStore(new MemoryStorage());
      store.add(shirt);
      store.clear();
      expect(store.getSnapshot()).toEqual([]);
    });
  });

  describe('edge cases', () => {
    it('returns the same snapshot until something changes', () => {
      const store = createCartStore(new MemoryStorage());
      store.add(shirt);
      expect(store.getSnapshot()).toBe(store.getSnapshot());
    });

    it('does not notify for an ignored add', () => {
      const store = createCartStore(new MemoryStorage());
      const listener = vi.fn();
      store.subscribe(listener);
      store.add(shirt, 0);
      expect(listener).not.toHaveBeenCalled();
    });

    it('stops notifying after unsubscribe', () => {
      const store = createCartStore(new MemoryStorage());
      const listener = vi.fn();
      store.subscribe(listener)();
      store.add(shirt);
      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('error cases', () => {
    it('keeps working in memory when saving fails', () => {
      const storage = new MemoryStorage();
      storage.failWrites = true;
      const store = createCartStore(storage);
      store.add(shirt);
      expect(store.getSnapshot()).toHaveLength(1);
    });

    it('works without storage', () => {
      const store = createCartStore(null);
      store.add(shirt);
      expect(store.getSnapshot()).toHaveLength(1);
    });
  });
});

describe('canAddLine', () => {
  describe('happy paths', () => {
    it('returns ok when adding a new variant or incrementing below the limit', () => {
      expect(canAddLine([], shirt.variantId, 1)).toBe('ok');
      const cart = addLine([], shirt, MAX_QUANTITY - 1);
      expect(canAddLine(cart, shirt.variantId, 1)).toBe('ok');
    });
  });

  describe('edge cases', () => {
    it('returns max_quantity when adding would exceed 20 of an existing variant', () => {
      const cart = addLine([], shirt, MAX_QUANTITY);
      expect(canAddLine(cart, shirt.variantId, 1)).toBe('max_quantity');
      const almostFull = addLine([], shirt, MAX_QUANTITY - 1);
      expect(canAddLine(almostFull, shirt.variantId, 2)).toBe('max_quantity');
    });

    it('returns max_lines for a new variant at 50 lines while still allowing an existing one', () => {
      let cart = addLine([], shirt);
      for (let i = 1; i < MAX_LINES; i++) cart = addLine(cart, { ...mug, variantId: `v${i}` });
      expect(canAddLine(cart, 'one-more', 1)).toBe('max_lines');
      expect(canAddLine(cart, shirt.variantId, 1)).toBe('ok');
    });

    it('returns max_quantity when requesting more than 20 of a new variant', () => {
      expect(canAddLine([], shirt.variantId, MAX_QUANTITY + 1)).toBe('max_quantity');
    });
  });

  describe('error cases', () => {
    it('returns ok for zero, negative or NaN quantities (ignored by addLine)', () => {
      expect(canAddLine([], shirt.variantId, 0)).toBe('ok');
      expect(canAddLine([], shirt.variantId, -2)).toBe('ok');
      expect(canAddLine([], shirt.variantId, Number.NaN)).toBe('ok');
    });
  });
});
